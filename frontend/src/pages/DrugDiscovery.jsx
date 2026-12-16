import React, { useEffect, useState } from 'react';
import { FlaskConical, Loader2, Upload } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import AnalysisHistoryPanel from '../components/AnalysisHistoryPanel';
import { DisclaimerBanner, StatusAlert } from '../components/StatusAlert';
import api, { extractErrorMessage } from '../services/api';

const PRESETS = [
  {
    label: 'Osimertinib (EGFR T790M)',
    compoundName: 'Osimertinib',
    smiles: 'CN(C)CCN(C)C1=CC(=C(C=C1NC(=O)C=C)NC2=NC=CC(=N2)C3=CN(C4=CC=CC=C43)C)OC',
    proteinTarget: 'EGFR T790M',
  },
  {
    label: 'Imatinib (BCR-ABL1)',
    compoundName: 'Imatinib',
    smiles: 'CC1=C(C=C(C=C1)NC(=O)C2=CC=C(C=C2)CN3CCN(CC3)C)NC4=NC=CC(=N4)C5=CN=CC=C5',
    proteinTarget: 'BCR-ABL1',
  },
  {
    label: 'Aspirin (COX-1/2)',
    compoundName: 'Aspirin',
    smiles: 'CC(=O)OC1=CC=CC=C1C(=O)O',
    proteinTarget: 'PTGS1 / COX-1',
  },
];

export default function DrugDiscovery() {
  const [compoundName, setCompoundName] = useState('');
  const [smiles, setSmiles] = useState('');
  const [proteinTarget, setProteinTarget] = useState('');
  const [structureFile, setStructureFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  const fetchHistory = async () => {
    try {
      const res = await api.get('/drug-discovery/history');
      setHistory(res.data.history || []);
    } catch {
      // handled gracefully when DB is offline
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
      formData.append('proteinTarget', proteinTarget);
      if (structureFile) {
        formData.append('structureFile', structureFile);
      }
      const res = await api.post('/drug-discovery/analyze', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(res.data.result);
      fetchHistory();
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to analyze compound.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppLayout
      title="AI Drug Discovery"
      subtitle="Search compounds, compute RDKit molecular descriptors, and rank physicochemical candidates with XGBoost."
    >
      <StatusAlert type="error" message={error} />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-5 bionova-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#102A43] flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-[#159A9C]" />
              Compound &amp; Target Input
            </h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setCompoundName(p.compoundName);
                  setSmiles(p.smiles);
                  setProteinTarget(p.proteinTarget);
                }}
                className="text-[11px] px-2.5 py-1 rounded-full bg-[#EEF5FB] text-[#1261A0] hover:bg-[#DCEAF7] font-medium"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Compound Name (PubChem/ChEMBL lookup if SMILES omitted)
            </label>
            <input
              type="text"
              value={compoundName}
              onChange={(e) => setCompoundName(e.target.value)}
              placeholder="e.g. Osimertinib"
              className="bionova-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              SMILES Molecular Representation
            </label>
            <textarea
              rows={3}
              value={smiles}
              onChange={(e) => setSmiles(e.target.value)}
              placeholder="e.g. CC(=O)OC1=CC=CC=C1C(=O)O"
              className="bionova-input font-mono-bio text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Protein Target Context
            </label>
            <input
              type="text"
              value={proteinTarget}
              onChange={(e) => setProteinTarget(e.target.value)}
              placeholder="e.g. EGFR, BCR-ABL1, BRAF V600E"
              className="bionova-input"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Or Upload Molecular Structure (.smi, .mol, .sdf)
            </label>
            <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-[#BCCCDC] bg-[#F8FBFE] cursor-pointer text-xs text-[#486581] hover:border-[#159A9C]">
              <Upload className="w-4 h-4 text-[#159A9C]" />
              <span className="truncate">
                {structureFile ? structureFile.name : 'Choose .smi, .mol, or .sdf file'}
              </span>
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
            {loading ? 'Computing Descriptors & ML Predictions...' : 'Analyze Drug Candidate'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-5">
          {!result ? (
            <div className="bionova-card p-10 text-center text-sm text-[#627D98]">
              Submit a compound name, SMILES string, or structure file to inspect RDKit 2D
              structure, chemical descriptors, predicted solubility/BBB/toxicity properties, and
              candidate ranking.
            </div>
          ) : (
            <div className="bionova-card p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6EEF5] pb-4">
                <div>
                  <div className="text-xs font-semibold text-[#159A9C] uppercase tracking-wide">
                    {result.predicted_properties?.ranking_tier}
                  </div>
                  <h2 className="text-xl font-bold text-[#102A43]">{result.compound_name}</h2>
                  <p className="text-xs font-mono-bio text-[#627D98] break-all mt-1">
                    {result.smiles}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#627D98]">Research Priority Score</div>
                  <div className="text-3xl font-bold text-[#1261A0]">
                    {result.candidate_score}
                    <span className="text-sm font-normal text-[#627D98]">/100</span>
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4 items-center">
                {result.structure_svg && (
                  <div
                    className="border border-[#D9E2EC] rounded-xl bg-white p-2 flex justify-center overflow-hidden"
                    dangerouslySetInnerHTML={{ __html: result.structure_svg }}
                  />
                )}
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  {[
                    ['Molecular Weight', `${result.descriptors?.molecular_weight} Da`],
                    ['Formula', result.descriptors?.molecular_formula],
                    ['LogP', result.descriptors?.logp],
                    ['TPSA', `${result.descriptors?.tpsa} Å²`],
                    ['QED Drug-likeness', result.descriptors?.qed],
                    ['Lipinski Violations', result.descriptors?.lipinski_violations],
                    ['Predicted LogS', `${result.predicted_properties?.predicted_logs_mol_l} mol/L`],
                    ['Toxicity Alert Prob', `${Math.round((result.predicted_properties?.toxicity_alert_prob || 0) * 100)}%`],
                  ].map(([k, v]) => (
                    <div key={k} className="p-2.5 rounded-lg bg-[#F5F9FD] border border-[#E6EEF5]">
                      <div className="text-[#627D98]">{k}</div>
                      <div className="font-semibold text-[#102A43] mt-0.5">{v}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="text-xs space-y-2 bg-[#F8FBFE] p-4 rounded-xl border border-[#D9E2EC]">
                <div>
                  <strong className="text-[#102A43]">Model &amp; Confidence:</strong>{' '}
                  {result.model_name} (v{result.model_version}) — {result.confidence}
                </div>
                <div>
                  <strong className="text-[#102A43]">Data Source:</strong> {result.data_source}
                </div>
                <p className="text-[#334E68]">{result.explanation}</p>
                {result.supporting_evidence?.length > 0 && (
                  <ul className="list-disc pl-4 text-[#486581] space-y-0.5">
                    {result.supporting_evidence.map((ev, i) => (
                      <li key={i}>{ev}</li>
                    ))}
                  </ul>
                )}
              </div>

              <DisclaimerBanner text={result.limitations} />
            </div>
          )}

          <AnalysisHistoryPanel
            title="Drug Discovery History"
            items={history}
            renderSummary={(item) => (
              <div>
                <div className="font-semibold text-[#102A43]">{item.compound_name}</div>
                <div className="text-xs text-[#627D98] truncate">
                  Target: {item.protein_target || 'General'} · Score: {item.candidate_score}/100 · MW: {item.molecular_weight} Da
                </div>
              </div>
            )}
          />
        </div>
      </div>
    </AppLayout>
  );
}
