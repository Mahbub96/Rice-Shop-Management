import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { loginSchema } from '@amin/shared';
import { ApiClientError } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { BigButton } from '../../components/BigButton';
import { FeedbackBanner } from '../../components/FeedbackBanner';
import { bn } from '../../i18n/bn';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const [loginValue, setLoginValue] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user) {
    return <Navigate to={from} replace />;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = loginSchema.safeParse({ login: loginValue, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'তথ্য ঠিকভাবে লিখুন।');
      return;
    }

    setBusy(true);
    try {
      await login(parsed.data);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'লগইন করা যায়নি।');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-2">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-white rounded-2xl border border-stone-200 p-6 space-y-5 shadow-sm"
      >
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-bold text-emerald-900">{bn.appName}</h1>
          <p className="text-sm text-stone-600">{bn.auth.title}</p>
        </div>

        <FeedbackBanner kind="error" message={error} />

        <label className="block space-y-1">
          <span className="block text-sm font-semibold text-stone-700">{bn.auth.loginLabel}</span>
          <input
            type="text"
            autoComplete="username"
            value={loginValue}
            onChange={(e) => setLoginValue(e.target.value)}
            placeholder={bn.auth.loginPlaceholder}
            className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </label>

        <label className="block space-y-1">
          <span className="block text-sm font-semibold text-stone-700">{bn.auth.passwordLabel}</span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </label>

        <BigButton type="submit" className="w-full" disabled={busy}>
          {busy ? bn.auth.signingIn : bn.auth.signIn}
        </BigButton>
      </form>
    </div>
  );
}
