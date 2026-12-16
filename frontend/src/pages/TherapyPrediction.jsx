import React, { useEffect, useState } from 'react';
import { HeartPulse, Loader2 } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import AppLayout from '../components/AppLayout';
import AnalysisHistoryPanel from '../components/AnalysisHistoryPanel';
import { DisclaimerBanner, StatusAlert } from '../components/StatusAlert';
import api, { extractErrorMessage } from '../services/api';

export default function TherapyPrediction() {
  const [diseaseType, setDiseaseType] = useState('');
  const [biomarkersInput, setBiomarkersInput] = useState('');
  const [mutationsInput, setMutationsInput] = useState('');
  const [profileNotes, setProfileNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  const fetchHistory = async () => {
    try {
      const res = await api.get('/therapy/history');
      setHistory(res.data.history || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const loadExample = () => {
    setDiseaseType('Non-Small Cell Lung Cancer');
    setBiomarkersInput('EGFR, PD-L1');
    setMutationsInput('EGFR L858R, EGFR T790M');
    setProfileNotes('Adenocarcinoma subtype, prior 1st-gen TKI progression');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const biomarkers = biomarkersInput.split(',').map((s) => s.trim()).filter(Boolean);
      const mutations = mutationsInput.split(',').map((s) => s.trim()).filter(Boolean);
      const res = await api.post('/therapy/predict', {
        diseaseType,
        biomarkers,
        mutations,
        biologicalProfile: { notes: profileNotes },
      });
      setResult(res.data.result);
      fetchHistory();
    } catch (err) {
      setError(extractErrorMessage(err, 'Therapy prediction failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppLayout
      title="AI Therapy Prediction"
      subtitle="Compare biomarker-grounded candidate therapies using curated FDA/CIViC/DepMap evidence and RandomForest modeling."
    >
      <StatusAlert type="error" message={error} />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-5 bionova-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#102A43] flex items-center gap-2">
              <HeartPulse className="w-4 h-4 text-[#159A9C]" />
              Biomarker &amp; Disease Profile
            </h2>
            <button
              type="button"
              onClick={loadExample}
              className="text-[11px] px-2.5 py-1 rounded-full bg-[#EEF5FB] text-[#1261A0] font-medium"
            >
              Load NSCLC Example
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Disease or Cancer Type
            </label>
            <input
              type="text"
              required
              value={diseaseType}
              onChange={(e) => setDiseaseType(e.target.value)}
              placeholder="e.g. Non-Small Cell Lung Cancer, Melanoma, Sickle Cell Disease"
              className="bionova-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Molecular Biomarkers (comma-separated)
            </label>
            <input
              type="text"
              value={biomarkersInput}
              onChange={(e) => setBiomarkersInput(e.target.value)}
              placeholder="e.g. EGFR, BRAF, BRCA1, BCL11A"
              className="bionova-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Genetic Mutations (comma-separated)
            </label>
            <input
              type="text"
              value={mutationsInput}
              onChange={(e) => setMutationsInput(e.target.value)}
              placeholder="e.g. EGFR L858R, BRAF V600E, HBB Glu6Val"
              className="bionova-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Biological Profile Context (Optional)
            </label>
            <textarea
              rows={2}
              value={profileNotes}
              onChange={(e) => setProfileNotes(e.target.value)}
              placeholder="Cell lineage, expression status, prior pathway exposure..."
              className="bionova-input text-xs"
            />
          </div>

          <button type="submit" disabled={loading} className="bionova-btn-primary w-full text-sm">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Evaluating Biomarker Evidence...' : 'Predict Candidate Therapies'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-5">
          {!result ? (
            <div className="bionova-card p-10 text-center text-sm text-[#627D98]">
              Enter a disease indication, biomarkers, and mutations to compare research-supported
              candidate therapies.
            </div>
          ) : (
            <div className="bionova-card p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6EEF5] pb-3">
                <div>
                  <h2 className="text-lg font-bold text-[#102A43]">{result.disease_type}</h2>
                  <p className="text-xs text-[#627D98]">{result.model_name}</p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#E6FFFA] text-[#0E7490]">
                  {result.confidence}
                </span>
              </div>

              {result.candidate_therapies?.length > 0 && (
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={result.candidate_therapies} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E6EEF5" />
                      <XAxis dataKey="therapy_name" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 1]} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="predicted_response_score" fill="#159A9C" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="space-y-3">
                {result.candidate_therapies?.map((t, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-[#D9E2EC] bg-[#F8FBFE] space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-[#102A43]">
                        #{idx + 1} {t.therapy_name}
                      </div>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#EEF5FB] text-[#1261A0]">
                        {t.sensitivity_label} · Score {t.predicted_response_score}
                      </span>
                    </div>
                    <div className="text-xs text-[#334E68]">{t.mechanism}</div>
                    <div className="text-[11px] text-[#627D98]">
                      Matched: {t.matched_biomarker} / {t.matched_mutation} · Source: {t.evidence_source}
                    </div>
                    <div className="text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1 rounded">
                      Limitation: {t.limitations}
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-xs text-[#334E68]">{result.explanation}</p>
              <DisclaimerBanner text={result.limitations} />
            </div>
          )}

          <AnalysisHistoryPanel
            title="Therapy Prediction History"
            items={history}
            renderSummary={(item) => (
              <div>
                <div className="font-semibold text-[#102A43]">{item.disease_type}</div>
                <div className="text-xs text-[#627D98]">
                  Candidates: {item.candidate_therapies?.length || 0} · {item.confidence}
                </div>
              </div>
            )}
          />
        </div>
      </div>
    </AppLayout>
  );
}
