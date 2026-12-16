import express from 'express';
import { z } from 'zod';
import { pool, requireDb } from '../db/pool.js';
import { authenticate } from '../middleware/auth.js';
import { callAiService } from '../services/aiClient.js';
import { createAnalysisReport, logResearchActivity } from '../services/activityService.js';

const router = express.Router();
router.use(requireDb, authenticate);

const cgtSchema = z.object({
  therapyCategory: z.enum(['cell_therapy', 'gene_therapy', 'combined']).default('combined'),
  diseaseIndication: z.string().trim().min(2, 'Disease indication is required').max(200),
  modality: z.string().trim().max(160).optional().default('All modalities'),
  biologicalProfile: z.record(z.any()).optional().default({}),
  geneticInfo: z.record(z.any()).optional().default({}),
});

router.post('/analyze', async (req, res, next) => {
  try {
    const parsed = cgtSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'ValidationError',
        message: parsed.error.issues[0]?.message || 'Invalid cell & gene therapy input.',
      });
    }

    const { therapyCategory, diseaseIndication, modality, biologicalProfile, geneticInfo } = parsed.data;
    const aiResult = await callAiService('post', '/api/ml/cell-gene-therapy/analyze', {
      therapy_category: therapyCategory,
      disease_indication: diseaseIndication,
      modality,
      biological_profile: biologicalProfile,
      genetic_info: geneticInfo,
    });

    const { rows } = await pool.query(
      `INSERT INTO cell_gene_therapy_analyses (
        user_id, therapy_category, disease_indication, modality,
        biological_profile, genetic_info, candidate_approaches,
        supporting_evidence, limitations
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING *`,
      [
        req.user.id,
        therapyCategory,
        diseaseIndication,
        modality,
        JSON.stringify(biologicalProfile),
        JSON.stringify(geneticInfo),
        JSON.stringify(aiResult.candidate_approaches || []),
        JSON.stringify(aiResult.supporting_evidence || []),
        aiResult.limitations,
      ]
    );

    const saved = rows[0];
    const report = await createAnalysisReport({
      userId: req.user.id,
      analysisType: 'cell_gene_therapy',
      sourceAnalysisId: saved.id,
      title: `Cell & Gene Therapy Plan: ${diseaseIndication}`,
      inputSummary: { therapyCategory, diseaseIndication, modality, geneticInfo },
      modelName: aiResult.model_name || 'BioNova CGT Evidence Matcher',
      modelVersion: aiResult.model_version || '1.0.0',
      results: aiResult,
      confidence: aiResult.confidence || 'Research-evidence match',
      supportingEvidence: aiResult.supporting_evidence || [],
      limitations: aiResult.limitations,
    });

    await logResearchActivity({
      userId: req.user.id,
      module: 'cell_gene_therapy',
      action: 'Cell & Gene Therapy Planning',
      summary: `Compared ${aiResult.candidate_approaches?.length || 0} CGT approaches for ${diseaseIndication}`,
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
      `SELECT * FROM cell_gene_therapy_analyses WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [req.user.id]
    );
    return res.json({ history: rows });
  } catch (err) {
    return next(err);
  }
});

export default router;
