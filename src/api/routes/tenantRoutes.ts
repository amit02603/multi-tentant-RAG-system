import { Router } from 'express';
import * as tenantController from '../controllers/tenantController';

const router = Router();

router.post('/', tenantController.createTenant);
router.get('/:id', tenantController.getTenant);
router.post('/login', tenantController.login);

export default router;
