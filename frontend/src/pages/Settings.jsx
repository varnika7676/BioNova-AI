import React, { useEffect, useState } from 'react';
import { Database, Loader2, RefreshCw, Save, UserCheck } from 'lucide-react';
import AppLayout from '../components/AppLayout';
import { StatusAlert } from '../components/StatusAlert';
import { useAuth } from '../context/AuthContext';
import api, { extractErrorMessage } from '../services/api';

export default function Settings() {
  const { user, updateUser } = useAuth();
  const [profile, setProfile] = useState({
    fullName: user?.fullName || '',
    institution: user?.institution || '',
    specialization: user?.specialization || '',
    currentPassword: '',
    newPassword: '',
  });
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [saveErr, setSaveErr] = useState('');

  const [datasets, setDatasets] = useState([]);
  const [aiRegistry, setAiRegistry] = useState(null);
  const [dsNotice, setDsNotice] = useState('');
  const [dsLoading, setDsLoading] = useState(true);

  useEffect(() => {
    if (user) {
      setProfile((prev) => ({
        ...prev,
        fullName: user.fullName || '',
        institution: user.institution || '',
        specialization: user.specialization || '',
      }));
    }
  }, [user]);

  const loadDatasets = async () => {
    setDsLoading(true);
    try {
      const res = await api.get('/datasets');
      setDatasets(res.data.datasets || []);
      setAiRegistry(res.data.aiServiceRegistry || null);
      setDsNotice(res.data.notice || '');
    } catch {
      // ignore if DB unavailable
    } finally {
      setDsLoading(false);
    }
  };

  useEffect(() => {
    loadDatasets();
  }, []);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg('');
    setSaveErr('');
    try {
      const payload = {
        fullName: profile.fullName,
        institution: profile.institution,
        specialization: profile.specialization,
      };
      if (profile.newPassword) {
        payload.currentPassword = profile.currentPassword;
        payload.newPassword = profile.newPassword;
      }
      const res = await api.put('/auth/profile', payload);
      updateUser(res.data.user);
      setSaveMsg('Account settings updated successfully.');
      setProfile((p) => ({ ...p, currentPassword: '', newPassword: '' }));
    } catch (err) {
      setSaveErr(extractErrorMessage(err, 'Failed to update profile.'));
    } finally {
      setSaving(false);
    }
  };

  const registryList = datasets.length > 0 ? datasets : aiRegistry?.datasets || [];

  return (
    <AppLayout
      title="Datasets & Account Settings"
      subtitle="Manage your researcher profile, password, and inspect validated backend ML training dataset registries."
    >
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Account Management */}
        <section className="lg:col-span-5 bionova-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#102A43] font-semibold">
            <UserCheck className="w-5 h-5 text-[#159A9C]" />
            <h2>Profile &amp; Security</h2>
          </div>

          <StatusAlert type="success" message={saveMsg} />
          <StatusAlert type="error" message={saveErr} />

          <form onSubmit={handleProfileSave} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#334E68] mb-1">Email</label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="bionova-input bg-slate-100 text-slate-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334E68] mb-1">Full Name</label>
              <input
                type="text"
                required
                value={profile.fullName}
                onChange={(e) => setProfile((p) => ({ ...p, fullName: e.target.value }))}
                className="bionova-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334E68] mb-1">Institution</label>
              <input
                type="text"
                value={profile.institution}
                onChange={(e) => setProfile((p) => ({ ...p, institution: e.target.value }))}
                className="bionova-input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334E68] mb-1">Specialization</label>
              <input
                type="text"
                value={profile.specialization}
                onChange={(e) => setProfile((p) => ({ ...p, specialization: e.target.value }))}
                className="bionova-input"
              />
            </div>

            <div className="pt-2 border-t border-[#E6EEF5]">
              <div className="text-xs font-semibold text-[#102A43] mb-2">
                Change Password (Optional)
              </div>
              <div className="space-y-2.5">
                <input
                  type="password"
                  placeholder="Current password"
                  required={Boolean(profile.newPassword)}
                  value={profile.currentPassword}
                  onChange={(e) => setProfile((p) => ({ ...p, currentPassword: e.target.value }))}
                  className="bionova-input"
                />
                <input
                  type="password"
                  placeholder="New password (min 8 characters)"
                  minLength={8}
                  value={profile.newPassword}
                  onChange={(e) => setProfile((p) => ({ ...p, newPassword: e.target.value }))}
                  className="bionova-input"
                />
              </div>
            </div>

            <button type="submit" disabled={saving} className="bionova-btn-primary w-full text-sm">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {saving ? 'Saving...' : 'Save Account Changes'}
            </button>
          </form>
        </section>

        {/* ML Dataset Registry */}
        <section className="lg:col-span-7 bionova-card p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#102A43] font-semibold">
              <Database className="w-5 h-5 text-[#1261A0]" />
              <h2>Managed ML Training Datasets</h2>
            </div>
            <button
              type="button"
              onClick={loadDatasets}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1261A0] hover:underline"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>

          <StatusAlert
            type="info"
            message={
              dsNotice ||
              'Training datasets live securely in backend ML storage and are completely separate from user-uploaded research PDFs.'
            }
          />

          {dsLoading ? (
            <div className="py-8 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#159A9C]" />
            </div>
          ) : registryList.length === 0 ? (
            <p className="text-sm text-[#627D98] py-6 text-center">
              Start the backend and Python AI/ML service to inspect active training dataset metadata.
            </p>
          ) : (
            <div className="space-y-3">
              {registryList.map((ds) => (
                <div
                  key={ds.name}
                  className="p-4 rounded-xl border border-[#D9E2EC] bg-[#F8FBFE] space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-sm text-[#102A43]">{ds.name}</div>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                      {ds.validation_status} · v{ds.version}
                    </span>
                  </div>
                  <p className="text-xs text-[#486581]">{ds.description}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#627D98] pt-1">
                    <span>Module: {ds.module}</span>
                    <span>Records: {ds.record_count}</span>
                    <span>License: {ds.license}</span>
                    <span>Source: {ds.source}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppLayout>
  );
}
