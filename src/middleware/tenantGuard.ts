import { Response, NextFunction } from 'express';
import { RequestWithTenant } from '../types';

// This is the hard cross-tenant firewall.
// Even if someone gets a valid JWT for tenant A, they can't touch tenant B's routes.
export function tenantGuard(
  req: RequestWithTenant,
  res: Response,
  next: NextFunction
): void {
  if (!req.tenant) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const { tenantId } = req.params;

  // Admins can access any tenant (e.g. for internal tooling)
  if (req.tenant.role === 'admin') {
    next();
    return;
  }

  if (req.tenant.tenantId !== tenantId) {
    res.status(403).json({ error: 'Access denied: tenant mismatch' });
    return;
  }

  next();
}
