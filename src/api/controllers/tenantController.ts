import { Request, Response, NextFunction } from 'express';
import { createTenantSchema, loginSchema } from '../validators/tenantValidator';
import * as tenantService from '../../services/tenantService';
import { signToken } from '../../utils/jwt';

export async function createTenant(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = createTenantSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten().fieldErrors });
      return;
    }

    const { name, slug, plan } = parsed.data;
    const { tenant, apiKey } = await tenantService.createTenant(name, slug, plan);

    // Return the raw API key once — never stored in plaintext
    res.status(201).json({
      tenant,
      apiKey,
      message: 'Save this API key — it will not be shown again',
    });
  } catch (err) {
    next(err);
  }
}

export async function getTenant(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const tenant = await tenantService.getTenantById(req.params.id);
    res.json({ tenant });
  } catch (err) {
    next(err);
  }
}

export async function login(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const tenant = await tenantService.getTenantByApiKey(parsed.data.apiKey);
    if (!tenant) {
      res.status(401).json({ error: 'Invalid API key' });
      return;
    }

    const token = signToken({ tenantId: tenant.id, role: 'viewer' });
    res.json({ token, tenant });
  } catch (err) {
    next(err);
  }
}
