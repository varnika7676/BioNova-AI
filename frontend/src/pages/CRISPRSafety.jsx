import React, { useEffect, useState } from 'react';
import { Loader2, ShieldAlert } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import AppLayout from '../components/AppLayout';
import AnalysisHistoryPanel from '../components/AnalysisHistoryPanel';
import { DisclaimerBanner, StatusAlert } from '../components/StatusAlert';
import api, { extractErrorMessage } from '../services/api';

export default function CRISPRSafety() {
  const [guideRna, setGuideRna] = useState('');
  const [targetSequence, setTargetSequence] = useState('');
  const [organism, setOrganism] = useState('Homo sapiens');
  const [genomeVersion, setGenomeVersion] = useState('GRCh38');
  const [pamSite, setPamSite] = useState('NGG');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  const fetchHistory = async () => {
    try {
      const res = await api.get('/crispr/history');
      setHistory(res.data.history || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const loadPreset = () => {
    setGuideRna('CTAACAGTTGCTTTTATCAC');
    setTargetSequence('TTTCTAACAGTTGCTTTTATCACAGGCTCCAGGAAGGGTTTGGCCTCTGATTAG');
    setOrganism('Homo sapiens');
    setGenomeVersion('GRCh38');
    setPamSite('NGG');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/crispr/analyze', {
        guideRna,
        targetSequence,
        organism,
        genomeVersion,
        pamSite,
      });
      setResult(res.data.result);
      fetchHistory();
    } catch (err) {
      setError(extractErrorMessage(err, 'CRISPR safety analysis failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppLayout
      title="CRISPR Safety Analysis"
      subtitle="Validate guide RNA sequences, GC/melting properties, and seed-weighted off-target similarity."
    >
      <StatusAlert type="error" message={error} />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-5 bionova-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#102A43] flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#159A9C]" />
              Guide RNA &amp; Genome Context
            </h2>
            <button
              type="button"
              onClick={loadPreset}
              className="text-[11px] px-2.5 py-1 rounded-full bg-[#EEF5FB] text-[#1261A0] font-medium"
            >
              Load BCL11A sgRNA
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Guide RNA Sequence (17–30 nt)
            </label>
            <input
              type="text"
              required
              value={guideRna}
              onChange={(e) => setGuideRna(e.target.value)}
              placeholder="e.g. GAGTCCGAGCAGAAGAAGAA"
              className="bionova-input font-mono-bio text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Target DNA Sequence (Optional)
            </label>
            <textarea
              rows={3}
              value={targetSequence}
              onChange={(e) => setTargetSequence(e.target.value)}
              placeholder="Paste target amplicon or locus DNA sequence..."
              className="bionova-input font-mono-bio text-xs"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-[#334E68] mb-1">Organism</label>
              <select
                value={organism}
                onChange={(e) => setOrganism(e.target.value)}
                className="bionova-input text-xs"
              >
                <option>Homo sapiens</option>
                <option>Mus musculus</option>
                <option>Rattus norvegicus</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334E68] mb-1">Genome</label>
              <select
                value={genomeVersion}
                onChange={(e) => setGenomeVersion(e.target.value)}
                className="bionova-input text-xs"
              >
                <option>GRCh38</option>
                <option>GRCh37</option>
                <option>GRCm39</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334E68] mb-1">PAM</label>
              <select
                value={pamSite}
                onChange={(e) => setPamSite(e.target.value)}
                className="bionova-input text-xs"
              >
                <option>NGG</option>
                <option>NAG</option>
                <option>NNGRRT</option>
              </select>
            </div>
          </div>

          <button type="submit" disabled={loading} className="bionova-btn-primary w-full text-sm">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Analyzing Guide RNA Specificity...' : 'Analyze CRISPR Safety'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-5">
          {!result ? (
            <div className="bionova-card p-10 text-center text-sm text-[#627D98]">
              Submit a guide RNA sequence to evaluate GC content, melting temperature, target
              alignment, and potential off-target risk indicators.
            </div>
          ) : (
            <div className="bionova-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EEF5] pb-3">
                <div>
                  <div className="font-mono-bio text-base font-bold text-[#102A43]">
                    {result.guide_rna}
                  </div>
                  <div className="text-xs text-[#627D98]">
                    {result.organism} ({result.genome_version}) · PAM: {result.pam_site}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[#627D98]">Specificity Score</div>
                  <div className="text-2xl font-bold text-[#1261A0]">
                    {result.specificity_score}/100 ({result.risk_level} Risk)
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-[#F5F9FD]">
                  <div className="text-[#627D98]">Length</div>
                  <div className="font-semibold">{result.length} nt</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F5F9FD]">
                  <div className="text-[#627D98]">GC Content</div>
                  <div className="font-semibold">{result.gc_content_pct}%</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F5F9FD]">
                  <div className="text-[#627D98]">Melting Temp</div>
                  <div className="font-semibold">{result.melting_temp_c} °C</div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#F5F9FD]">
                  <div className="text-[#627D98]">Intended Hits</div>
                  <div className="font-semibold">{result.intended_target_matches?.length || 0}</div>
                </div>
              </div>

              {result.off_target_sites?.length > 0 && (
                <>
                  <div className="h-44">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={result.off_target_sites.slice(0, 8)} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E6EEF5" />
                        <XAxis dataKey="locus" tick={{ fontSize: 10 }} />
                        <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 10 }} />
                        <Tooltip />
                        <Bar dataKey="similarity_pct" fill="#DE911D" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="overflow-x-auto border border-[#D9E2EC] rounded-lg">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F5F9FD] text-[#334E68]">
                        <tr>
                          <th className="p-2">Locus</th>
                          <th className="p-2">Sequence</th>
                          <th className="p-2">Mismatches</th>
                          <th className="p-2">Similarity</th>
                          <th className="p-2">PAM</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6EEF5] font-mono-bio">
                        {result.off_target_sites.slice(0, 10).map((ot, i) => (
                          <tr key={i}>
                            <td className="p-2 font-sans">{ot.locus}</td>
                            <td className="p-2">{ot.sequence}</td>
                            <td className="p-2">{ot.mismatches} (seed: {ot.seed_mismatches})</td>
                            <td className="p-2">{ot.similarity_pct}%</td>
                            <td className="p-2">{ot.pam_downstream}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              <p className="text-xs text-[#334E68]">{result.explanation}</p>
              <DisclaimerBanner text={result.limitations} />
            </div>
          )}

          <AnalysisHistoryPanel
            title="CRISPR Safety History"
            items={history}
            renderSummary={(item) => (
              <div>
                <div className="font-mono-bio font-semibold text-[#102A43]">{item.guide_rna}</div>
                <div className="text-xs text-[#627D98]">
                  {item.organism} ({item.genome_version}) · Score: {item.specificity_score}/100 · {item.risk_level} risk
                </div>
              </div>
            )}
          />
        </div>
      </div>
    </AppLayout>
  );
}
