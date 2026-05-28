import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { tenantGuard } from '../../middleware/tenantGuard';
import { queryLimiter } from '../../middleware/rateLimiter';
import * as queryController from '../controllers/queryController';

const router = Router({ mergeParams: true });

router.post(
  '/',
  authenticate,
  tenantGuard,
  queryLimiter,
  queryController.query
);

export default router;
