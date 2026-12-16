import express from 'express';
import PDFDocument from 'pdfkit';
import { pool, requireDb } from '../db/pool.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();
router.use(requireDb, authenticate);

router.get('/', async (req, res, next) => {
  try {
    const moduleFilter = (req.query.module || '').trim();
    const search = (req.query.search || '').trim();
    const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);

    const params = [req.user.id];
    const conditions = ['user_id = $1'];

    if (moduleFilter && moduleFilter !== 'all') {
      params.push(moduleFilter);
      conditions.push(`analysis_type = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(title ILIKE $${params.length} OR model_name ILIKE $${params.length})`);
    }
    params.push(limit);

    const { rows } = await pool.query(
      `SELECT id, user_id, analysis_type, source_analysis_id, title, input_summary,
              model_name, model_version, results, confidence, supporting_evidence,
              limitations, created_at
       FROM reports
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC
       LIMIT $${params.length}`,
      params
    );

    return res.json({ reports: rows });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const reportId = Number(req.params.id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ error: 'ValidationError', message: 'Invalid report ID.' });
    }

    const { rows } = await pool.query(
      `SELECT * FROM reports WHERE id = $1 AND user_id = $2`,
      [reportId, req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'NotFound', message: 'Report not found.' });
    }
    return res.json({ report: rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id/pdf', async (req, res, next) => {
  try {
    const reportId = Number(req.params.id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ error: 'ValidationError', message: 'Invalid report ID.' });
    }

    const { rows } = await pool.query(
      `SELECT r.*, u.full_name, u.institution
       FROM reports r
       JOIN users u ON u.id = r.user_id
       WHERE r.id = $1 AND r.user_id = $2`,
      [reportId, req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'NotFound', message: 'Report not found.' });
    }

    const report = rows[0];
    const doc = new PDFDocument({ margin: 48, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="bionova-report-${report.id}.pdf"`
    );
    doc.pipe(res);

    // Header
    doc
      .rect(0, 0, doc.page.width, 76)
      .fill('#102A43');
    doc
      .fillColor('#FFFFFF')
      .fontSize(20)
      .font('Helvetica-Bold')
      .text('BioNova AI — Research Analysis Report', 48, 22);
    doc
      .fillColor('#9FB3C8')
      .fontSize(10)
      .font('Helvetica')
      .text('AI for Drug Discovery and Cell & Gene Therapies', 48, 48);

    doc.moveDown(2.5);
    doc.fillColor('#102A43').fontSize(16).font('Helvetica-Bold').text(report.title, 48);
    doc.moveDown(0.5);

    const metaLines = [
      `Report ID: #${report.id}   |   User ID: #${report.user_id} (${report.full_name})`,
      `Institution: ${report.institution || 'Independent Research'}`,
      `Module: ${report.analysis_type}   |   Created: ${new Date(report.created_at).toISOString()}`,
      `Model: ${report.model_name} (v${report.model_version})`,
      `Confidence / Classification: ${report.confidence || 'N/A'}`,
    ];
    doc.fontSize(10).font('Helvetica').fillColor('#486581');
    for (const line of metaLines) {
      doc.text(line);
    }

    const writeSection = (heading, body) => {
      doc.moveDown(1);
      doc.fontSize(12).font('Helvetica-Bold').fillColor('#1261A0').text(heading);
      doc.moveTo(48, doc.y + 2).lineTo(547, doc.y + 2).strokeColor('#D9E2EC').stroke();
      doc.moveDown(0.4);
      doc.fontSize(9.5).font('Helvetica').fillColor('#102A43').text(body, {
        width: 499,
      });
    };

    const sanitizedResults =
      report.results && typeof report.results === 'object'
        ? {
            ...report.results,
            ...(report.results.structure_svg
              ? { structure_svg: '[2D Molecular Structure SVG omitted from PDF text summary]' }
              : {}),
          }
        : report.results;

    writeSection('Input Summary', JSON.stringify(report.input_summary, null, 2));
    writeSection('Generated Results', JSON.stringify(sanitizedResults, null, 2));

    const evidenceText = Array.isArray(report.supporting_evidence) && report.supporting_evidence.length
      ? report.supporting_evidence.map((e, i) => `${i + 1}. ${typeof e === 'string' ? e : JSON.stringify(e)}`).join('\n')
      : 'See model details and computational descriptors above.';
    writeSection('Supporting Evidence', evidenceText);

    writeSection(
      'Scientific Limitations & Disclaimer',
      `${report.limitations}\n\nNote: BioNova AI outputs are for biomedical research support only and do not constitute clinical or medical advice.`
    );

    doc.end();
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const reportId = Number(req.params.id);
    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({ error: 'ValidationError', message: 'Invalid report ID.' });
    }

    const { rowCount } = await pool.query(
      `DELETE FROM reports WHERE id = $1 AND user_id = $2`,
      [reportId, req.user.id]
    );
    if (rowCount === 0) {
      return res.status(404).json({ error: 'NotFound', message: 'Report not found.' });
    }
    return res.json({ message: 'Report deleted successfully.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
