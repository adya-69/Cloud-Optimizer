import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Login / signup — JWT stored client-side for demo; use httpOnly cookies in production.
 */
export default function LoginPage() {
  const { isAuthenticated, login, register } = useAuth();
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register(email, password, name);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-grid flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-cloud-500 to-cloud-600 shadow-lg shadow-cloud-500/25 mb-4">
            <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z"
              />
            </svg>
          </div>
          <h1 className="font-display text-3xl font-bold text-ink-900 tracking-tight">
            AI Smart Cloud Resource Optimizer
          </h1>
          <p className="mt-2 text-ink-800/70 text-sm">
            Simulated metrics, ML load forecasts, and auto-scaling insights.
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-card border border-ink-100 p-8">
          <div className="flex rounded-xl bg-ink-100 p-1 mb-8">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition ${
                mode === 'login' ? 'bg-white shadow text-ink-900' : 'text-ink-800/60'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 py-2.5 text-sm font-medium rounded-lg transition ${
                mode === 'register' ? 'bg-white shadow text-ink-900' : 'text-ink-800/60'
              }`}
            >
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-ink-800/80 mb-1.5">Name</label>
                <input
                  className="w-full rounded-xl border border-ink-200 px-4 py-3 text-sm focus:ring-2 focus:ring-cloud-500/30 focus:border-cloud-500 outline-none transition"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  autoComplete="name"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-ink-800/80 mb-1.5">Email</label>
              <input
                type="email"
                required
                className="w-full rounded-xl border border-ink-200 px-4 py-3 text-sm focus:ring-2 focus:ring-cloud-500/30 focus:border-cloud-500 outline-none transition"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-800/80 mb-1.5">Password</label>
              <input
                type="password"
                required
                minLength={6}
                className="w-full rounded-xl border border-ink-200 px-4 py-3 text-sm focus:ring-2 focus:ring-cloud-500/30 focus:border-cloud-500 outline-none transition"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              />
            </div>
            {error && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-cloud-600 to-cloud-500 text-white font-semibold text-sm shadow-lg shadow-cloud-500/25 hover:opacity-95 disabled:opacity-60 transition"
            >
              {loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-ink-800/50 mt-8">
          Hackathon demo — use a strong JWT secret and HTTPS in production.
        </p>
      </div>
    </div>
  );
}
