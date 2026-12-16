import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Bot,
  Dna,
  FileText,
  FlaskConical,
  HeartPulse,
  Loader2,
  Microscope,
  ShieldAlert,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import AppLayout from '../components/AppLayout';
import { DisclaimerBanner, StatusAlert } from '../components/StatusAlert';
import api, { extractErrorMessage } from '../services/api';

const QUICK_MODULES = [
  { to: '/drug-discovery', label: 'AI Drug Discovery', icon: FlaskConical, color: 'text-[#1261A0] bg-[#EEF5FB]' },
  { to: '/mutation-analysis', label: 'Mutation Analysis', icon: Dna, color: 'text-[#159A9C] bg-[#E6FFFA]' },
  { to: '/therapy-prediction', label: 'Therapy Prediction', icon: HeartPulse, color: 'text-[#1261A0] bg-[#EEF5FB]' },
  { to: '/admet', label: 'ADMET Analysis', icon: Activity, color: 'text-[#159A9C] bg-[#E6FFFA]' },
  { to: '/crispr-safety', label: 'CRISPR Safety', icon: ShieldAlert, color: 'text-[#1261A0] bg-[#EEF5FB]' },
  { to: '/cell-gene-therapy', label: 'Cell & Gene Therapy', icon: Microscope, color: 'text-[#159A9C] bg-[#E6FFFA]' },
  { to: '/assistant', label: 'AI Research Assistant', icon: Bot, color: 'text-[#1261A0] bg-[#EEF5FB]' },
  { to: '/reports', label: 'Research Reports', icon: FileText, color: 'text-[#159A9C] bg-[#E6FFFA]' },
];

