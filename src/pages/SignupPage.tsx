import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { useAuth, type UserRole } from '@/store/useAuthStore';
import { useERP } from '@/store/useERPStore';
import { Button, Card } from '@/components/ui/Atelier';

const ROLE_OPTIONS: UserRole[] = [
  'Tailor (Stitching)',
  'Designer',
  'Sourcing Executive',
  'Transporter',
  'Cutting Master',
  'Embroidery Guy',
  'Finishing Worker',
  'Packing Worker',
  'Storekeeper',
  'Accountant',
];

export const SignupPage: React.FC = () => {
  const { signUp } = useAuth();
  const { state } = useERP();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('Tailor (Stitching)');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await signUp({ fullName, email, password, role });
    setLoading(false);
    if (!res.ok) {
      setError(res.error || 'Could not create account.');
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
          <h1 className="text-2xl font-bold text-navy">Request Team Access</h1>
          <p className="text-xs text-slate-muted">
            Create your account. The Owner/Admin will approve it in <strong>HR → Access &amp; Approvals</strong> before you can view factory data.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="atelier-label">Full Name</label>
            <input
              className="atelier-input"
              placeholder="e.g. Firoz Khan"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <div>
            <label className="atelier-label">Email Address</label>
            <input
              type="email"
              className="atelier-input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className="atelier-label">Your Role</label>
            <select
              className="atelier-input"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="atelier-label">Create Password</label>
            <input
              type="password"
              className="atelier-input"
              placeholder="Min 4 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <div className="rounded-[10px] border border-terracotta-border bg-terracotta-bg px-3 py-2 text-xs text-terracotta-text">
              {error}
            </div>
          )}

          <Button type="submit" variant="primary" className="w-full" disabled={loading}>
            <UserPlus className="w-4 h-4" />
            {loading ? 'Submitting…' : 'Create Account & Request Approval'}
          </Button>
        </form>

        <div className="text-center text-xs text-slate-muted">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-navy hover:underline">
            Sign In
          </Link>
        </div>
      </Card>
    </div>
  );
};
