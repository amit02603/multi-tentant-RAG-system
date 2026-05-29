import fs from 'fs';
import pdfParse from 'pdf-parse';
import pool from '../db';
import { embedBatch } from '../services/embeddingService';
import { chunkText } from '../services/chunkService';
import { updateDocumentStatus } from '../services/documentService';
import { config } from '../config';
import { logger } from '../utils/logger';

interface IngestionResult {
  chunkCount: number;
  pageCount: number;
}

export async function ingestDocument(
  tenantId: string,
  documentId: string,
  filePath: string
): Promise<IngestionResult> {
  const fileBuffer = fs.readFileSync(filePath);
  const parsed = await pdfParse(fileBuffer);

  const rawText = parsed.text;
  const pageCount = parsed.numpages;

  if (!rawText || rawText.trim().length === 0) {
    throw new Error('No text content extracted from PDF');
  }

  const chunks = chunkText(rawText, config.rag.chunkSize, config.rag.chunkOverlap);
  logger.info(`Chunked document into ${chunks.length} chunks`, { documentId, tenantId });

  logger.info('Starting embedding generation...', { model: config.huggingface.embeddingModel });
  let embeddings: number[][];
  try {
    embeddings = await embedBatch(chunks);
  } catch (err) {
    const message = (err as Error).message;
    logger.error('Embedding failed — check HUGGINGFACE_API_KEY and model name in .env', {
      model: config.huggingface.embeddingModel,
      error: message,
    });
    throw err;
  }

  // Bulk insert chunks with embeddings
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (let i = 0; i < chunks.length; i++) {
      const vectorLiteral = `[${embeddings[i].join(',')}]`;
      await client.query(
        `INSERT INTO document_chunks
           (tenant_id, document_id, chunk_index, chunk_text, embedding, metadata)
         VALUES ($1, $2, $3, $4, $5::vector, $6)`,
        [
          tenantId,
          documentId,
          i,
          chunks[i],
          vectorLiteral,
          JSON.stringify({ page_count: pageCount }),
        ]
      );
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  await updateDocumentStatus(documentId, tenantId, 'ready', {
    page_count: pageCount,
    chunk_count: chunks.length,
  });

  // Clean up the temp file
  try {
    fs.unlinkSync(filePath);
  } catch {
    logger.warn(`Could not delete temp file: ${filePath}`);
  }

  return { chunkCount: chunks.length, pageCount };
}
