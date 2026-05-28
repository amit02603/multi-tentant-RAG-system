import pool from '../db';
import { Document } from '../types';
import { AppError } from '../middleware/errorHandler';
import { cache } from './cacheService';

export async function createDocumentRecord(
  tenantId: string,
  filename: string,
  originalName: string
): Promise<Document> {
  const result = await pool.query<Document>(
    `INSERT INTO documents (tenant_id, filename, original_name, status)
     VALUES ($1, $2, $3, 'processing')
     RETURNING *`,
    [tenantId, filename, originalName]
  );
  return result.rows[0];
}

export async function updateDocumentStatus(
  id: string,
  tenantId: string,
  status: Document['status'],
  extra: { page_count?: number; chunk_count?: number } = {}
): Promise<void> {
  await pool.query(
    `UPDATE documents
     SET status = $1, page_count = COALESCE($2, page_count), chunk_count = COALESCE($3, chunk_count)
     WHERE id = $4 AND tenant_id = $5`,
    [status, extra.page_count ?? null, extra.chunk_count ?? null, id, tenantId]
  );
}

export async function listDocuments(tenantId: string): Promise<Document[]> {
  const result = await pool.query<Document>(
    'SELECT * FROM documents WHERE tenant_id = $1 ORDER BY created_at DESC',
    [tenantId]
  );
  return result.rows;
}

export async function getDocument(id: string, tenantId: string): Promise<Document> {
  const result = await pool.query<Document>(
    'SELECT * FROM documents WHERE id = $1 AND tenant_id = $2',
    [id, tenantId]
  );

  if (result.rows.length === 0) {
    throw new AppError('Document not found', 404);
  }

  return result.rows[0];
}

export async function deleteDocument(id: string, tenantId: string): Promise<void> {
  // tenant_id check is in the WHERE clause — safe by design
  const result = await pool.query(
    'DELETE FROM documents WHERE id = $1 AND tenant_id = $2 RETURNING id',
    [id, tenantId]
  );

  if (result.rowCount === 0) {
    throw new AppError('Document not found', 404);
  }

  await cache.del(`tenant:docs:${tenantId}`);
}
