import { Response, NextFunction } from 'express';
import { RequestWithTenant } from '../../types';
import * as documentService from '../../services/documentService';
import { ingestDocument } from '../../rag/ingestion';
import { logger } from '../../utils/logger';

export async function uploadDocument(
  req: RequestWithTenant,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No file uploaded' });
      return;
    }

    const { tenantId } = req.params;

    // Create the DB record first — status is 'processing'
    const doc = await documentService.createDocumentRecord(
      tenantId,
      req.file.filename,
      req.file.originalname
    );

    // Fire off ingestion in the background — don't block the response
    ingestDocument(tenantId, doc.id, req.file.path).catch((err) => {
      logger.error('Ingestion failed', {
        documentId: doc.id,
        error: err.message,
      });
      documentService
        .updateDocumentStatus(doc.id, tenantId, 'failed')
        .catch((): null => null);
    });

    res.status(202).json({
      document: doc,
      message: 'Document is being processed. Check status via GET /documents.',
    });
  } catch (err) {
    logger.error('Upload failed', { error: (err as Error).message, stack: (err as Error).stack });
    next(err);
  }
}

export async function listDocuments(
  req: RequestWithTenant,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const docs = await documentService.listDocuments(req.params.tenantId);
    res.json({ documents: docs, count: docs.length });
  } catch (err) {
    next(err);
  }
}

export async function deleteDocument(
  req: RequestWithTenant,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { tenantId, documentId } = req.params;
    await documentService.deleteDocument(documentId, tenantId);
    res.json({ message: 'Document deleted' });
  } catch (err) {
    next(err);
  }
}
