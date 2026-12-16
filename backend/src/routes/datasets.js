import express from 'express';
import { pool, requireDb } from '../db/pool.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import { callAiService } from '../services/aiClient.js';

const router = express.Router();
router.use(requireDb, authenticate);

router.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, name, module, source, version, description, record_count,
              license, validation_status, last_trained_at, created_at
       FROM ml_datasets
       ORDER BY module ASC, name ASC`
    );

    let aiRegistry = null;
    try {
      aiRegistry = await callAiService('get', '/api/ml/datasets');
    } catch {
      aiRegistry = null;
    }

    return res.json({
      datasets: rows,
      aiServiceRegistry: aiRegistry,
      notice:
        'ML training datasets are managed securely in backend storage and are separate from user-uploaded research PDFs.',
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/sync', requireAdmin, async (_req, res, next) => {
  try {
    const registry = await callAiService('get', '/api/ml/datasets');
    const items = registry.datasets || [];
    for (const ds of items) {
      await pool.query(
        `INSERT INTO ml_datasets (
          name, module, source, version, description, record_count,
          license, file_path, validation_status, last_trained_at
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT (name) DO UPDATE SET
          module = EXCLUDED.module,
          source = EXCLUDED.source,
          version = EXCLUDED.version,
          description = EXCLUDED.description,
          record_count = EXCLUDED.record_count,
          license = EXCLUDED.license,
          validation_status = EXCLUDED.validation_status,
          last_trained_at = EXCLUDED.last_trained_at`,
        [
          ds.name,
          ds.module,
          ds.source,
          ds.version,
          ds.description,
          ds.record_count || 0,
          ds.license,
          '[protected-backend-storage]',
          ds.validation_status || 'validated',
          ds.last_trained_at || new Date().toISOString(),
        ]
      );
    }

    const { rows } = await pool.query(`SELECT * FROM ml_datasets ORDER BY module, name`);
    return res.json({ message: 'Dataset registry synchronized.', datasets: rows });
  } catch (err) {
    return next(err);
  }
});

export default router;
