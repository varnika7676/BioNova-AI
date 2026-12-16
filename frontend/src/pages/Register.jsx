import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Loader2, Lock, Mail, Microscope, User } from 'lucide-react';
import BioNovaLogo from '../components/BioNovaLogo';
import { StatusAlert } from '../components/StatusAlert';
import { useAuth } from '../context/AuthContext';
import api, { extractErrorMessage } from '../services/api';

export default function Register() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    institution: '',
    specialization: 'Drug Discovery & Genomics',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (field) => (e) =>
    setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/register', form);
      login(res.data.token, res.data.user, true);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Registration failed. Please review your details.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F9FD] flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Link to="/" className="no-underline hover:no-underline">
            <BioNovaLogo size="lg" />
          </Link>
        </div>

        <div className="bionova-card-elevated p-7 space-y-5">
          <div>
            <h1 className="text-2xl font-bold text-[#102A43]">Create Researcher Account</h1>
            <p className="text-sm text-[#627D98] mt-1">
              Set up your private BioNova AI workspace and research history.
            </p>
          </div>

          <StatusAlert type="error" message={error} />

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#334E68] mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#627D98] absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  value={form.fullName}
                  onChange={handleChange('fullName')}
                  placeholder="Dr. Elena Vance"
                  className="bionova-input pl-9"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334E68] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#627D98] absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={handleChange('email')}
                  placeholder="elena.vance@biolab.org"
                  className="bionova-input pl-9"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334E68] mb-1.5">
                Password (minimum 8 characters)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#627D98] absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={handleChange('password')}
                  placeholder="Create a strong password"
                  className="bionova-input pl-9"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#334E68] mb-1.5">
                  Institution
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-[#627D98] absolute left-3 top-3" />
                  <input
                    type="text"
                    value={form.institution}
                    onChange={handleChange('institution')}
                    placeholder="Genomics Institute"
                    className="bionova-input pl-9"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334E68] mb-1.5">
                  Specialization
                </label>
                <div className="relative">
                  <Microscope className="w-4 h-4 text-[#627D98] absolute left-3 top-3" />
                  <input
                    type="text"
                    value={form.specialization}
                    onChange={handleChange('specialization')}
                    className="bionova-input pl-9"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="bionova-btn-primary w-full py-2.5 text-sm"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? 'Creating Account...' : 'Register & Launch Workspace'}
            </button>
          </form>

          <p className="text-center text-xs text-[#627D98] pt-2 border-t border-[#E6EEF5]">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-[#1261A0]">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
