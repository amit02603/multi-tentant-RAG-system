import { Request } from 'express';

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  plan: string;
  created_at: Date;
}

export interface Document {
  id: string;
  tenant_id: string;
  filename: string;
  original_name: string;
  status: 'processing' | 'ready' | 'failed';
  page_count: number | null;
  chunk_count: number | null;
  created_at: Date;
}

export interface DocumentChunk {
  id: string;
  tenant_id: string;
  document_id: string;
  chunk_index: number;
  chunk_text: string;
  metadata: Record<string, unknown>;
  created_at: Date;
}

export interface RetrievedChunk {
  id: string;
  document_id: string;
  chunk_text: string;
  similarity: number;
  metadata: Record<string, unknown>;
}

export interface QueryResult {
  answer: string;
  sources: Array<{
    document_id: string;
    chunk_text: string;
    similarity: number;
  }>;
  confidence: 'high' | 'medium' | 'low';
  tenant_id: string;
}

export interface AuthPayload {
  tenantId: string;
  role: 'admin' | 'viewer';
}

export interface RequestWithTenant extends Request {
  tenant?: AuthPayload;
}
