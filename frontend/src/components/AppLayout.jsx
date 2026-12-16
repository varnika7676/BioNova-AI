import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bot,
  Dna,
  FileText,
  FlaskConical,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  Menu,
  Microscope,
  Settings,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import BioNovaLogo from './BioNovaLogo';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/drug-discovery', label: 'AI Drug Discovery', icon: FlaskConical },
  { to: '/mutation-analysis', label: 'Mutation Analysis', icon: Dna },
  { to: '/therapy-prediction', label: 'Therapy Prediction', icon: HeartPulse },
  { to: '/admet', label: 'ADMET Analysis', icon: Activity },
  { to: '/crispr-safety', label: 'CRISPR Safety', icon: ShieldAlert },
  { to: '/cell-gene-therapy', label: 'Cell & Gene Therapy', icon: Microscope },
  { to: '/assistant', label: 'AI Research Assistant', icon: Bot },
  { to: '/reports', label: 'Reports & Exports', icon: FileText },
  { to: '/settings', label: 'Datasets & Settings', icon: Settings },
];

export default function AppLayout({ title, subtitle, actions, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#102A43] text-white">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <NavLink to="/dashboard" className="no-underline hover:no-underline">
          <BioNovaLogo lightText />
        </NavLink>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden text-slate-300 hover:text-white p-1"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors no-underline hover:no-underline ${
                  isActive
                    ? 'bg-[#159A9C]/25 text-[#5EEAD4] border border-[#2CB1BC]/40'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white border border-transparent'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/10 bg-[#0B1F33]/60">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#1261A0] to-[#159A9C] flex items-center justify-center text-sm font-bold text-white shrink-0">
            {(user?.fullName || user?.email || 'R')[0].toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">
              {user?.fullName || 'Researcher'}
            </div>
            <div className="text-xs text-slate-400 truncate">
              {user?.institution || user?.email}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-200 bg-white/10 hover:bg-red-500/20 hover:text-red-200 transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F5F9FD] text-[#102A43]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#102A43]/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative w-64 max-w-[80vw] h-full z-10">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-[#D9E2EC] px-4 sm:px-6 lg:px-8 py-4">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-[#D9E2EC] text-[#102A43] hover:bg-slate-50"
                aria-label="Open navigation"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold text-[#102A43] truncate">
                    {title}
                  </h1>
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#E6FFFA] text-[#0E7490] border border-[#99F6E4]">
                    <Sparkles className="w-3 h-3" />
                    BioNova AI
                  </span>
                </div>
                {subtitle && (
                  <p className="text-xs sm:text-sm text-[#627D98] mt-0.5 truncate">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>
            {actions && <div className="flex items-center gap-2">{actions}</div>}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6">
          <div className="max-w-7xl mx-auto space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
