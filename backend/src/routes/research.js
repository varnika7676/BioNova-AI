import fs from 'fs';
import path from 'path';
import express from 'express';
import { z } from 'zod';
import { pool, requireDb } from '../db/pool.js';
import { authenticate } from '../middleware/auth.js';
import { pdfUpload, UPLOADS_ROOT } from '../middleware/upload.js';
import { aiHttp, callAiService } from '../services/aiClient.js';
import { logResearchActivity } from '../services/activityService.js';

const router = express.Router();
router.use(requireDb, authenticate);

const chatSchema = z.object({
  question: z.string().trim().min(2, 'Question cannot be empty').max(2000),
  documentIds: z.array(z.number().int().positive()).optional(),
});

router.post('/upload', pdfUpload.single('document'), async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({
      error: 'ValidationError',
      message: 'Please attach a PDF research paper (.pdf).',
    });
  }

  const uploadedPath = req.file.path;
  const title = (req.body.title || req.file.originalname.replace(/\.pdf$/i, '')).trim();
  let docRecord = null;

  try {
    const insertDoc = await pool.query(
      `INSERT INTO research_documents (
        user_id, title, original_filename, stored_filename,
        file_size_bytes, mime_type, status
      )
      VALUES ($1,$2,$3,$4,$5,$6,'processing')
      RETURNING *`,
      [
        req.user.id,
        title,
        req.file.originalname,
        req.file.filename,
        req.file.size,
        req.file.mimetype || 'application/pdf',
      ]
    );
    docRecord = insertDoc.rows[0];

    const fileBuffer = fs.readFileSync(uploadedPath);
    const formData = new FormData();
    formData.append('user_id', String(req.user.id));
    formData.append('document_id', String(docRecord.id));
    formData.append('title', title);
    formData.append(
      'file',
      new Blob([fileBuffer], { type: 'application/pdf' }),
      req.file.originalname
    );

    const ingestRes = await aiHttp.post('/api/rag/ingest', formData, {
      timeout: 120000,
    });
    const ingestData = ingestRes.data;

    const chunks = ingestData.chunks || [];
    for (const chunk of chunks) {
      await pool.query(
        `INSERT INTO document_chunks (
          document_id, user_id, chunk_index, page_number, content, faiss_index_id
        )
        VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          docRecord.id,
          req.user.id,
          chunk.chunk_index,
          chunk.page_number,
          chunk.content,
          chunk.faiss_index_id,
        ]
      );
    }

    const updatedDoc = await pool.query(
      `UPDATE research_documents
       SET page_count = $1, chunk_count = $2, status = 'indexed'
       WHERE id = $3
       RETURNING *`,
      [ingestData.page_count || 0, chunks.length, docRecord.id]
    );

    await logResearchActivity({
      userId: req.user.id,
      module: 'research_assistant',
      action: 'PDF Indexed',
      summary: `Uploaded and indexed "${title}" (${ingestData.page_count || 0} pages, ${chunks.length} chunks)`,
      metadata: { documentId: docRecord.id },
    });

    return res.status(201).json({
      message: 'Research paper uploaded and indexed successfully.',
      document: updatedDoc.rows[0],
    });
  } catch (err) {
    if (uploadedPath && fs.existsSync(uploadedPath)) {
      fs.unlink(uploadedPath, () => {});
    }
    if (docRecord) {
      await pool.query(
        `UPDATE research_documents SET status = 'failed', error_message = $1 WHERE id = $2`,
        [err.message, docRecord.id]
      );
    }
    if (err.response) {
      const error = new Error(err.response.data?.detail || 'Failed to process PDF document.');
      error.statusCode = err.response.status >= 400 && err.response.status < 500 ? err.response.status : 502;
      return next(error);
    }
    if (err.code === 'ECONNREFUSED') {
      const error = new Error('Python AI/ML service is unreachable. Start ai-service to index PDFs.');
      error.statusCode = 503;
      return next(error);
    }
    return next(err);
  }
});

router.get('/documents', async (req, res, next) => {
  try {
    const search = (req.query.search || '').trim();
    const params = [req.user.id];
    let sql = `
      SELECT id, title, original_filename, file_size_bytes, page_count, chunk_count, status, error_message, created_at
      FROM research_documents
      WHERE user_id = $1
    `;
    if (search) {
      params.push(`%${search}%`);
      sql += ` AND (title ILIKE $2 OR original_filename ILIKE $2)`;
    }
    sql += ` ORDER BY created_at DESC`;

    const { rows } = await pool.query(sql, params);
    return res.json({ documents: rows });
  } catch (err) {
    return next(err);
  }
});

router.post('/chat', async (req, res, next) => {
  try {
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'ValidationError',
        message: parsed.error.issues[0]?.message || 'Invalid chat question.',
      });
    }

    const { question, documentIds } = parsed.data;
    const docsRes = await pool.query(
      `SELECT id, title, original_filename
       FROM research_documents
       WHERE user_id = $1 AND status = 'indexed'`,
      [req.user.id]
    );

    if (docsRes.rows.length === 0) {
      return res.status(400).json({
        error: 'NoDocumentsIndexed',
        message: 'Upload at least one PDF research paper before asking questions.',
      });
    }

    const allowedIds = new Set(docsRes.rows.map((d) => d.id));
    const selectedIds = documentIds?.length
      ? documentIds.filter((id) => allowedIds.has(id))
      : Array.from(allowedIds);

    if (selectedIds.length === 0) {
      return res.status(400).json({
        error: 'InvalidDocumentSelection',
        message: 'None of the selected documents belong to your indexed library.',
      });
    }

    const aiResponse = await callAiService('post', '/api/rag/query', {
      user_id: req.user.id,
      question,
      document_ids: selectedIds,
    });

    await logResearchActivity({
      userId: req.user.id,
      module: 'research_assistant',
      action: 'RAG Query',
      summary: `Queried ${selectedIds.length} paper(s): "${question.slice(0, 80)}"`,
      metadata: { documentIds: selectedIds, geminiUsed: aiResponse.gemini_configured },
    });

    return res.json(aiResponse);
  } catch (err) {
    return next(err);
  }
});

router.delete('/documents/:id', async (req, res, next) => {
  try {
    const docId = Number(req.params.id);
    if (!Number.isInteger(docId) || docId <= 0) {
      return res.status(400).json({ error: 'ValidationError', message: 'Invalid document ID.' });
    }

    const existing = await pool.query(
      `SELECT * FROM research_documents WHERE id = $1 AND user_id = $2`,
      [docId, req.user.id]
    );
    if (existing.rows.length === 0) {
      return res.status(404).json({ error: 'NotFound', message: 'Document not found.' });
    }

    const doc = existing.rows[0];
    try {
      await callAiService('delete', `/api/rag/documents/${docId}?user_id=${req.user.id}`);
    } catch (aiErr) {
      console.warn('[BioNova Research] Could not remove FAISS vectors from ai-service:', aiErr.message);
    }

    await pool.query(`DELETE FROM research_documents WHERE id = $1 AND user_id = $2`, [
      docId,
      req.user.id,
    ]);

    const filePath = path.join(
      UPLOADS_ROOT,
      'research',
      String(req.user.id),
      doc.stored_filename
    );
    if (fs.existsSync(filePath)) {
      fs.unlink(filePath, () => {});
    }

    return res.json({ message: 'Document deleted successfully.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
