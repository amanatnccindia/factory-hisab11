import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, LogIn } from 'lucide-react';
import { useAuth } from '@/store/useAuthStore';
import { useERP } from '@/store/useERPStore';
import { Button, Card } from '@/components/ui/Atelier';

export const LoginPage: React.FC = () => {
  const { signIn } = useAuth();
  const { state } = useERP();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await signIn(email, password);
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Login failed');
      return;
    }
    navigate('/');
  };

  return (
    <div
      className="min-h-[100dvh] flex items-center justify-center p-4"
      style={{
        paddingTop: 'max(24px, var(--safe-top, 0px))',
        paddingBottom: 'max(24px, var(--safe-bottom, 0px))',
      }}
    >
      <Card className="w-full max-w-md p-6 sm:p-7 space-y-5">
        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 rounded-[14px] bg-navy text-white font-bold text-xl flex items-center justify-center mx-auto shadow-md">
            {state.settings.brandName.charAt(0).toUpperCase()}
          </div>
          <h1 className="text-2xl font-bold text-slate-ink">{state.settings.brandName}</h1>
          <p className="text-xs text-slate-muted">
            Sign in with your Login ID and password to access your assigned factory modules.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="atelier-label">Login ID / Email</label>
            <input
              type="text"
              className="atelier-input"
              placeholder="name@factoryhisab.store"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
            />
          </div>
          <div>
            <label className="atelier-label">Password</label>
            <input
              type="password"
              className="atelier-input"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>

          {error && (
            <div className="rounded-[10px] border border-terracotta-border bg-terracotta-bg px-3 py-2 text-xs text-terracotta-text">
              {error}
            </div>
          )}

          <Button type="submit" variant="primary" className="w-full" disabled={loading}>
            <LogIn className="w-4 h-4" />
            {loading ? 'Signing in…' : 'Sign In'}
          </Button>
        </form>

        <div className="text-center text-xs text-slate-muted pt-1">
          Need an account?{' '}
          <Link to="/signup" className="font-semibold text-navy hover:underline">
            Request Access (Sign Up)
          </Link>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-subtle">
          <Lock className="w-3 h-3" />
          Access &amp; feature permissions are managed by the Owner in <strong>HR → Access &amp; Permissions</strong>.
        </div>
      </Card>
    </div>
  );
};
