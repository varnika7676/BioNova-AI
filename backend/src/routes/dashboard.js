import express from 'express';
import { pool, requireDb } from '../db/pool.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

router.use(requireDb, authenticate);

router.get('/statistics', async (req, res, next) => {
  try {
    const userId = req.user.id;

    const countsQuery = await pool.query(
      `SELECT
        (SELECT COUNT(*)::int FROM drug_analyses WHERE user_id = $1) AS drug_count,
        (SELECT COUNT(*)::int FROM mutation_analyses WHERE user_id = $1) AS mutation_count,
        (SELECT COUNT(*)::int FROM therapy_analyses WHERE user_id = $1) AS therapy_count,
        (SELECT COUNT(*)::int FROM admet_analyses WHERE user_id = $1) AS admet_count,
        (SELECT COUNT(*)::int FROM crispr_analyses WHERE user_id = $1) AS crispr_count,
        (SELECT COUNT(*)::int FROM cell_gene_therapy_analyses WHERE user_id = $1) AS cgt_count,
        (SELECT COUNT(*)::int FROM reports WHERE user_id = $1) AS report_count,
        (SELECT COUNT(*)::int FROM research_documents WHERE user_id = $1) AS document_count`,
      [userId]
    );

    const c = countsQuery.rows[0];
    const totalAnalyses =
      c.drug_count +
      c.mutation_count +
      c.therapy_count +
      c.admet_count +
      c.crispr_count +
      c.cgt_count;

    const analysesByType = [
      { module: 'Drug Discovery', count: c.drug_count },
      { module: 'Mutation Analysis', count: c.mutation_count },
      { module: 'Therapy Prediction', count: c.therapy_count },
      { module: 'ADMET', count: c.admet_count },
      { module: 'CRISPR Safety', count: c.crispr_count },
      { module: 'Cell & Gene Therapy', count: c.cgt_count },
    ];

    const last7DaysQuery = await pool.query(
      `WITH days AS (
         SELECT generate_series(
           CURRENT_DATE - INTERVAL '6 days',
           CURRENT_DATE,
           INTERVAL '1 day'
         )::date AS day
       )
       SELECT
         to_char(d.day, 'Mon DD') AS label,
         d.day::text AS date,
         COALESCE(COUNT(ra.id), 0)::int AS count
       FROM days d
       LEFT JOIN research_activity ra
         ON ra.user_id = $1
        AND ra.created_at::date = d.day
       GROUP BY d.day
       ORDER BY d.day ASC`,
      [userId]
    );

    return res.json({
      statistics: {
        totalAnalyses,
        drugDiscoveryAnalyses: c.drug_count,
        mutationAnalyses: c.mutation_count,
        generatedReports: c.report_count,
        uploadedDocuments: c.document_count,
      },
      analysesByType,
      activityLast7Days: last7DaysQuery.rows,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/activity', async (req, res, next) => {
  try {
    const userId = req.user.id;
    const [activityRes, reportsRes] = await Promise.all([
      pool.query(
        `SELECT id, module, action, summary, status, metadata, created_at
         FROM research_activity
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 12`,
        [userId]
      ),
      pool.query(
        `SELECT id, analysis_type, title, model_name, model_version, confidence, created_at
         FROM reports
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT 8`,
        [userId]
      ),
    ]);

    return res.json({
      recentActivity: activityRes.rows,
      recentResults: reportsRes.rows,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
