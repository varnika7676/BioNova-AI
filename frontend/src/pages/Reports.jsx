import React, { useEffect, useState } from 'react';
import { Download, Eye, FileText, Loader2, Search, Trash2, X } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { StatusAlert } from '../components/StatusAlert';
import api, { extractErrorMessage } from '../services/api';

const MODULE_OPTIONS = [
  ['all', 'All Modules'],
  ['drug_discovery', 'Drug Discovery'],
  ['mutation_analysis', 'Mutation Analysis'],
  ['therapy_prediction', 'Therapy Prediction'],
  ['admet_analysis', 'ADMET Analysis'],
  ['crispr_safety', 'CRISPR Safety'],
  ['cell_gene_therapy', 'Cell & Gene Therapy'],
];

export default function Reports() {
  const [reports, setReports] = useState([]);
  const [moduleFilter, setModuleFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');

  const loadReports = async (activeModule = moduleFilter, activeSearch = search) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/reports', {
        params: { module: activeModule, search: activeSearch },
      });
      setReports(res.data.reports || []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to fetch reports.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports(moduleFilter, search);
  }, [moduleFilter]);

  const handleDownloadPdf = async (reportId) => {
    try {
      const res = await api.get(`/reports/${reportId}/pdf`, { responseType: 'blob' });
      const blobUrl = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `bionova-report-${reportId}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to download PDF report.'));
    }
  };

  const handleDelete = async (reportId) => {
    try {
      await api.delete(`/reports/${reportId}`);
      if (selected?.id === reportId) setSelected(null);
      loadReports();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete report.'));
    }
  };

  return (
    <AppLayout
      title="Research Reports"
      subtitle="Search, inspect, and export saved computational analysis reports as formatted PDFs."
    >
      <StatusAlert type="error" message={error} />

      <div className="bionova-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#627D98] absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadReports()}
            placeholder="Search reports by title or model..."
            className="bionova-input pl-9 py-1.5 text-sm"
          />
        </div>
        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          className="bionova-input w-48 py-1.5 text-sm"
        >
          {MODULE_OPTIONS.map(([val, label]) => (
            <option key={val} value={val}>
              {label}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => loadReports(moduleFilter, search)} className="bionova-btn-primary text-xs py-2">
          Apply Filter
        </button>
      </div>

      {loading ? (
        <div className="bionova-card p-12 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#159A9C]" />
        </div>
      ) : reports.length === 0 ? (
        <div className="bionova-card p-12 text-center text-sm text-[#627D98]">
          No reports match your current filter. Run an analysis in any module to generate a report.
        </div>
      ) : (
        <div className="bionova-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F5F9FD] text-xs uppercase text-[#486581] border-b border-[#D9E2EC]">
                <tr>
                  <th className="p-3.5">Report</th>
                  <th className="p-3.5">Module</th>
                  <th className="p-3.5">Model &amp; Version</th>
                  <th className="p-3.5">Confidence</th>
                  <th className="p-3.5">Created</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6EEF5]">
                {reports.map((rep) => (
                  <tr key={rep.id} className="hover:bg-[#F8FBFE]">
                    <td className="p-3.5 font-semibold text-[#102A43]">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#159A9C] shrink-0" />
                        <span>#{rep.id} · {rep.title}</span>
                      </div>
                    </td>
                    <td className="p-3.5 text-xs text-[#486581]">{rep.analysis_type}</td>
                    <td className="p-3.5 text-xs text-[#486581]">
                      {rep.model_name} (v{rep.model_version})
                    </td>
                    <td className="p-3.5 text-xs text-[#1261A0]">{rep.confidence || 'N/A'}</td>
                    <td className="p-3.5 text-xs text-[#627D98]">
                      {new Date(rep.created_at).toLocaleString()}
                    </td>
                    <td className="p-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSelected(rep)}
                          className="p-1.5 rounded-lg border border-[#D9E2EC] text-[#102A43] hover:bg-slate-100"
                          title="View details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadPdf(rep.id)}
                          className="p-1.5 rounded-lg border border-[#D9E2EC] text-[#1261A0] hover:bg-[#EEF5FB]"
                          title="Download PDF"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(rep.id)}
                          className="p-1.5 rounded-lg border border-[#D9E2EC] text-red-600 hover:bg-red-50"
                          title="Delete report"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 bg-[#102A43]/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-[#E6EEF5] pb-3">
              <div>
                <div className="text-xs font-semibold text-[#159A9C] uppercase">
                  Report #{selected.id} · {selected.analysis_type}
                </div>
                <h2 className="text-lg font-bold text-[#102A43]">{selected.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="p-1 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs space-y-1 text-[#486581]">
              <div><strong>Model:</strong> {selected.model_name} (v{selected.model_version})</div>
              <div><strong>Confidence:</strong> {selected.confidence}</div>
              <div><strong>Created:</strong> {new Date(selected.created_at).toLocaleString()}</div>
            </div>

            <div>
              <div className="text-xs font-semibold text-[#102A43] mb-1">Input Summary</div>
              <pre className="p-3 rounded-xl bg-[#F5F9FD] text-xs font-mono-bio overflow-x-auto">
                {JSON.stringify(selected.input_summary, null, 2)}
              </pre>
            </div>

            <div>
              <div className="text-xs font-semibold text-[#102A43] mb-1">Generated Results</div>
              <pre className="p-3 rounded-xl bg-[#F5F9FD] text-xs font-mono-bio overflow-x-auto max-h-60">
                {JSON.stringify(selected.results, null, 2)}
              </pre>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <strong>Limitations:</strong> {selected.limitations}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleDownloadPdf(selected.id)}
                className="bionova-btn-primary text-xs"
              >
                <Download className="w-4 h-4" />
                Download PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}
