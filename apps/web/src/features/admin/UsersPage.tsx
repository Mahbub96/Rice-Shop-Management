import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createUserSchema,
  resetPasswordSchema,
  ROLE_LABELS,
  toBnDigits,
  type Role,
  type UserDto,
} from '@amin/shared';
import { apiFetch, ApiClientError } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { BigButton } from '../../components/BigButton';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { FeedbackBanner } from '../../components/FeedbackBanner';
import { bn } from '../../i18n/bn';

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  const usersQuery = useQuery({
    queryKey: ['users'],
    queryFn: () => apiFetch<UserDto[]>('/users'),
  });

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('staff');
  const [password, setPassword] = useState('');
  const [confirmCreateOpen, setConfirmCreateOpen] = useState(false);

  const [toggleTarget, setToggleTarget] = useState<UserDto | null>(null);
  const [resetTarget, setResetTarget] = useState<UserDto | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: (payload: unknown) =>
      apiFetch<UserDto>('/users', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setConfirmCreateOpen(false);
      setName('');
      setPhone('');
      setEmail('');
      setPassword('');
      setRole('staff');
      setSuccess(bn.common.saved);
      setError(null);
    },
    onError: (err) => {
      setConfirmCreateOpen(false);
      setError(err instanceof ApiClientError ? err.message : 'ব্যবহারকারী তৈরি করা যায়নি।');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      apiFetch<UserDto>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify({ active }) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setToggleTarget(null);
      setSuccess(bn.common.saved);
      setError(null);
    },
    onError: (err) => {
      setToggleTarget(null);
      setError(err instanceof ApiClientError ? err.message : 'অবস্থা পরিবর্তন করা যায়নি।');
    },
  });

  const resetMutation = useMutation({
    mutationFn: ({ id, newPassword }: { id: string; newPassword: string }) =>
      apiFetch<void>(`/users/${id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ newPassword }),
      }),
    onSuccess: () => {
      setResetTarget(null);
      setResetPasswordValue('');
      setSuccess(bn.auth.passwordChanged);
      setError(null);
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'পাসওয়ার্ড রিসেট করা যায়নি।');
    },
  });

  function handleCreateSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const parsed = createUserSchema.safeParse({ name, phone, email, password, role });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'তথ্য ঠিকভাবে লিখুন।');
      return;
    }
    setConfirmCreateOpen(true);
  }

  function handleResetSubmit(e: FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    const parsed = resetPasswordSchema.safeParse({ newPassword: resetPasswordValue });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'পাসওয়ার্ড ঠিকভাবে লিখুন।');
      return;
    }
    resetMutation.mutate({ id: resetTarget.id, newPassword: parsed.data.newPassword });
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">{bn.users.title}</h1>

      <FeedbackBanner kind="error" message={error} />
      <FeedbackBanner kind="success" message={success} />

      <form
        onSubmit={handleCreateSubmit}
        className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4 shadow-sm"
      >
        <h2 className="text-base font-bold">{bn.users.addUser}</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="block text-sm font-semibold text-stone-700">{bn.users.name}</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base"
            />
          </label>

          <label className="block space-y-1">
            <span className="block text-sm font-semibold text-stone-700">{bn.users.role}</span>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as Role)}
              className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-base"
            >
              <option value="staff">{ROLE_LABELS.staff}</option>
              <option value="owner">{ROLE_LABELS.owner}</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="block text-sm font-semibold text-stone-700">{bn.users.phone}</span>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="০১৭XXXXXXXX"
              className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base"
            />
          </label>

          <label className="block space-y-1">
            <span className="block text-sm font-semibold text-stone-700">{bn.users.email}</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="block text-sm font-semibold text-stone-700">{bn.users.password}</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base"
          />
        </label>

        <BigButton type="submit" className="w-full">
          {bn.common.add}
        </BigButton>
      </form>

      <div className="space-y-3">
        {usersQuery.isLoading && <p className="text-stone-600">{bn.common.loading}</p>}
        {usersQuery.data?.map((u) => (
          <div
            key={u.id}
            className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base">{u.name}</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-stone-100 text-stone-700">
                  {ROLE_LABELS[u.role]}
                </span>
                <span
                  className={`text-xs px-2 py-0.5 rounded-full ${
                    u.active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {u.active ? bn.common.active : bn.common.inactive}
                </span>
              </div>
              <p className="text-sm text-stone-600">
                {u.phone ? toBnDigits(u.phone) : u.email}
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setResetTarget(u);
                  setResetPasswordValue('');
                }}
                className="min-h-11 px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold hover:bg-stone-50"
              >
                {bn.users.resetPassword}
              </button>
              {u.id !== currentUser?.id && (
                <button
                  type="button"
                  onClick={() => setToggleTarget(u)}
                  className={`min-h-11 px-3 py-2 rounded-xl text-sm font-semibold ${
                    u.active
                      ? 'bg-rose-50 text-rose-800 border border-rose-200'
                      : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  }`}
                >
                  {u.active ? bn.common.deactivate : bn.common.activate}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={confirmCreateOpen}
        title={bn.users.addUser}
        summary={`${name} (${ROLE_LABELS[role]}) — ${bn.users.confirmCreate}`}
        busy={createMutation.isPending}
        onConfirm={() => {
          const parsed = createUserSchema.parse({ name, phone, email, password, role });
          createMutation.mutate(parsed);
        }}
        onCancel={() => setConfirmCreateOpen(false)}
      />

      <ConfirmDialog
        open={toggleTarget !== null}
        title={toggleTarget?.name ?? ''}
        summary={toggleTarget?.active ? bn.users.confirmDeactivate : bn.users.confirmActivate}
        tone={toggleTarget?.active ? 'danger' : 'primary'}
        busy={toggleMutation.isPending}
        onConfirm={() => {
          if (toggleTarget) {
            toggleMutation.mutate({ id: toggleTarget.id, active: !toggleTarget.active });
          }
        }}
        onCancel={() => setToggleTarget(null)}
      />

      {resetTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleResetSubmit}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h2 className="text-lg font-bold">
              {resetTarget.name} — {bn.users.resetPassword}
            </h2>
            <label className="block space-y-1">
              <span className="block text-sm font-semibold text-stone-700">
                {bn.auth.newPassword}
              </span>
              <input
                type="password"
                value={resetPasswordValue}
                onChange={(e) => setResetPasswordValue(e.target.value)}
                className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <BigButton
                type="button"
                tone="neutral"
                onClick={() => setResetTarget(null)}
                disabled={resetMutation.isPending}
              >
                {bn.common.cancel}
              </BigButton>
              <BigButton type="submit" disabled={resetMutation.isPending}>
                {resetMutation.isPending ? bn.common.saving : bn.common.save}
              </BigButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
