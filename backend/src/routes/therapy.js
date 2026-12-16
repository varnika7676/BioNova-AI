import express from 'express';
import { z } from 'zod';
import { pool, requireDb } from '../db/pool.js';
import { authenticate } from '../middleware/auth.js';
import { callAiService } from '../services/aiClient.js';
import { createAnalysisReport, logResearchActivity } from '../services/activityService.js';

const router = express.Router();
router.use(requireDb, authenticate);

const therapySchema = z.object({
  diseaseType: z.string().trim().min(2, 'Disease or cancer type is required').max(200),
  biomarkers: z.array(z.string().trim()).optional().default([]),
  mutations: z.array(z.string().trim()).optional().default([]),
  biologicalProfile: z.record(z.any()).optional().default({}),
});

router.post('/predict', async (req, res, next) => {
  try {
    const parsed = therapySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'ValidationError',
        message: parsed.error.issues[0]?.message || 'Invalid therapy prediction input.',
      });
    }

    const { diseaseType, biomarkers, mutations, biologicalProfile } = parsed.data;
    const aiResult = await callAiService('post', '/api/ml/therapy/predict', {
      disease_type: diseaseType,
      biomarkers,
      mutations,
      biological_profile: biologicalProfile,
    });

    const { rows } = await pool.query(
      `INSERT INTO therapy_analyses (
        user_id, disease_type, biomarkers, mutations, biological_profile,
        candidate_therapies, confidence, model_name, model_version,
        supporting_evidence, limitations
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      RETURNING *`,
      [
        req.user.id,
        diseaseType,
        JSON.stringify(biomarkers),
        JSON.stringify(mutations),
        JSON.stringify(biologicalProfile),
        JSON.stringify(aiResult.candidate_therapies || []),
        aiResult.confidence,
        aiResult.model_name,
        aiResult.model_version,
        JSON.stringify(aiResult.supporting_evidence || []),
        aiResult.limitations,
      ]
    );

    const saved = rows[0];
    const report = await createAnalysisReport({
      userId: req.user.id,
      analysisType: 'therapy_prediction',
      sourceAnalysisId: saved.id,
      title: `Therapy Prediction: ${diseaseType}`,
      inputSummary: { diseaseType, biomarkers, mutations },
      modelName: aiResult.model_name,
      modelVersion: aiResult.model_version,
      results: aiResult,
      confidence: aiResult.confidence,
      supportingEvidence: aiResult.supporting_evidence || [],
      limitations: aiResult.limitations,
    });

    await logResearchActivity({
      userId: req.user.id,
      module: 'therapy_prediction',
      action: 'Therapy Response Prediction',
      summary: `Evaluated ${aiResult.candidate_therapies?.length || 0} candidate therapies for ${diseaseType}`,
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
      `SELECT * FROM therapy_analyses WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [req.user.id]
    );
    return res.json({ history: rows });
  } catch (err) {
    return next(err);
  }
});

export default router;
