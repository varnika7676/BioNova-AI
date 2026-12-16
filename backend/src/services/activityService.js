import { pool } from '../db/pool.js';

export async function logResearchActivity({
  userId,
  module,
  action,
  summary,
  status = 'completed',
  metadata = {},
}) {
  const { rows } = await pool.query(
    `INSERT INTO research_activity (user_id, module, action, summary, status, metadata)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [userId, module, action, summary, status, JSON.stringify(metadata)]
  );
  return rows[0];
}

export async function createAnalysisReport({
  userId,
  analysisType,
  sourceAnalysisId,
  title,
  inputSummary,
  modelName,
  modelVersion,
  results,
  confidence,
  supportingEvidence = [],
  limitations,
}) {
  const { rows } = await pool.query(
    `INSERT INTO reports (
      user_id, analysis_type, source_analysis_id, title,
      input_summary, model_name, model_version, results,
      confidence, supporting_evidence, limitations
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    RETURNING *`,
    [
      userId,
      analysisType,
      sourceAnalysisId,
      title,
      JSON.stringify(inputSummary || {}),
      modelName || 'BioNova Computational Pipeline',
      modelVersion || '1.0.0',
      JSON.stringify(results || {}),
      confidence || 'N/A',
      JSON.stringify(supportingEvidence || []),
      limitations || 'Computational research analysis only; requires experimental validation.',
    ]
  );
  return rows[0];
}
