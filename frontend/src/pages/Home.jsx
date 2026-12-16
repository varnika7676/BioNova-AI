import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bot,
  Dna,
  FileText,
  FlaskConical,
  HeartPulse,
  Microscope,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import BioNovaLogo from '../components/BioNovaLogo';
import { useAuth } from '../context/AuthContext';

const MODULES = [
  {
    icon: FlaskConical,
    title: 'AI Drug Discovery',
    desc: 'RDKit molecular descriptor calculation, PubChem/ChEMBL verification, and XGBoost property ranking.',
  },
  {
    icon: Dna,
    title: 'Mutation Analysis',
    desc: 'BioPython sequence validation, global pairwise alignment, and NCBI ClinVar evidence lookup.',
  },
  {
    icon: HeartPulse,
    title: 'AI Therapy Prediction',
    desc: 'Biomarker & mutation sensitivity comparison grounded in curated DepMap/CIViC/FDA benchmarks.',
  },
  {
    icon: Activity,
    title: 'ADMET Profiling',
    desc: 'Absorption, Distribution, Metabolism, Excretion, and Toxicity ML risk assessment with visual charts.',
  },
  {
    icon: ShieldAlert,
    title: 'CRISPR Safety',
    desc: 'Guide RNA GC/Tm validation, PAM checks, and seed-weighted off-target similarity scoring.',
  },
  {
    icon: Microscope,
    title: 'Cell & Gene Therapy',
    desc: 'CAR-T, stem cell, AAV gene replacement, lentiviral, and CRISPR editing comparative research planning.',
  },
  {
    icon: Bot,
    title: 'AI Research Assistant',
    desc: 'Upload PDF research papers, index with FAISS vector search, and query via Gemini-grounded RAG.',
  },
  {
    icon: FileText,
    title: 'Research Reports',
    desc: 'Centralized PostgreSQL audit trail with model provenance, limitations, and downloadable PDF exports.',
  },
];

export default function Home() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-[#F5F9FD] text-[#102A43] flex flex-col">
      {/* Top Navbar */}
      <header className="bg-white/95 backdrop-blur border-b border-[#D9E2EC] sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/" className="no-underline hover:no-underline">
            <BioNovaLogo />
          </Link>
          <div className="flex items-center gap-3">
            {user ? (
              <Link
                to="/dashboard"
                className="bionova-btn-primary text-sm no-underline hover:no-underline"
              >
                Open Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-4 py-2 text-sm font-semibold text-[#102A43] hover:text-[#1261A0] no-underline"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="bionova-btn-primary text-sm no-underline hover:no-underline"
                >
                  Get Started
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-[#102A43] text-white">
        <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_top_right,#2CB1BC,transparent_50%),radial-gradient(circle_at_bottom_left,#1261A0,transparent_55%)]" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-24 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-[#5EEAD4]">
              <ShieldCheck className="w-4 h-4" />
              AI for Drug Discovery and Cell &amp; Gene Therapies
            </div>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
              Accelerate Biomedical Discovery with Transparent AI &amp; ML
            </h1>
            <p className="text-slate-300 text-base sm:text-lg max-w-2xl">
              Explore small-molecule candidates, analyze genetic variants, evaluate ADMET profiles,
              assess CRISPR guide RNA specificity, plan cell &amp; gene therapies, and interrogate
              scientific papers with citation-grounded RAG.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="bionova-btn-primary text-sm sm:text-base px-6 py-3 no-underline hover:no-underline"
              >
                {user ? 'Go to Research Dashboard' : 'Create Researcher Account'}
                <ArrowRight className="w-4 h-4" />
              </Link>
              {!user && (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-lg border border-white/25 text-white font-semibold text-sm sm:text-base hover:bg-white/10 no-underline"
                >
                  Researcher Sign In
                </Link>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-[#1D3B58]/80 border border-white/15 p-6 space-y-4 shadow-2xl">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#5EEAD4]">
                Integrated Computational Stack
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                {[
                  ['RDKit & XGBoost', 'Cheminformatics & ADMET'],
                  ['BioPython & ClinVar', 'DNA & CRISPR Analysis'],
                  ['FAISS + Gemini RAG', 'PDF Literature Grounding'],
                  ['PostgreSQL + PDFKit', 'Audit Trail & Reports'],
                ].map(([title, sub]) => (
                  <div
                    key={title}
                    className="p-3 rounded-xl bg-[#102A43]/80 border border-white/10"
                  >
                    <div className="font-semibold text-white">{title}</div>
                    <div className="text-slate-300 mt-0.5">{sub}</div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-300 border-t border-white/10 pt-3">
                Scientific integrity first: every prediction displays model metadata, validation
                metrics, evidence provenance, and explicit computational limitations.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Modules Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 flex-1">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#102A43]">
            Eight Unified Biomedical Research Modules
          </h2>
          <p className="text-[#627D98] mt-2 text-sm sm:text-base">
            Designed for pharmaceutical researchers, computational biologists, and cell &amp; gene
            therapy teams.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {MODULES.map((m) => {
            const Icon = m.icon;
            return (
              <div
                key={m.title}
                className="bionova-card p-5 hover:shadow-md transition-shadow flex flex-col"
              >
                <div className="w-10 h-10 rounded-xl bg-[#EEF5FB] text-[#1261A0] flex items-center justify-center mb-3">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-semibold text-[#102A43] text-base mb-1.5">{m.title}</h3>
                <p className="text-xs text-[#627D98] leading-relaxed">{m.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-[#D9E2EC] bg-white py-6 px-4 text-center text-xs text-[#627D98]">
        BioNova AI — AI for Drug Discovery and Cell &amp; Gene Therapies. Research support platform
        only; outputs do not constitute clinical or medical advice.
      </footer>
    </div>
  );
}
