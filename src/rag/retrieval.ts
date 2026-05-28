import pool from '../db';
import { RetrievedChunk } from '../types';

// Cosine similarity search scoped strictly to one tenant.
// The WHERE tenant_id = $1 is the core isolation guarantee at the retrieval layer.
export async function retrieveChunks(
  tenantId: string,
  embedding: number[],
  topK: number
): Promise<RetrievedChunk[]> {
  // pgvector uses <=> for cosine distance (0 = identical, 2 = opposite)
  // We convert to similarity: 1 - distance
  const vectorLiteral = `[${embedding.join(',')}]`;

  const result = await pool.query<RetrievedChunk & { similarity: number }>(
    `SELECT
       id,
       document_id,
       chunk_text,
       metadata,
       1 - (embedding <=> $1::vector) AS similarity
     FROM document_chunks
     WHERE tenant_id = $2
     ORDER BY embedding <=> $1::vector
     LIMIT $3`,
    [vectorLiteral, tenantId, topK]
  );

  return result.rows.map((row) => ({
    id: row.id,
    document_id: row.document_id,
    chunk_text: row.chunk_text,
    similarity: parseFloat(String(row.similarity)),
    metadata: row.metadata,
  }));
}
