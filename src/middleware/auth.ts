import { Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';
import { RequestWithTenant } from '../types';

export function authenticate(
  req: RequestWithTenant,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing or invalid authorization header' });
    return;
  }

  const token = authHeader.slice(7);

  try {
    req.tenant = verifyToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}
