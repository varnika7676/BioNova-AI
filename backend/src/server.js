import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { dbState, initDatabase, testDbConnection } from './db/pool.js';
import { checkAiServiceHealth } from './services/aiClient.js';
import { errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import drugDiscoveryRoutes from './routes/drugDiscovery.js';
import mutationRoutes from './routes/mutation.js';
import therapyRoutes from './routes/therapy.js';
import admetRoutes from './routes/admet.js';
import crisprRoutes from './routes/crispr.js';
import cellGeneTherapyRoutes from './routes/cellGeneTherapy.js';
import researchRoutes from './routes/research.js';
import reportsRoutes from './routes/reports.js';
import datasetsRoutes from './routes/datasets.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true, limit: '5mb' }));

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 400,
    standardHeaders: true,
    legacyHeaders: false,
  });
  app.use('/api', limiter);

  app.get('/api/health', async (_req, res) => {
    const dbOk = await testDbConnection();
    const aiHealth = await checkAiServiceHealth();
    const status = dbOk && aiHealth.connected ? 'ok' : 'degraded';
    res.status(200).json({
      service: 'bionova-ai-backend',
      status,
      database: {
        connected: dbOk,
        databaseName: env.pgDatabase,
        error: dbState.error,
      },
      aiService: aiHealth,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/drug-discovery', drugDiscoveryRoutes);
  app.use('/api/mutation', mutationRoutes);
  app.use('/api/therapy', therapyRoutes);
  app.use('/api/admet', admetRoutes);
  app.use('/api/crispr', crisprRoutes);
  app.use('/api/cell-gene-therapy', cellGeneTherapyRoutes);
  app.use('/api/research', researchRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/datasets', datasetsRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'NotFound', message: 'API endpoint not found.' });
  });

  app.use(errorHandler);
  return app;
}

const isDirectRun = process.argv[1] && process.argv[1].endsWith('server.js');
if (isDirectRun) {
  const app = createApp();
  initDatabase().catch((err) => {
    console.error('[BioNova DB] Initialization error:', err.message);
  });
  app.listen(env.port, () => {
    console.log(`[BioNova Backend] Listening on http://localhost:${env.port}`);
  });
}
