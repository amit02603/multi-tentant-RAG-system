import { GoogleGenerativeAI } from '@google/generative-ai';
import { config } from '../config';

const genAI = new GoogleGenerativeAI(config.gemini.apiKey);

export async function embedText(text: string): Promise<number[]> {
  const model = genAI.getGenerativeModel({ model: config.gemini.embeddingModel });
  const result = await model.embedContent(text);
  return result.embedding.values;
}

// Processes in series with a small delay to stay within free-tier rate limits
export async function embedBatch(texts: string[]): Promise<number[][]> {
  const embeddings: number[][] = [];
  for (const text of texts) {
    embeddings.push(await embedText(text));
    await new Promise((r) => setTimeout(r, 120));
  }
  return embeddings;
}