export default function Dashboard() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({
    totalAnalyses: 0,
    drugDiscoveryAnalyses: 0,
    mutationAnalyses: 0,
    generatedReports: 0,
  });
  const [analysesByType, setAnalysesByType] = useState([]);
  const [activityLast7Days, setActivityLast7Days] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [recentResults, setRecentResults] = useState([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [statsRes, actRes] = await Promise.all([
          api.get('/dashboard/statistics'),
          api.get('/dashboard/activity'),
        ]);
        if (cancelled) return;
        setStats(statsRes.data.statistics || {});
        setAnalysesByType(statsRes.data.analysesByType || []);
        setActivityLast7Days(statsRes.data.activityLast7Days || []);
        setRecentActivity(actRes.data.recentActivity || []);
        setRecentResults(actRes.data.recentResults || []);
      } catch (err) {
        if (!cancelled) {
          setError(extractErrorMessage(err, 'Unable to load dashboard statistics from PostgreSQL.'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const hasActivity = stats.totalAnalyses > 0 || recentActivity.length > 0;

  return (
    <AppLayout
      title="Research Dashboard"
      subtitle="Live PostgreSQL analytics across your drug discovery, genomics, and cell & gene therapy workflows."
    >
      <StatusAlert type="error" title="Dashboard Data Error" message={error} />

      {/* 4 Statistics Cards */}
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Analyses',
            value: stats.totalAnalyses,
            icon: Activity,
            accent: 'border-l-4 border-l-[#1261A0]',
          },
          {
            label: 'Drug Discovery Analyses',
            value: stats.drugDiscoveryAnalyses,
            icon: FlaskConical,
            accent: 'border-l-4 border-l-[#159A9C]',
          },
          {
            label: 'Mutation Analyses',
            value: stats.mutationAnalyses,
            icon: Dna,
            accent: 'border-l-4 border-l-[#2CB1BC]',
          },
          {
            label: 'Generated Reports',
            value: stats.generatedReports,
            icon: FileText,
            accent: 'border-l-4 border-l-[#102A43]',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className={`bionova-card p-5 ${card.accent}`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-[#627D98]">
                  {card.label}
                </span>
                <Icon className="w-4 h-4 text-[#159A9C]" />
              </div>
              <div className="mt-2 text-3xl font-bold text-[#102A43]">
                {loading ? <Loader2 className="w-6 h-6 animate-spin text-[#159A9C]" /> : card.value ?? 0}
              </div>
            </div>
          );
        })}
      </div>

      {/* Empty State Banner when no analyses */}
      {!loading && !error && !hasActivity && (
        <div className="bionova-card p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#EEF5FB] text-[#1261A0] flex items-center justify-center mx-auto">
            <Microscope className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-semibold text-[#102A43]">
            No analyses yet. Start your first research analysis.
          </h2>
          <p className="text-sm text-[#627D98] max-w-lg mx-auto">
            Launch any computational module below—such as AI Drug Discovery, Mutation Analysis, or
            Cell &amp; Gene Therapy Planning—to populate live database metrics and reports.
          </p>
          <div className="pt-2">
            <Link
              to="/drug-discovery"
              className="bionova-btn-primary text-sm no-underline hover:no-underline"
            >
              Start Drug Discovery Analysis
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bionova-card p-5">
          <h2 className="text-sm font-semibold text-[#102A43] mb-4">Analyses by Type</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analysesByType} margin={{ top: 8, right: 12, left: -12, bottom: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6EEF5" />
                <XAxis dataKey="module" tick={{ fontSize: 11, fill: '#486581' }} interval={0} angle={-15} textAnchor="end" />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#486581' }} />
                <Tooltip />
                <Bar dataKey="count" fill="#1261A0" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bionova-card p-5">
          <h2 className="text-sm font-semibold text-[#102A43] mb-4">Activity in the Last 7 Days</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activityLast7Days} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                <defs>
                  <linearGradient id="actGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#159A9C" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#159A9C" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E6EEF5" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#486581' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#486581' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#159A9C"
                  strokeWidth={2}
                  fill="url(#actGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Quick Access Modules */}
      <section className="bionova-card p-5">
        <h2 className="text-sm font-semibold text-[#102A43] mb-4">Quick Access to Research Modules</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {QUICK_MODULES.map((m) => {
            const Icon = m.icon;
            return (
              <Link
                key={m.to}
                to={m.to}
                className="flex items-center justify-between p-3.5 rounded-xl border border-[#D9E2EC] hover:border-[#159A9C] hover:bg-[#F5F9FD] transition-colors no-underline hover:no-underline"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${m.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-sm font-semibold text-[#102A43] truncate">{m.label}</span>
                </div>
                <ArrowRight className="w-4 h-4 text-[#627D98] shrink-0" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Recent Activities & Results */}
      <div className="grid lg:grid-cols-2 gap-6">
        <section className="bionova-card p-5">
          <h2 className="text-sm font-semibold text-[#102A43] mb-3">Recent Research Activities</h2>
          {recentActivity.length === 0 ? (
            <p className="text-sm text-[#627D98] py-6 text-center">
              No analyses yet. Start your first research analysis.
            </p>
          ) : (
            <div className="divide-y divide-[#E6EEF5]">
              {recentActivity.map((act) => (
                <div key={act.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-[#102A43]">{act.action}</div>
                    <div className="text-xs text-[#627D98]">{act.summary}</div>
                  </div>
                  <span className="text-[11px] text-[#627D98] shrink-0">
                    {new Date(act.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bionova-card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[#102A43]">Recent Analysis Results</h2>
            <Link to="/reports" className="text-xs font-semibold text-[#1261A0]">
              View all reports
            </Link>
          </div>
          {recentResults.length === 0 ? (
            <p className="text-sm text-[#627D98] py-6 text-center">
              No generated analysis reports yet.
            </p>
          ) : (
            <div className="divide-y divide-[#E6EEF5]">
              {recentResults.map((rep) => (
                <Link
                  key={rep.id}
                  to="/reports"
                  className="py-2.5 flex items-center justify-between gap-3 hover:bg-[#F5F9FD] px-2 rounded-lg no-underline hover:no-underline"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#102A43] truncate">{rep.title}</div>
                    <div className="text-xs text-[#627D98] truncate">
                      {rep.model_name} (v{rep.model_version})
                    </div>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[#EEF5FB] text-[#1261A0] shrink-0">
                    #{rep.id}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <DisclaimerBanner />
    </AppLayout>
  );
}
