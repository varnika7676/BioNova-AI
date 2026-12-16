import React, { useEffect, useState } from 'react';
import { Dna, Loader2, Upload } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import AnalysisHistoryPanel from '../components/AnalysisHistoryPanel';
import { DisclaimerBanner, StatusAlert } from '../components/StatusAlert';
import api, { extractErrorMessage } from '../services/api';

export default function MutationAnalysis() {
  const [geneSymbol, setGeneSymbol] = useState('');
  const [mutationNotation, setMutationNotation] = useState('');
  const [referenceSequence, setReferenceSequence] = useState('');
  const [sampleSequence, setSampleSequence] = useState('');
  const [sequenceFile, setSequenceFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);

  const fetchHistory = async () => {
    try {
      const res = await api.get('/mutation/history');
      setHistory(res.data.history || []);
    } catch {
      // ignore if offline
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const loadPreset = () => {
    setGeneSymbol('EGFR');
    setMutationNotation('L858R');
    setReferenceSequence('GATCACAGATTTTGGGCTGGCCAAACTGCTGGGTGCGGAAGAGAAAGAATACCATGCAGAAGGAGGCAAA');
    setSampleSequence('GATCACAGATTTTGGGCGGGCCAAACTGCTGGGTGCGGAAGAGAAAGAATACCATGCAGAAGGAGGCAAA');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('geneSymbol', geneSymbol);
      formData.append('mutationNotation', mutationNotation);
      formData.append('referenceSequence', referenceSequence);
      formData.append('sampleSequence', sampleSequence);
      if (sequenceFile) formData.append('sequenceFile', sequenceFile);

      const res = await api.post('/mutation/analyze', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(res.data.result);
      fetchHistory();
    } catch (err) {
      setError(extractErrorMessage(err, 'Mutation analysis failed.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppLayout
      title="Genetic Mutation Analysis"
      subtitle="Validate DNA sequences with BioPython, call sequence variants, and retrieve NCBI ClinVar evidence."
    >
      <StatusAlert type="error" message={error} />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-5 bionova-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#102A43] flex items-center gap-2">
              <Dna className="w-4 h-4 text-[#159A9C]" />
              Sequence &amp; Variant Input
            </h2>
            <button
              type="button"
              onClick={loadPreset}
              className="text-[11px] px-2.5 py-1 rounded-full bg-[#EEF5FB] text-[#1261A0] font-medium"
            >
              Load EGFR Example
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#334E68] mb-1">Gene Symbol</label>
              <input
                type="text"
                value={geneSymbol}
                onChange={(e) => setGeneSymbol(e.target.value)}
                placeholder="e.g. EGFR, BRAF, TP53"
                className="bionova-input"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334E68] mb-1">Mutation Notation</label>
              <input
                type="text"
                value={mutationNotation}
                onChange={(e) => setMutationNotation(e.target.value)}
                placeholder="e.g. L858R, V600E"
                className="bionova-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Reference DNA Sequence (ACGTN / FASTA)
            </label>
            <textarea
              rows={3}
              value={referenceSequence}
              onChange={(e) => setReferenceSequence(e.target.value)}
              placeholder="Paste reference nucleotide sequence..."
              className="bionova-input font-mono-bio text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Sample / Mutant DNA Sequence
            </label>
            <textarea
              rows={3}
              value={sampleSequence}
              onChange={(e) => setSampleSequence(e.target.value)}
              placeholder="Paste sample nucleotide sequence..."
              className="bionova-input font-mono-bio text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334E68] mb-1">
              Or Upload FASTA / Sequence File (.fasta, .fa, .txt)
            </label>
            <label className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-[#BCCCDC] bg-[#F8FBFE] cursor-pointer text-xs text-[#486581]">
              <Upload className="w-4 h-4 text-[#159A9C]" />
              <span className="truncate">{sequenceFile ? sequenceFile.name : 'Choose FASTA file'}</span>
              <input
                type="file"
                accept=".fasta,.fa,.fna,.txt"
                onChange={(e) => setSequenceFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <button type="submit" disabled={loading} className="bionova-btn-primary w-full text-sm">
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Aligning & Querying ClinVar...' : 'Run Mutation Analysis'}
          </button>
        </form>

        <div className="lg:col-span-7 space-y-5">
          {!result ? (
            <div className="bionova-card p-10 text-center text-sm text-[#627D98]">
              Enter a reference &amp; sample DNA sequence (or gene + variant notation) to inspect
              identified alleles, alignment scores, and ClinVar evidence.
            </div>
          ) : (
            <div className="bionova-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6EEF5] pb-3">
                <div>
                  <h2 className="text-lg font-bold text-[#102A43]">
                    {result.gene_symbol || 'DNA Sequence'} {result.mutation_notation}
                  </h2>
                  <p className="text-xs text-[#627D98]">{result.model_name}</p>
                </div>
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#EEF5FB] text-[#1261A0]">
                  {result.classification}
                </span>
              </div>

              {result.alignment_summary && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="p-2.5 rounded-lg bg-[#F5F9FD]">
                    <div className="text-[#627D98]">Ref Length</div>
                    <div className="font-semibold">{result.alignment_summary.reference_length} bp</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F5F9FD]">
                    <div className="text-[#627D98]">Sample Length</div>
                    <div className="font-semibold">{result.alignment_summary.sample_length} bp</div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F5F9FD]">
                    <div className="text-[#627D98]">GC% (Ref / Sample)</div>
                    <div className="font-semibold">
                      {result.alignment_summary.gc_reference_pct}% / {result.alignment_summary.gc_sample_pct}%
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#F5F9FD]">
                    <div className="text-[#627D98]">Alignment Score</div>
                    <div className="font-semibold">{result.alignment_summary.score}</div>
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#627D98] mb-2">
                  Identified Variants ({result.variants?.length || 0})
                </h3>
                {result.variants?.length > 0 ? (
                  <div className="overflow-x-auto border border-[#D9E2EC] rounded-lg">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-[#F5F9FD] text-[#334E68]">
                        <tr>
                          <th className="p-2.5">Position</th>
                          <th className="p-2.5">Ref Allele</th>
                          <th className="p-2.5">Alt Allele</th>
                          <th className="p-2.5">Type</th>
                          <th className="p-2.5">Notation</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6EEF5] font-mono-bio">
                        {result.variants.map((v, idx) => (
                          <tr key={idx}>
                            <td className="p-2.5">{v.position}</td>
                            <td className="p-2.5">{v.reference_allele}</td>
                            <td className="p-2.5 font-semibold text-[#1261A0]">{v.alternative_allele}</td>
                            <td className="p-2.5 font-sans">{v.variant_type}</td>
                            <td className="p-2.5">{v.hgvs_like}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="text-xs text-[#627D98]">No sequence mismatches detected.</p>
                )}
              </div>

              <div className="text-xs space-y-2 bg-[#F8FBFE] p-4 rounded-xl border border-[#D9E2EC]">
                <p className="text-[#102A43]">{result.explanation}</p>
                {result.supporting_evidence?.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <strong className="text-[#102A43]">Supporting Evidence:</strong>
                    {result.supporting_evidence.map((ev, i) => (
                      <div key={i} className="text-[#486581]">
                        • {ev.title || ev.note || ev.clinical_significance}{' '}
                        {ev.url && (
                          <a href={ev.url} target="_blank" rel="noreferrer" className="text-[#1261A0] underline">
                            ClinVar Record
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <DisclaimerBanner text={result.limitations} />
            </div>
          )}

          <AnalysisHistoryPanel
            title="Mutation Analysis History"
            items={history}
            renderSummary={(item) => (
              <div>
                <div className="font-semibold text-[#102A43]">
                  {item.gene_symbol || 'Sequence'} {item.mutation_notation}
                </div>
                <div className="text-xs text-[#627D98]">
                  Classification: {item.classification} · Variants: {item.variants?.length || 0}
                </div>
              </div>
            )}
          />
        </div>
      </div>
    </AppLayout>
  );
}
