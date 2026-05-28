import { Response, NextFunction } from 'express';
import { RequestWithTenant } from '../../types';
import { querySchema } from '../validators/queryValidator';
import { runQuery } from '../../services/queryService';
import { getTenantById } from '../../services/tenantService';

export async function query(
  req: RequestWithTenant,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = querySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten().fieldErrors });
      return;
    }

    const { tenantId } = req.params;
    const { question } = parsed.data;

    // Fetch tenant name for the system prompt (from cache usually)
    let tenantName: string | undefined;
    try {
      const tenant = await getTenantById(tenantId);
      tenantName = tenant.name;
    } catch {
      // non-critical — system prompt just uses a generic name
    }

    const result = await runQuery(tenantId, question, tenantName);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
