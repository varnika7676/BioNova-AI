import fs from 'fs';
import express from 'express';
import { pool, requireDb } from '../db/pool.js';
import { authenticate } from '../middleware/auth.js';
import { sequenceUpload } from '../middleware/upload.js';
import { callAiService } from '../services/aiClient.js';
import { createAnalysisReport, logResearchActivity } from '../services/activityService.js';

const router = express.Router();
router.use(requireDb, authenticate);

router.post('/analyze', sequenceUpload.single('sequenceFile'), async (req, res, next) => {
  const uploadedPath = req.file?.path;
  try {
    let fileContent = '';
    if (uploadedPath) {
      fileContent = fs.readFileSync(uploadedPath, 'utf-8');
    }

    const geneSymbol = (req.body.geneSymbol || '').trim().toUpperCase();
    const referenceSequence = (req.body.referenceSequence || '').trim();
    const sampleSequence = (req.body.sampleSequence || fileContent || '').trim();
    const mutationNotation = (req.body.mutationNotation || '').trim();

    if (!referenceSequence && !sampleSequence && !mutationNotation) {
      return res.status(400).json({
        error: 'ValidationError',
        message: 'Provide DNA sequences (reference/sample) or mutation notation.',
      });
    }

    const aiResult = await callAiService('post', '/api/ml/mutation/analyze', {
      gene_symbol: geneSymbol,
      reference_sequence: referenceSequence,
      sample_sequence: sampleSequence,
      mutation_notation: mutationNotation,
    });

    const { rows } = await pool.query(
      `INSERT INTO mutation_analyses (
        user_id, gene_symbol, reference_sequence, sample_sequence,
        mutation_notation, variants, classification, supporting_evidence,
        explanation, limitations
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      RETURNING *`,
      [
        req.user.id,
        aiResult.gene_symbol || geneSymbol,
        aiResult.reference_sequence || referenceSequence,
        aiResult.sample_sequence || sampleSequence,
        aiResult.mutation_notation || mutationNotation,
        JSON.stringify(aiResult.variants || []),
        aiResult.classification,
        JSON.stringify(aiResult.supporting_evidence || []),
        aiResult.explanation,
        aiResult.limitations,
      ]
    );

    const saved = rows[0];
    const report = await createAnalysisReport({
      userId: req.user.id,
      analysisType: 'mutation_analysis',
      sourceAnalysisId: saved.id,
      title: `Mutation Analysis: ${aiResult.gene_symbol || aiResult.mutation_notation || 'DNA Sequence'}`,
      inputSummary: {
        geneSymbol: aiResult.gene_symbol,
        mutationNotation: aiResult.mutation_notation,
        variantCount: aiResult.variants?.length || 0,
      },
      modelName: aiResult.model_name || 'BioPython + ClinVar/NCBI Annotator',
      modelVersion: aiResult.model_version || '1.0.0',
      results: aiResult,
      confidence: aiResult.classification,
      supportingEvidence: aiResult.supporting_evidence || [],
      limitations: aiResult.limitations,
    });

    await logResearchActivity({
      userId: req.user.id,
      module: 'mutation_analysis',
      action: 'Variant Analysis',
      summary: `Identified ${aiResult.variants?.length || 0} variant(s) (${aiResult.classification})`,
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
      `SELECT * FROM mutation_analyses WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [req.user.id]
    );
    return res.json({ history: rows });
  } catch (err) {
    return next(err);
  }
});

export default router;
