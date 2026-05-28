import { Router, Request, Response, NextFunction } from 'express';
import multer, { MulterError } from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { authenticate } from '../../middleware/auth';
import { tenantGuard } from '../../middleware/tenantGuard';
import { uploadLimiter } from '../../middleware/rateLimiter';
import * as documentController from '../controllers/documentController';
import { config } from '../../config';

// Use absolute path — relative paths can behave unexpectedly on Windows
const uploadDir = path.resolve(config.uploads.dir);

const storage = multer.diskStorage({
  destination: uploadDir,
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

// Wrap multer so its errors reach our central error handler
function handleUpload(req: Request, res: Response, next: NextFunction): void {
  upload.single('file')(req, res, (err) => {
    if (err instanceof MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: `File too large. Max size is ${config.uploads.maxFileSizeMB}MB` });
        return;
      }
      res.status(400).json({ error: err.message });
      return;
    }
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }
    next();
  });
}

const router = Router({ mergeParams: true });

router.post(
  '/',
  authenticate,
  tenantGuard,
  uploadLimiter,
  handleUpload,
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
