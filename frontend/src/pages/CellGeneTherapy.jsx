import React, { useEffect, useState } from 'react';
import { Loader2, Microscope } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import AnalysisHistoryPanel from '../components/AnalysisHistoryPanel';
import { DisclaimerBanner, StatusAlert } from '../components/StatusAlert';
import api, { extractErrorMessage } from '../services/api';

export default function CellGeneTherapy() {
  const [therapyCategory, setTherapyCategory] = useState('combined');
  const [diseaseIndication, setDiseaseIndication] = useState('');
  const [modality, setModality] = useState('All modalities');
  const [targetGene, setTargetGene] = useState('');
  const [biomarkerStatus, setBiomarkerStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  const fetchHistory = async () => {
    try {
      const res = await api.get('/cell-gene-therapy/history');
      setHistory(res.data.history || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const loadPreset = (preset) => {
    if (preset === 'cart') {
      setTherapyCategory('cell_therapy');
      setDiseaseIndication('Acute Lymphoblastic Leukemia');
      setModality('CAR-T Cell Therapy');
      setTargetGene('CD19');
      setBiomarkerStatus('Relapsed/refractory CD19+ B-cell lineage');
    } else {
      setTherapyCategory('gene_therapy');
      setDiseaseIndication('Sickle Cell Disease');
      setModality('CRISPR / Base & Prime Gene Editing');
      setTargetGene('BCL11A / HBB Glu6Val');
      setBiomarkerStatus('Autologous CD34+ HSCs eligible');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/cell-gene-therapy/analyze', {
        therapyCategory,
        diseaseIndication,
        modality,
        biologicalProfile: { profileNotes: biomarkerStatus },
        geneticInfo: { targetGeneOrMarker: targetGene },
      });
      setResult(res.data.result);
      fetchHistory();
    } catch (err) {
      setError(extractErrorMessage(err, 'Cell & Gene Therapy analysis failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppLayout
      title="Cell & Gene Therapy Planning"
      subtitle="Compare CAR-T, stem cell, AAV gene replacement, lentiviral, and CRISPR editing research modalities."
    >
      <StatusAlert type="error" message={error} />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-5 bionova-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#102A43] flex items-center gap-2">
              <Microscope className="w-4 h-4 text-[#159A9C]" />
              Research Profile &amp; Modality
            </h2>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => loadPreset('cart')}
                className="text-[11px] px-2.5 py-1 rounded-full bg-[#EEF5FB] text-[#1261A0] font-medium"
              >
                CAR-T Example
              </button>
              <button
                type="button"
                onClick={() => loadPreset('crispr')}
                className="text-[11px] px-2.5 py-1 rounded-full bg-[#E6FFFA] text-[#0E7490] font-medium"
              >
                SCD Gene Edit
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Research Domain
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                ['combined', 'All CGT'],
                ['cell_therapy', 'Cell Therapy'],
                ['gene_therapy', 'Gene Therapy'],
              ].map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTherapyCategory(val)}
                  className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors ${
                    therapyCategory === val
                      ? 'bg-[#102A43] text-white border-[#102A43]'
                      : 'bg-white text-[#486581] border-[#D9E2EC]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Disease / Genetic Indication
            </label>
            <input
              type="text"
              required
              value={diseaseIndication}
              onChange={(e) => setDiseaseIndication(e.target.value)}
              placeholder="e.g. Sickle Cell Disease, Spinal Muscular Atrophy, B-ALL"
              className="bionova-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Preferred Modality Filter
            </label>
            <select
              value={modality}
              onChange={(e) => setModality(e.target.value)}
              className="bionova-input text-sm"
            >
              <option>All modalities</option>
              <option>CAR-T Cell Therapy</option>
              <option>Stem Cell Therapy (HSC / iPSC)</option>
              <option>AAV Gene Replacement</option>
              <option>CRISPR / Base &amp; Prime Gene Editing</option>
              <option>Lentiviral Ex Vivo Gene Addition</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Relevant Gene, Antigen, or Mutation
            </label>
            <input
              type="text"
              value={targetGene}
              onChange={(e) => setTargetGene(e.target.value)}
              placeholder="e.g. CD19, BCMA, SMN1, RPE65, BCL11A"
              className="bionova-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Biological Profile Notes
            </label>
            <textarea
              rows={2}
              value={biomarkerStatus}
              onChange={(e) => setBiomarkerStatus(e.target.value)}
              placeholder="Target tissue, vector serostatus considerations, ex vivo vs in vivo goals..."
              className="bionova-input text-xs"
            />
          </div>

          <button type="submit" disabled={loading} className="bionova-btn-primary w-full text-sm">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Comparing Therapy Modalities...' : 'Compare Cell & Gene Approaches'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-5">
          {!result ? (
            <div className="bionova-card p-10 text-center text-sm text-[#627D98]">
              Select a cell therapy, gene therapy, or combined research focus to compare mechanisms,
              delivery platforms, documented benchmarks, and limitations.
            </div>
          ) : (
            <div className="bionova-card p-6 space-y-4">
              <div className="border-b border-[#E6EEF5] pb-3">
                <h2 className="text-lg font-bold text-[#102A43]">{result.disease_indication}</h2>
                <p className="text-xs text-[#627D98]">{result.explanation}</p>
              </div>

              <div className="space-y-3">
                {result.candidate_approaches?.map((c, idx) => (
                  <div key={idx} className="p-4 rounded-xl border border-[#D9E2EC] bg-[#F8FBFE] space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold uppercase text-[#159A9C]">
                          {c.modality}
                        </span>
                        <h3 className="font-semibold text-sm text-[#102A43]">{c.approach_name}</h3>
                      </div>
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EEF5FB] text-[#1261A0]">
                        {c.alignment_level}
                      </span>
                    </div>
                    <p className="text-xs text-[#334E68]">
                      <strong>Mechanism:</strong> {c.mechanism}
                    </p>
                    <p className="text-xs text-[#334E68]">
                      <strong>Delivery / Platform:</strong> {c.delivery_or_platform}
                    </p>
                    <p className="text-xs text-[#486581]">
                      <strong>Documented Research Examples:</strong> {c.documented_examples} ({c.supporting_evidence})
                    </p>
                    <p className="text-[11px] text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded">
                      <strong>Limitations &amp; Risks:</strong> {c.risks_and_limitations}
                    </p>
                  </div>
                ))}
              </div>

              <DisclaimerBanner text={result.limitations} />
            </div>
          )}

          <AnalysisHistoryPanel
            title="Cell & Gene Therapy History"
            items={history}
            renderSummary={(item) => (
              <div>
                <div className="font-semibold text-[#102A43]">{item.disease_indication}</div>
                <div className="text-xs text-[#627D98]">
                  {item.therapy_category} · Approaches: {item.candidate_approaches?.length || 0}
                </div>
              </div>
            )}
          />
        </div>
      </div>
    </AppLayout>
  );
}
