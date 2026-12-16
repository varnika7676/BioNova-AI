import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Loader2, Lock, Mail } from 'lucide-react';
import BioNovaLogo from '../components/BioNovaLogo';
import { StatusAlert } from '../components/StatusAlert';
import { useAuth } from '../context/AuthContext';
import api, { extractErrorMessage } from '../services/api';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/auth/login', { email, password });
      login(res.data.token, res.data.user, rememberMe);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to sign in. Check your credentials.'));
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
            <h1 className="text-2xl font-bold text-[#102A43]">Researcher Sign In</h1>
            <p className="text-sm text-[#627D98] mt-1">
              Access your BioNova AI analyses, literature library, and reports.
            </p>
          </div>

          <StatusAlert type="error" message={error} />

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-[#334E68] mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#627D98] absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="researcher@institute.org"
                  className="bionova-input pl-9"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334E68] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#627D98] absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="bionova-input pl-9"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[#486581] cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="rounded border-slate-300"
              />
              Keep me signed in on this device
            </label>

            <button
              type="submit"
              disabled={loading}
              className="bionova-btn-primary w-full py-2.5 text-sm"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? 'Signing In...' : 'Sign In'}
            </button>
          </form>

          <p className="text-center text-xs text-[#627D98] pt-2 border-t border-[#E6EEF5]">
            New to BioNova AI?{' '}
            <Link to="/register" className="font-semibold text-[#1261A0]">
              Create a researcher account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
