import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { Logo } from '@/components/brand/Logo';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { api, getApiErrorMessage } from '@/services/api';

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-ivory flex flex-col lg:flex-row">
      {/* Left dark editorial panel */}
      <div className="hidden lg:flex lg:w-[44%] bg-obsidian text-white p-12 flex-col justify-between">
        <div>
          <Link to="/">
            <Logo dark />
          </Link>
        </div>
        <div className="max-w-md space-y-5">
          <p className="text-xs uppercase tracking-[0.18em] text-gold font-semibold">Make smarter money moves</p>
          <h2 className="font-heading text-3xl font-bold leading-snug">
            Quiet, structured clarity for your financial journey.
          </h2>
          <p className="text-sm text-white/70 leading-relaxed">
            Organize budgets, analyze uploaded statements securely, and learn personal finance foundations with an
            AI educator that keeps your privacy first.
          </p>
          <div className="flex items-center gap-2 text-xs text-white/60 pt-2">
            <ShieldCheck className="w-4 h-4 text-gold" />
            <span>We never ask for bank passwords, OTPs, or card CVVs.</span>
          </div>
        </div>
        <p className="text-xs text-white/40">FinGenie Financial Literacy Platform</p>
      </div>

      {/* Right form panel */}
      <div className="flex-1 flex flex-col justify-center items-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden mb-8">
            <Link to="/">
              <Logo />
            </Link>
          </div>
          <div className="surface-card p-7 sm:p-8">
            <h1 className="font-heading text-2xl font-bold text-charcoal">{title}</h1>
            <p className="text-sm text-muted mt-1.5">{subtitle}</p>
            <div className="mt-6">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      toast(`Welcome back, ${user.profile?.display_name || user.full_name.split(' ')[0]}.`, 'success');
      if (user.profile && !user.profile.onboarding_completed) {
        navigate('/onboarding');
      } else {
        navigate('/app');
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to access your FinGenie workspace.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-control bg-danger-subtle border border-danger/25 px-3.5 py-2.5 text-xs text-danger">
            {error}
          </div>
        )}
        <div>
          <label className="block text-xs font-medium text-charcoal mb-1.5">Email address</label>
          <input
            type="email"
            required
            className="input-field"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-medium text-charcoal">Password</label>
            <Link to="/forgot-password" className="text-xs text-forest hover:underline">
              Forgot password?
            </Link>
          </div>
          <input
            type="password"
            required
            className="input-field"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5 mt-2">
          {submitting ? 'Signing in...' : 'Sign In'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
      <p className="text-center text-xs text-muted mt-6">
        New to FinGenie?{' '}
        <Link to="/signup" className="font-semibold text-forest hover:underline">
          Create an account
        </Link>
      </p>
    </AuthShell>
  );
}

export function SignUpPage() {
  const { register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: '', email: '', password: '', confirm_password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (form.password !== form.confirm_password) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await register(form);
      toast('Account created! Let’s personalize your experience.', 'success');
      navigate('/onboarding');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to create account.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Create your account" subtitle="Start building calm, informed money habits.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-control bg-danger-subtle border border-danger/25 px-3.5 py-2.5 text-xs text-danger">
            {error}
          </div>
        )}
        <div>
          <label className="block text-xs font-medium text-charcoal mb-1.5">Full name</label>
          <input
            type="text"
            required
            className="input-field"
            placeholder="Ananya Sharma"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-charcoal mb-1.5">Email address</label>
          <input
            type="email"
            required
            className="input-field"
            placeholder="you@example.com"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-charcoal mb-1.5">Password (min 8 chars)</label>
          <input
            type="password"
            required
            minLength={8}
            className="input-field"
            placeholder="Create a strong password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-charcoal mb-1.5">Confirm password</label>
          <input
            type="password"
            required
            className="input-field"
            placeholder="Re-enter your password"
            value={form.confirm_password}
            onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
          />
        </div>
        <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5 mt-2">
          {submitting ? 'Creating account...' : 'Create Account'}
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>
      <p className="text-center text-xs text-muted mt-6">
        Already have an account?{' '}
        <Link to="/login" className="font-semibold text-forest hover:underline">
          Log in
        </Link>
      </p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{ message: string; dev_reset_url?: string } | null>(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setResult(data);
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Reset your password" subtitle="Enter your email and we’ll prepare a reset token.">
      {result ? (
        <div className="space-y-4">
          <div className="rounded-control bg-success-subtle border border-success/25 p-4 text-sm text-charcoal flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-success mt-0.5 shrink-0" />
            <div className="space-y-2">
              <p>{result.message}</p>
              {result.dev_reset_url && (
                <p className="text-xs text-muted">
                  Development mode reset link:{' '}
                  <a href={result.dev_reset_url} className="text-forest font-semibold underline break-all">
                    Open Reset Page
                  </a>
                </p>
              )}
            </div>
          </div>
          <Link to="/login" className="btn-secondary w-full">Back to Login</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-control bg-danger-subtle border border-danger/25 px-3.5 py-2.5 text-xs text-danger">
              {error}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-charcoal mb-1.5">Email address</label>
            <input
              type="email"
              required
              className="input-field"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting ? 'Preparing link...' : 'Send Reset Instructions'}
          </button>
          <p className="text-center text-xs text-muted pt-2">
            <Link to="/login" className="text-forest hover:underline">Return to login</Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/auth/reset-password', {
        token,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      toast('Password updated! Please log in.', 'success');
      navigate('/login');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Set a new password" subtitle="Choose a strong password of at least 8 characters.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-control bg-danger-subtle border border-danger/25 px-3.5 py-2.5 text-xs text-danger">
            {error}
          </div>
        )}
        <div>
          <label className="block text-xs font-medium text-charcoal mb-1.5">Reset token</label>
          <input
            type="text"
            required
            className="input-field"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-charcoal mb-1.5">New password</label>
          <input
            type="password"
            required
            minLength={8}
            className="input-field"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-charcoal mb-1.5">Confirm new password</label>
          <input
            type="password"
            required
            className="input-field"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </div>
        <button type="submit" disabled={submitting} className="btn-primary w-full">
          {submitting ? 'Updating...' : 'Update Password'}
        </button>
      </form>
    </AuthShell>
  );
}
