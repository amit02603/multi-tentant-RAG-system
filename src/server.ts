import app from './app';
import { config } from './config';
import pool from './db';
import { logger } from './utils/logger';
  
async function start() {
  // Quick DB connectivity check before accepting traffic
  try {
    await pool.query('SELECT 1');
    logger.info('Database connection established');
  } catch (err) {
    logger.error('Cannot connect to database — exiting', { error: (err as Error).message });
    process.exit(1);
  }

  app.listen(config.port, () => {
    logger.info(`Server running on port ${config.port}`, {
      env: config.nodeEnv,
    });
  });

  process.on('SIGTERM', async () => {
    logger.info('SIGTERM received, shutting down gracefully');
    await pool.end();
    process.exit(0);
  });
}

start();
