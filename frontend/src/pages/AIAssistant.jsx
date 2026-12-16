import React, { useEffect, useState } from 'react';
import { Bot, FileText, Loader2, Search, Send, Trash2, Upload } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { StatusAlert } from '../components/StatusAlert';
import api, { extractErrorMessage } from '../services/api';

const SAMPLE_PROMPTS = [
  'Explain the research paper.',
  'What are the main findings?',
  'Summarize the methodology.',
  'Explain the role of CRISPR-Cas9.',
  'Compare the research findings of the uploaded papers.',
];

export default function AIAssistant() {
  const [documents, setDocuments] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [uploading, setUploading] = useState(false);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadDocuments = async (q = '') => {
    try {
      const res = await api.get('/research/documents', { params: q ? { search: q } : {} });
      const docs = res.data.documents || [];
      setDocuments(docs);
      setSelectedIds(docs.filter((d) => d.status === 'indexed').map((d) => d.id));
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to load uploaded documents.'));
    }
  };

  useEffect(() => {
    loadDocuments();
  }, []);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setSuccess('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('document', file);
      formData.append('title', file.name.replace(/\.pdf$/i, ''));
      await api.post('/research/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSuccess(`"${file.name}" extracted, chunked, and indexed into FAISS.`);
      await loadDocuments(searchTerm);
    } catch (err) {
      setError(extractErrorMessage(err, 'PDF upload & indexing failed.'));
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDelete = async (id, title) => {
    setError('');
    try {
      await api.delete(`/research/documents/${id}`);
      setSuccess(`Deleted "${title}".`);
      await loadDocuments(searchTerm);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete document.'));
    }
  };

  const toggleDoc = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const askQuestion = async (promptText) => {
    const q = (promptText ?? question).trim();
    if (!q) return;
    setError('');
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    if (!promptText) setQuestion('');
    setAsking(true);

    try {
      const res = await api.post('/research/chat', {
        question: q,
        documentIds: selectedIds,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.data.answer,
          citations: res.data.citations || [],
          modelUsed: res.data.model_used,
          geminiConfigured: res.data.gemini_configured,
        },
      ]);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to query research documents.'));
    } finally {
      setAsking(false);
    }
  };

  return (
    <AppLayout
      title="AI Biomedical Research Assistant"
      subtitle="Upload PDF research papers, search indexed passages via FAISS, and query with citation-grounded RAG."
    >
      <StatusAlert type="error" message={error} />
      <StatusAlert type="success" message={success} />

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Document Library */}
        <section className="lg:col-span-4 bionova-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#102A43]">Research Papers (PDF)</h2>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1261A0] text-white text-xs font-semibold cursor-pointer hover:opacity-95">
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {uploading ? 'Indexing...' : 'Upload PDF'}
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleUpload}
                disabled={uploading}
                className="hidden"
              />
            </label>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#627D98] absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                loadDocuments(e.target.value);
              }}
              placeholder="Search uploaded papers..."
              className="bionova-input pl-9 py-1.5 text-xs"
            />
          </div>

          {documents.length === 0 ? (
            <div className="text-center py-8 text-xs text-[#627D98] border border-dashed border-[#D9E2EC] rounded-xl">
              No PDFs uploaded yet. Upload biomedical papers to ask grounded questions.
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="p-3 rounded-xl border border-[#D9E2EC] bg-[#F8FBFE] flex items-start justify-between gap-2"
                >
                  <label className="flex items-start gap-2.5 cursor-pointer min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(doc.id)}
                      onChange={() => toggleDoc(doc.id)}
                      disabled={doc.status !== 'indexed'}
                      className="mt-1"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#102A43] truncate flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5 text-[#159A9C] shrink-0" />
                        {doc.title}
                      </div>
                      <div className="text-[11px] text-[#627D98]">
                        {doc.page_count} pages · {doc.chunk_count} chunks · {doc.status}
                      </div>
                    </div>
                  </label>
                  <button
                    type="button"
                    onClick={() => handleDelete(doc.id, doc.title)}
                    className="text-slate-400 hover:text-red-600 p-1"
                    title="Delete paper"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Chat Workspace */}
        <section className="lg:col-span-8 bionova-card p-5 flex flex-col min-h-[540px]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EEF5] pb-3 mb-4">
            <div className="flex items-center gap-2 font-semibold text-sm text-[#102A43]">
              <Bot className="w-4 h-4 text-[#159A9C]" />
              Literature Q&amp;A ({selectedIds.length} paper(s) selected)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_PROMPTS.slice(0, 3).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => askQuestion(sp)}
                  disabled={asking || selectedIds.length === 0}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-[#EEF5FB] text-[#1261A0] hover:bg-[#DCEAF7] disabled:opacity-50"
                >
                  {sp}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 pr-1 mb-4">
            {messages.length === 0 ? (
              <div className="text-center py-16 text-sm text-[#627D98] space-y-2">
                <p>Ask questions across one or multiple uploaded biomedical papers.</p>
                <p className="text-xs">
                  Every response cites supporting document names and page references from FAISS
                  retrieval.
                </p>
              </div>
            ) : (
              messages.map((msg, idx) => (
                <div
                  key={idx}
                  className={`p-4 rounded-xl text-sm ${
                    msg.role === 'user'
                      ? 'bg-[#102A43] text-white ml-8'
                      : 'bg-[#F8FBFE] border border-[#D9E2EC] text-[#102A43] mr-4 space-y-3'
                  }`}
                >
                  <div className="whitespace-pre-wrap leading-relaxed">{msg.text}</div>
                  {msg.modelUsed && (
                    <div className="text-[11px] text-[#627D98]">Engine: {msg.modelUsed}</div>
                  )}
                  {msg.citations?.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[#D9E2EC]">
                      <div className="text-xs font-semibold text-[#1261A0]">
                        Supporting Citations &amp; Passages
                      </div>
                      {msg.citations.map((cit, ci) => (
                        <div key={ci} className="p-2.5 rounded-lg bg-white border border-[#E6EEF5] text-xs">
                          <div className="font-semibold text-[#102A43]">
                            {cit.document_title} — Page {cit.page_number} (score {cit.relevance_score})
                          </div>
                          <div className="text-[#486581] mt-0.5">{cit.excerpt}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion();
            }}
            className="flex gap-2 pt-2 border-t border-[#E6EEF5]"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about EGFR, methodology, CRISPR-Cas9 findings, or compare papers..."
              className="bionova-input flex-1"
            />
            <button
              type="submit"
              disabled={asking || !question.trim()}
              className="bionova-btn-primary text-sm px-4"
            >
              {asking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Ask
            </button>
          </form>
        </section>
      </div>
    </AppLayout>
  );
}
