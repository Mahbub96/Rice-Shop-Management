import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  counterpartyCreateSchema,
  toBnDigits,
  type BuyerDto,
  type PartyDto,
} from '@amin/shared';
import { apiFetch, ApiClientError } from '../../api/client';
import { BigButton } from '../../components/BigButton';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { FeedbackBanner } from '../../components/FeedbackBanner';
import { bn } from '../../i18n/bn';

type CounterpartyRow = BuyerDto | PartyDto;

export function CounterpartyPage({ kind }: { kind: 'buyers' | 'parties' }) {
  const queryClient = useQueryClient();
  const title = kind === 'buyers' ? bn.counterparty.buyersTitle : bn.counterparty.partiesTitle;
  const addLabel = kind === 'buyers' ? bn.counterparty.addBuyer : bn.counterparty.addParty;
  const endpoint = kind === 'buyers' ? '/buyers' : '/parties';

  const [search, setSearch] = useState('');
  const listQuery = useQuery({
    queryKey: [kind, search],
    queryFn: () =>
      apiFetch<CounterpartyRow[]>(
        `${endpoint}?includeInactive=true${search.trim() ? `&q=${encodeURIComponent(search.trim())}` : ''}`,
      ),
  });

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: (payload: unknown) =>
      apiFetch<CounterpartyRow>(endpoint, { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [kind] });
      setConfirmOpen(false);
      setName('');
      setPhone('');
      setAddress('');
      setSuccess(bn.common.saved);
      setError(null);
    },
    onError: (err) => {
      setConfirmOpen(false);
      setError(err instanceof ApiClientError ? err.message : 'তথ্য সেভ করা যায়নি।');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      apiFetch<CounterpartyRow>(`${endpoint}/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [kind] });
      setSuccess(bn.common.saved);
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const parsed = counterpartyCreateSchema.safeParse({ name, phone, address });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'তথ্য ঠিকভাবে লিখুন।');
      return;
    }
    setConfirmOpen(true);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">{title}</h1>

      <FeedbackBanner kind="error" message={error} />
      <FeedbackBanner kind="success" message={success} />

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4 shadow-sm"
      >
        <h2 className="text-base font-bold">{addLabel}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="block text-sm font-semibold text-stone-700">
              {bn.counterparty.name}
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base"
            />
          </label>
          <label className="block space-y-1">
            <span className="block text-sm font-semibold text-stone-700">
              {bn.counterparty.phone}
            </span>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="০১৭XXXXXXXX"
              className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="block text-sm font-semibold text-stone-700">
            {bn.counterparty.address}
          </span>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base"
          />
        </label>

        <BigButton type="submit" className="w-full">
          {bn.common.add}
        </BigButton>
      </form>

      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={bn.common.search}
        className="w-full min-h-12 px-4 py-2.5 rounded-xl border border-stone-300 bg-white text-base"
      />

      <div className="space-y-3">
        {listQuery.isLoading && <p className="text-stone-600">{bn.common.loading}</p>}
        {listQuery.data?.length === 0 && (
          <p className="text-sm text-stone-500">{bn.common.noData}</p>
        )}
        {listQuery.data?.map((row) => (
          <div
            key={row.id}
            className="bg-white rounded-2xl border border-stone-200 p-4 flex items-center justify-between gap-3"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base">{row.name}</span>
                {!row.active && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                    {bn.common.inactive}
                  </span>
                )}
              </div>
              {row.phone && <p className="text-sm text-stone-600">{toBnDigits(row.phone)}</p>}
              {row.address && <p className="text-xs text-stone-500">{row.address}</p>}
            </div>

            <button
              type="button"
              onClick={() => toggleMutation.mutate({ id: row.id, active: !row.active })}
              className="min-h-11 px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold hover:bg-stone-50"
            >
              {row.active ? bn.common.deactivate : bn.common.activate}
            </button>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={addLabel}
        summary={`${name}${phone ? ` (${phone})` : ''} — ${bn.counterparty.confirmSave}`}
        busy={createMutation.isPending}
        onConfirm={() => {
          createMutation.mutate(counterpartyCreateSchema.parse({ name, phone, address }));
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
