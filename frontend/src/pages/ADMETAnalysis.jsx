import React, { useEffect, useState } from 'react';
import { Activity, Loader2, Upload } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import AppLayout from '../components/AppLayout';
import AnalysisHistoryPanel from '../components/AnalysisHistoryPanel';
import { DisclaimerBanner, StatusAlert } from '../components/StatusAlert';
import api, { extractErrorMessage } from '../services/api';

export default function ADMETAnalysis() {
  const [compoundName, setCompoundName] = useState('');
  const [smiles, setSmiles] = useState('');
  const [structureFile, setStructureFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  const fetchHistory = async () => {
    try {
      const res = await api.get('/admet/history');
      setHistory(res.data.history || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('compoundName', compoundName);
      formData.append('smiles', smiles);
      if (structureFile) formData.append('structureFile', structureFile);
      const res = await api.post('/admet/analyze', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(res.data.result);
      fetchHistory();
    } catch (err) {
      setError(extractErrorMessage(err, 'ADMET evaluation failed.'));
    } finally {
      setLoading(false);
    }
  };

  const chartData = result
    ? [
        { category: 'Absorption', score: Math.round((result.absorption?.oral_absorption_probability || 0) * 100) },
        { category: 'Distribution (BBB)', score: Math.round((result.distribution?.bbb_penetration_probability || 0) * 100) },
        { category: 'Metabolism (CYP3A4)', score: Math.round((result.metabolism?.cyp3a4_interaction_probability || 0) * 100) },
        { category: 'Excretion Balance', score: Math.round((result.excretion?.clearance_balance_score || 0) * 100) },
        { category: 'Toxicity Alert', score: Math.round((result.toxicity?.toxicity_alert_probability || 0) * 100) },
      ]
    : [];

  const riskBadge = (risk) => {
    if (risk === 'High') return 'bg-red-100 text-red-800';
    if (risk === 'Moderate') return 'bg-amber-100 text-amber-800';
    return 'bg-emerald-100 text-emerald-800';
  };

  return (
    <AppLayout
      title="ADMET Analysis"
      subtitle="Evaluate Absorption, Distribution, Metabolism, Excretion, and Toxicity with RDKit & Scikit-learn/XGBoost models."
    >
      <StatusAlert type="error" message={error} />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-4 bionova-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#102A43] flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#159A9C]" />
              ADMET Input
            </h2>
            <button
              type="button"
              onClick={() => {
                setCompoundName('Gefitinib');
                setSmiles('COC1=C(C=C2C(=C1)N=CN=C2NC3=CC(=C(C=C3)F)Cl)OCCCN4CCOCC4');
              }}
              className="text-[11px] px-2.5 py-1 rounded-full bg-[#EEF5FB] text-[#1261A0] font-medium"
            >
              Load Gefitinib
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">Drug Candidate Name</label>
            <input
              type="text"
              value={compoundName}
              onChange={(e) => setCompoundName(e.target.value)}
              placeholder="e.g. Gefitinib"
              className="bionova-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">SMILES String</label>
            <textarea
              rows={3}
              value={smiles}
              onChange={(e) => setSmiles(e.target.value)}
              placeholder="Enter canonical SMILES..."
              className="bionova-input font-mono-bio text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">Structure File (Optional)</label>
            <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-[#BCCCDC] bg-[#F8FBFE] cursor-pointer text-xs text-[#486581]">
              <Upload className="w-4 h-4 text-[#159A9C]" />
              <span className="truncate">{structureFile ? structureFile.name : 'Choose .smi/.mol/.sdf'}</span>
              <input
                type="file"
                accept=".smi,.mol,.sdf,.txt"
                onChange={(e) => setStructureFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <button type="submit" disabled={loading} className="bionova-btn-primary w-full text-sm">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Running ADMET Ensemble...' : 'Evaluate ADMET Profile'}
          </button>
        </form>

        <div className="lg:col-span-8 space-y-5">
          {!result ? (
            <div className="bionova-card p-10 text-center text-sm text-[#627D98]">
              Submit a compound name or SMILES structure to generate five-category ADMET
              predictions and risk indicators.
            </div>
          ) : (
            <div className="bionova-card p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EEF5] pb-3">
                <div>
                  <h2 className="text-lg font-bold text-[#102A43]">{result.compound_name}</h2>
                  <p className="text-xs text-[#627D98]">{result.confidence}</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${riskBadge(result.overall_risk)}`}>
                  Overall Risk: {result.overall_risk}
                </span>
              </div>

              <div className="grid md:grid-cols-2 gap-4 items-center">
                {result.structure_svg && (
                  <div
                    className="border border-[#D9E2EC] rounded-xl bg-white p-2 flex justify-center"
                    dangerouslySetInnerHTML={{ __html: result.structure_svg }}
                  />
                )}
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6EEF5" />
                      <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="category" width={120} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="score" fill="#1261A0" radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  ['Absorption', result.absorption],
                  ['Distribution', result.distribution],
                  ['Metabolism', result.metabolism],
                  ['Excretion', result.excretion],
                  ['Toxicity', result.toxicity],
                ].map(([title, sec]) => (
                  <div key={title} className="p-3.5 rounded-xl border border-[#D9E2EC] bg-[#F8FBFE] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm text-[#102A43]">{title}</span>
                      <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${riskBadge(sec?.risk)}`}>
                        {sec?.risk}
                      </span>
                    </div>
                    <p className="text-xs text-[#486581]">{sec?.summary}</p>
                  </div>
                ))}
              </div>

              <p className="text-xs text-[#334E68]">{result.explanation}</p>
              <DisclaimerBanner text={result.limitations} />
            </div>
          )}

          <AnalysisHistoryPanel
            title="ADMET History"
            items={history}
            renderSummary={(item) => (
              <div>
                <div className="font-semibold text-[#102A43]">{item.compound_name}</div>
                <div className="text-xs text-[#627D98]">Overall Risk: {item.overall_risk}</div>
              </div>
            )}
          />
        </div>
      </div>
    </AppLayout>
  );
}
