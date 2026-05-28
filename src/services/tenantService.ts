import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import pool from '../db';
import { Tenant } from '../types';
import { AppError } from '../middleware/errorHandler';
import { cache } from './cacheService';

export async function createTenant(
  name: string,
  slug: string,
  plan = 'free'
): Promise<{ tenant: Tenant; apiKey: string }> {
  // Generate a random API key — we store only the hash
  const apiKey = uuidv4().replace(/-/g, '');
  const apiKeyHash = await bcrypt.hash(apiKey, 10);

  try {
    const result = await pool.query<Tenant>(
      `INSERT INTO tenants (name, slug, api_key_hash, plan)
       VALUES ($1, $2, $3, $4)
       RETURNING id, name, slug, plan, created_at`,
      [name, slug, apiKeyHash, plan]
    );
    return { tenant: result.rows[0], apiKey };
  } catch (err: unknown) {
    const pgErr = err as { code?: string };
    if (pgErr.code === '23505') {
      throw new AppError('Tenant slug already exists', 409);
    }
    throw err;
  }
}

export async function getTenantById(id: string): Promise<Tenant> {
  const cacheKey = `tenant:${id}`;
  const cached = await cache.get<Tenant>(cacheKey);
  if (cached) return cached;

  const result = await pool.query<Tenant>(
    'SELECT id, name, slug, plan, created_at FROM tenants WHERE id = $1',
    [id]
  );

  if (result.rows.length === 0) {
    throw new AppError('Tenant not found', 404);
  }

  await cache.set(cacheKey, result.rows[0], 600);
  return result.rows[0];
}

// Used for API key login — fetch by comparing bcrypt hashes
// Note: at scale this won't work (full table scan). Fix: store a non-sensitive key prefix.
export async function getTenantByApiKey(apiKey: string): Promise<Tenant | null> {
  const result = await pool.query<Tenant & { api_key_hash: string }>(
    'SELECT id, name, slug, plan, created_at, api_key_hash FROM tenants'
  );

  for (const row of result.rows) {
    const match = await bcrypt.compare(apiKey, row.api_key_hash);
    if (match) {
      const { api_key_hash: _hash, ...tenant } = row;
      return tenant;
    }
  }

  return null;
}
