import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import fs from 'fs';
import { config } from './config';
import { errorHandler } from './middleware/errorHandler';
import tenantRoutes from './api/routes/tenantRoutes';
import documentRoutes from './api/routes/documentRoutes';
import queryRoutes from './api/routes/queryRoutes';

const app = express();

// Security headers
app.use(helmet());

// cors
app.use(cors());

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// It will Make sure the uploads directory exists
if (!fs.existsSync(config.uploads.dir)) {
  fs.mkdirSync(config.uploads.dir, { recursive: true });
}

// Routes
app.use('/tenant', tenantRoutes);
app.use('/tenant/:tenantId/documents', documentRoutes);
app.use('/tenant/:tenantId/query', queryRoutes);

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// As we all know Central error handler must be last
app.use(errorHandler);

export default app;
