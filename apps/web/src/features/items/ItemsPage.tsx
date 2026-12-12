import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  changeItemPriceSchema,
  createItemSchema,
  formatTaka,
  toBnDigits,
  type ItemDto,
} from '@amin/shared';
import { apiFetch, ApiClientError } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { BigButton } from '../../components/BigButton';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { FeedbackBanner } from '../../components/FeedbackBanner';
import { normalizeDigits } from '../../components/inputParsers';
import { MoneyInput } from '../../components/MoneyInput';
import { bn } from '../../i18n/bn';

export function ItemsPage() {
  const { user } = useAuth();
  const isOwner = user?.role === 'owner';
  const queryClient = useQueryClient();

  const itemsQuery = useQuery({
    queryKey: ['items', 'all'],
    queryFn: () => apiFetch<ItemDto[]>('/items?includeInactive=true'),
  });

  const [brand, setBrand] = useState('');
  const [bagKgText, setBagKgText] = useState('50');
  const [sellPrice, setSellPrice] = useState(0);
  const [confirmAddOpen, setConfirmAddOpen] = useState(false);

  const [priceTarget, setPriceTarget] = useState<ItemDto | null>(null);
  const [newPrice, setNewPrice] = useState(0);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: (payload: unknown) =>
      apiFetch<ItemDto>('/items', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
      queryClient.invalidateQueries({ queryKey: ['stock'] });
      setConfirmAddOpen(false);
      setBrand('');
      setBagKgText('50');
      setSellPrice(0);
      setSuccess(bn.common.saved);
      setError(null);
    },
    onError: (err) => {
      setConfirmAddOpen(false);
      setError(err instanceof ApiClientError ? err.message : 'চাল যোগ করা যায়নি।');
    },
  });

  const priceMutation = useMutation({
    mutationFn: ({ id, price }: { id: string; price: number }) =>
      apiFetch<ItemDto>(`/items/${id}/price`, {
        method: 'PATCH',
        body: JSON.stringify({ sellPrice: price }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
      setPriceTarget(null);
      setSuccess(bn.common.saved);
      setError(null);
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'দাম পরিবর্তন করা যায়নি।');
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      apiFetch<ItemDto>(`/items/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ active }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['items'] });
      setSuccess(bn.common.saved);
    },
    onError: (err) => {
      setError(err instanceof ApiClientError ? err.message : 'অবস্থা পরিবর্তন করা যায়নি।');
    },
  });

  function handleAddSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const bagKg = Number(normalizeDigits(bagKgText));
    const parsed = createItemSchema.safeParse({ brand, bagKg, sellPrice });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'তথ্য ঠিকভাবে লিখুন।');
      return;
    }
    setConfirmAddOpen(true);
  }

  function handlePriceSubmit(e: FormEvent) {
    e.preventDefault();
    if (!priceTarget) return;
    const parsed = changeItemPriceSchema.safeParse({ sellPrice: newPrice });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'দাম ঠিকভাবে লিখুন।');
      return;
    }
    priceMutation.mutate({ id: priceTarget.id, price: parsed.data.sellPrice });
  }

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">{bn.items.title}</h1>

      <FeedbackBanner kind="error" message={error} />
      <FeedbackBanner kind="success" message={success} />

      {isOwner && (
        <form
          onSubmit={handleAddSubmit}
          className="bg-white rounded-2xl border border-stone-200 p-5 space-y-4 shadow-sm"
        >
          <h2 className="text-base font-bold">{bn.items.addItem}</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="block text-sm font-semibold text-stone-700">{bn.items.brand}</span>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="যেমন: মিনিকেট"
                className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base"
              />
            </label>

            <label className="block space-y-1">
              <span className="block text-sm font-semibold text-stone-700">{bn.items.bagKg}</span>
              <input
                type="text"
                inputMode="decimal"
                value={bagKgText}
                onChange={(e) => setBagKgText(e.target.value)}
                className="w-full min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 text-base"
              />
            </label>
          </div>

          <MoneyInput label={bn.items.sellPrice} value={sellPrice} onChange={setSellPrice} />

          <BigButton type="submit" className="w-full">
            {bn.common.add}
          </BigButton>
        </form>
      )}

      <div className="space-y-3">
        {itemsQuery.isLoading && <p className="text-stone-600">{bn.common.loading}</p>}
        {itemsQuery.data?.length === 0 && (
          <p className="text-stone-500 text-sm">{bn.common.noData}</p>
        )}
        {itemsQuery.data?.map((item) => (
          <div
            key={item.id}
            className="bg-white rounded-2xl border border-stone-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-base">
                  {item.brand} ({toBnDigits(item.bagKg)} {bn.common.kg})
                </span>
                {!item.active && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                    {bn.common.inactive}
                  </span>
                )}
              </div>
              <p className="text-sm text-emerald-800 font-semibold">
                {formatTaka(item.sellPrice)} / {bn.common.bag}
              </p>
            </div>

            {isOwner && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPriceTarget(item);
                    setNewPrice(item.sellPrice);
                  }}
                  className="min-h-11 px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold hover:bg-stone-50"
                >
                  {bn.items.changePrice}
                </button>
                <button
                  type="button"
                  onClick={() => toggleMutation.mutate({ id: item.id, active: !item.active })}
                  className="min-h-11 px-3 py-2 rounded-xl border border-stone-300 text-sm font-semibold hover:bg-stone-50"
                >
                  {item.active ? bn.common.deactivate : bn.common.activate}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={confirmAddOpen}
        title={bn.items.addItem}
        summary={`${brand} (${toBnDigits(bagKgText)} ${bn.common.kg}) — ${formatTaka(sellPrice)} — ${bn.items.confirmAdd}`}
        busy={createMutation.isPending}
        onConfirm={() => {
          const bagKg = Number(normalizeDigits(bagKgText));
          createMutation.mutate(createItemSchema.parse({ brand, bagKg, sellPrice }));
        }}
        onCancel={() => setConfirmAddOpen(false)}
      />

      {priceTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handlePriceSubmit}
            className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h2 className="text-lg font-bold">
              {priceTarget.brand} ({toBnDigits(priceTarget.bagKg)} {bn.common.kg})
            </h2>
            <MoneyInput label={bn.items.newPrice} value={newPrice} onChange={setNewPrice} />
            <div className="grid grid-cols-2 gap-3">
              <BigButton
                type="button"
                tone="neutral"
                onClick={() => setPriceTarget(null)}
                disabled={priceMutation.isPending}
              >
                {bn.common.cancel}
              </BigButton>
              <BigButton type="submit" disabled={priceMutation.isPending}>
                {priceMutation.isPending ? bn.common.saving : bn.common.save}
              </BigButton>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
