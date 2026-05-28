import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../config';
import { embedText } from './embeddingService';
import { retrieveChunks } from '../rag/retrieval';
import { buildSystemPrompt, buildUserPrompt } from '../rag/prompts';
import { validateQuery } from '../utils/guardrails';
import { QueryResult } from '../types';
import { cache } from './cacheService';
import { AppError } from '../middleware/errorHandler';
import { logger } from '../utils/logger';

const genAI = new GoogleGenerativeAI(config.gemini.apiKey);

function getConfidence(avgSimilarity: number): QueryResult['confidence'] {
  if (avgSimilarity >= 0.80) return 'high';
  if (avgSimilarity >= 0.65) return 'medium';
  return 'low';
}

export async function runQuery(
  tenantId: string,
  question: string,
  tenantName?: string
): Promise<QueryResult> {
  // 1. Guardrail check — happens before any API call
  const guardrail = validateQuery(question);
  if (!guardrail.safe) {
    throw new AppError(
      guardrail.reason || 'Query not allowed',
      400,
      'GUARDRAIL_VIOLATION'
    );
  }

  // 2. Check query cache (keyed by tenantId + question hash)
  const cacheKey = `query:${tenantId}:${Buffer.from(question).toString('base64').slice(0, 48)}`;
  const cached = await cache.get<QueryResult>(cacheKey);
  if (cached) {
    logger.info('Query cache hit', { tenantId });
    return cached;
  }

  // 3. Embed the question
  const queryEmbedding = await embedText(question);

  // 4. Retrieve top-k chunks scoped to this tenant ONLY
  const chunks = await retrieveChunks(tenantId, queryEmbedding, config.rag.topK);

  // 5. Check similarity threshold — reject if no good context found
  if (chunks.length === 0 || chunks[0].similarity < config.rag.similarityThreshold) {
    return {
      answer:
        "I can only answer questions based on your uploaded documents. I couldn't find relevant information for your query.",
      sources: [],
      confidence: 'low',
      tenant_id: tenantId,
    };
  }

  // 6. Build context and call the LLM
  const contextTexts = chunks.map((c) => c.chunk_text);
  const systemPrompt = buildSystemPrompt(tenantName);
  const userPrompt = buildUserPrompt(question, contextTexts);

  const model = genAI.getGenerativeModel({
    model: config.gemini.chatModel,
    systemInstruction: systemPrompt,
  });

  const response = await model.generateContent(userPrompt);
  const answer = response.response.text();

  const avgSimilarity = chunks.reduce((sum, c) => sum + c.similarity, 0) / chunks.length;

  const result: QueryResult = {
    answer,
    sources: chunks.map((c) => ({
      document_id: c.document_id,
      chunk_text: c.chunk_text.slice(0, 300), // truncate for response size
      similarity: Math.round(c.similarity * 1000) / 1000,
    })),
    confidence: getConfidence(avgSimilarity),
    tenant_id: tenantId,
  };

  // Cache successful queries for 5 minutes
  await cache.set(cacheKey, result, 300);

  logger.info('Query completed', {
    tenantId,
    confidence: result.confidence,
    chunkCount: chunks.length,
    avgSimilarity: Math.round(avgSimilarity * 100) / 100,
  });

  return result;
}
