import express from 'express';
import { z } from 'zod';
import { pool, requireDb } from '../db/pool.js';
import { authenticate } from '../middleware/auth.js';
import { callAiService } from '../services/aiClient.js';
import { createAnalysisReport, logResearchActivity } from '../services/activityService.js';

const router = express.Router();
router.use(requireDb, authenticate);

const crisprSchema = z.object({
  guideRna: z.string().trim().min(17, 'Guide RNA must be at least 17 bases').max(30),
  targetSequence: z.string().trim().optional().default(''),
  organism: z.string().trim().min(2).max(120).default('Homo sapiens'),
  genomeVersion: z.string().trim().min(2).max(64).default('GRCh38'),
  pamSite: z.string().trim().max(16).optional().default('NGG'),
});

router.post('/analyze', async (req, res, next) => {
  try {
    const parsed = crisprSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'ValidationError',
        message: parsed.error.issues[0]?.message || 'Invalid CRISPR guide RNA input.',
      });
    }

    const { guideRna, targetSequence, organism, genomeVersion, pamSite } = parsed.data;
    const aiResult = await callAiService('post', '/api/ml/crispr/analyze', {
      guide_rna: guideRna,
      target_sequence: targetSequence,
      organism,
      genome_version: genomeVersion,
      pam_site: pamSite,
    });

    const { rows } = await pool.query(
      `INSERT INTO crispr_analyses (
        user_id, guide_rna, target_sequence, organism, genome_version,
        pam_site, specificity_score, off_target_sites, risk_level,
        explanation, limitations
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      RETURNING *`,
      [
        req.user.id,
        aiResult.guide_rna,
        targetSequence,
        organism,
        genomeVersion,
        pamSite,
        aiResult.specificity_score,
        JSON.stringify(aiResult.off_target_sites || []),
        aiResult.risk_level,
        aiResult.explanation,
        aiResult.limitations,
      ]
    );

    const saved = rows[0];
    const report = await createAnalysisReport({
      userId: req.user.id,
      analysisType: 'crispr_safety',
      sourceAnalysisId: saved.id,
      title: `CRISPR Safety: ${aiResult.guide_rna}`,
      inputSummary: { guideRna: aiResult.guide_rna, organism, genomeVersion, pamSite },
      modelName: aiResult.model_name || 'BioPython CRISPR Specificity Analyzer',
      modelVersion: aiResult.model_version || '1.0.0',
      results: aiResult,
      confidence: `${aiResult.risk_level} risk`,
      supportingEvidence: aiResult.supporting_evidence || [],
      limitations: aiResult.limitations,
    });

    await logResearchActivity({
      userId: req.user.id,
      module: 'crispr_safety',
      action: 'CRISPR Off-Target Check',
      summary: `Evaluated sgRNA ${aiResult.guide_rna} on ${organism} (${genomeVersion})`,
      metadata: { analysisId: saved.id, reportId: report.id },
    });

    return res.status(201).json({
      analysis: saved,
      reportId: report.id,
      result: aiResult,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/history', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM crispr_analyses WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [req.user.id]
    );
    return res.json({ history: rows });
  } catch (err) {
    return next(err);
  }
});

export default router;
