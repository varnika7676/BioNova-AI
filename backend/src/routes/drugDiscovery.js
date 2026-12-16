import fs from 'fs';
import express from 'express';
import { pool, requireDb } from '../db/pool.js';
import { authenticate } from '../middleware/auth.js';
import { moleculeUpload } from '../middleware/upload.js';
import { callAiService } from '../services/aiClient.js';
import { createAnalysisReport, logResearchActivity } from '../services/activityService.js';

const router = express.Router();
router.use(requireDb, authenticate);

router.post('/analyze', moleculeUpload.single('structureFile'), async (req, res, next) => {
  const uploadedPath = req.file?.path;
  try {
    let fileContent = '';
    let fileExt = '';
    if (uploadedPath) {
      fileContent = fs.readFileSync(uploadedPath, 'utf-8');
      fileExt = req.file.originalname.split('.').pop()?.toLowerCase() || '';
    }

    const compoundName = (req.body.compoundName || '').trim();
    const smiles = (req.body.smiles || '').trim();
    const proteinTarget = (req.body.proteinTarget || '').trim();

    if (!compoundName && !smiles && !fileContent) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Provide a compound name, SMILES string, or supported molecular structure file.',
      });
    }

    const aiResult = await callAiService('post', '/api/ml/drug-discovery/analyze', {
      compound_name: compoundName,
      smiles,
      protein_target: proteinTarget,
      structure_file_content: fileContent || null,
      structure_file_ext: fileExt || null,
    });

    const { rows } = await pool.query(
      `INSERT INTO drug_analyses (
        user_id, compound_name, smiles, protein_target, molecular_weight,
        descriptors, predicted_properties, candidate_score, confidence,
        model_name, model_version, explanation, limitations, data_source
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
      RETURNING *`,
      [
        req.user.id,
        aiResult.compound_name,
        aiResult.smiles,
        aiResult.protein_target || proteinTarget,
        aiResult.molecular_weight,
        JSON.stringify(aiResult.descriptors || {}),
        JSON.stringify(aiResult.predicted_properties || {}),
        aiResult.candidate_score,
        aiResult.confidence,
        aiResult.model_name,
        aiResult.model_version,
        aiResult.explanation,
        aiResult.limitations,
        aiResult.data_source,
      ]
    );

    const saved = rows[0];
    const report = await createAnalysisReport({
      userId: req.user.id,
      analysisType: 'drug_discovery',
      sourceAnalysisId: saved.id,
      title: `Drug Discovery: ${aiResult.compound_name}`,
      inputSummary: {
        compoundName: aiResult.compound_name,
        smiles: aiResult.smiles,
        proteinTarget: aiResult.protein_target,
      },
      modelName: aiResult.model_name,
      modelVersion: aiResult.model_version,
      results: aiResult,
      confidence: aiResult.confidence,
      supportingEvidence: aiResult.supporting_evidence || [],
      limitations: aiResult.limitations,
    });

    await logResearchActivity({
      userId: req.user.id,
      module: 'drug_discovery',
      action: 'Compound Analysis',
      summary: `Analyzed ${aiResult.compound_name} (${aiResult.protein_target || 'general target'})`,
      metadata: { analysisId: saved.id, reportId: report.id },
    });

    return res.status(201).json({
      analysis: saved,
      reportId: report.id,
      result: aiResult,
    });
  } catch (err) {
    return next(err);
  } finally {
    if (uploadedPath && fs.existsSync(uploadedPath)) {
      fs.unlink(uploadedPath, () => {});
    }
  }
});

router.get('/history', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM drug_analyses WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [req.user.id]
    );
    return res.json({ history: rows });
  } catch (err) {
    return next(err);
  }
});

export default router;
