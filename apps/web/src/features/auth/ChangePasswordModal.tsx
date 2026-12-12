import { useState, type FormEvent } from 'react';
import { changePasswordSchema } from '@amin/shared';
import { apiFetch, ApiClientError } from '../../api/client';
import { BigButton } from '../../components/BigButton';
import { FeedbackBanner } from '../../components/FeedbackBanner';
import { bn } from '../../i18n/bn';

export function ChangePasswordModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const parsed = changePasswordSchema.safeParse({ currentPassword, newPassword });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'তথ্য ঠিকভাবে লিখুন।');
      return;
    }

    setBusy(true);
    try {
      await apiFetch<void>('/auth/password', {
        method: 'POST',
        body: JSON.stringify(parsed.data),
      });
      setSuccess(bn.auth.passwordChanged);
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'পাসওয়ার্ড পরিবর্তন করা যায়নি।');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
      >
        <h2 className="text-lg font-bold text-stone-900">{bn.auth.changePassword}</h2>
        <FeedbackBanner kind="error" message={error} />
        <FeedbackBanner kind="success" message={success} />

        <label className="block space-y-1">
          <span className="block text-sm font-semibold text-stone-700">
            {bn.auth.currentPassword}
          </span>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base"
          />
        </label>

        <label className="block space-y-1">
          <span className="block text-sm font-semibold text-stone-700">{bn.auth.newPassword}</span>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <BigButton type="button" tone="neutral" onClick={onClose} disabled={busy}>
            {bn.common.cancel}
          </BigButton>
          <BigButton type="submit" disabled={busy}>
            {busy ? bn.common.saving : bn.common.save}
          </BigButton>
        </div>
      </form>
    </div>
  );
}
