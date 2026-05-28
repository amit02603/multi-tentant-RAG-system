import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { authenticate } from '../../middleware/auth';
import { tenantGuard } from '../../middleware/tenantGuard';
import { uploadLimiter } from '../../middleware/rateLimiter';
import * as documentController from '../controllers/documentController';
import { config } from '../../config';

const storage = multer.diskStorage({
  destination: config.uploads.dir,
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: config.uploads.maxFileSizeMB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      cb(new Error('Only PDF files are allowed'));
      return;
    }
    cb(null, true);
  },
});

const router = Router({ mergeParams: true });

router.post(
  '/',
  authenticate,
  tenantGuard,
  uploadLimiter,
  upload.single('file'),
  documentController.uploadDocument
);

router.get('/', authenticate, tenantGuard, documentController.listDocuments);

router.delete(
  '/:documentId',
  authenticate,
  tenantGuard,
  documentController.deleteDocument
);

export default router;
