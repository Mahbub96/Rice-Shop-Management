import { useEffect, useState, type ChangeEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  businessDate,
  formatBnDate,
  formatTaka,
  openingBalancesSchema,
  takaToPaisa,
  toBnDigits,
  type BuyerDto,
  type ItemDto,
  type OpeningBalancesSummaryDto,
  type PartyDto,
} from '@amin/shared';
import { apiFetch, ApiClientError } from '../../api/client';
import { BagInput } from '../../components/BagInput';
import { BigButton } from '../../components/BigButton';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { FeedbackBanner } from '../../components/FeedbackBanner';
import { MoneyInput } from '../../components/MoneyInput';
import { bn } from '../../i18n/bn';

interface StockEntry {
  itemId: string;
  bags: number;
  unitCost: number;
}

interface CounterpartyEntry {
  id: string;
  kind: 'due' | 'payable' | 'advance';
  amount: number;
}

export function OpeningWizardPage() {
  const queryClient = useQueryClient();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [date, setDate] = useState(() => businessDate());
  const [stockRows, setStockRows] = useState<Record<string, StockEntry>>({});
  const [buyerRows, setBuyerRows] = useState<Record<string, CounterpartyEntry>>({});
  const [partyRows, setPartyRows] = useState<Record<string, CounterpartyEntry>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const itemsQuery = useQuery({
    queryKey: ['items'],
    queryFn: () => apiFetch<ItemDto[]>('/items'),
  });
  const buyersQuery = useQuery({
    queryKey: ['buyers'],
    queryFn: () => apiFetch<BuyerDto[]>('/buyers'),
  });
  const partiesQuery = useQuery({
    queryKey: ['parties'],
    queryFn: () => apiFetch<PartyDto[]>('/parties'),
  });
  const existingQuery = useQuery({
    queryKey: ['opening-balances'],
    queryFn: () => apiFetch<OpeningBalancesSummaryDto>('/opening-balances'),
  });

  useEffect(() => {
    const data = existingQuery.data;
    if (!data) return;
    if (data.date) setDate(data.date);

    const nextStock: Record<string, StockEntry> = {};
    for (const s of data.stock) {
      nextStock[s.itemId] = { itemId: s.itemId, bags: s.bags, unitCost: s.unitCost };
    }
    setStockRows(nextStock);

    const nextBuyers: Record<string, CounterpartyEntry> = {};
    for (const b of data.buyers) {
      nextBuyers[b.buyerId] = { id: b.buyerId, kind: b.kind, amount: b.amount };
    }
    setBuyerRows(nextBuyers);

    const nextParties: Record<string, CounterpartyEntry> = {};
    for (const p of data.parties) {
      nextParties[p.partyId] = { id: p.partyId, kind: p.kind, amount: p.amount };
    }
    setPartyRows(nextParties);
  }, [existingQuery.data]);

  const saveMutation = useMutation({
    mutationFn: (payload: unknown) =>
      apiFetch<OpeningBalancesSummaryDto>('/opening-balances', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['opening-balances'] });
      queryClient.invalidateQueries({ queryKey: ['stock'] });
      setConfirmOpen(false);
      setSuccess(bn.common.saved);
      setError(null);
    },
    onError: (err) => {
      setConfirmOpen(false);
      setError(err instanceof ApiClientError ? err.message : 'শুরুর হিসাব সেভ করা যায়নি।');
    },
  });

  function buildPayload() {
    return openingBalancesSchema.safeParse({
      date,
      stock: Object.values(stockRows).filter((r) => r.bags > 0),
      buyers: Object.values(buyerRows)
        .filter((r) => r.amount > 0)
        .map((r) => ({ buyerId: r.id, kind: r.kind as 'due' | 'advance', amount: r.amount })),
      parties: Object.values(partyRows)
        .filter((r) => r.amount > 0)
        .map((r) => ({ partyId: r.id, kind: r.kind as 'payable' | 'advance', amount: r.amount })),
    });
  }

  /** FR-INIT-2 CSV import for stock: rows of `brand,bagKg,bags,unitCostTaka`. */
  async function handleStockCsv(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !itemsQuery.data) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const next = { ...stockRows };
    for (const line of lines) {
      const [brand, kgStr, bagsStr, costStr] = line.split(',').map((c) => c.trim());
      if (!brand || !kgStr || !bagsStr) continue;
      const match = itemsQuery.data.find(
        (it) => it.brand.toLowerCase() === brand.toLowerCase() && it.bagKg === Number(kgStr),
      );
      if (match) {
        const bags = Number.parseInt(bagsStr, 10);
        const unitCost = costStr ? takaToPaisa(Number(costStr)) : 0;
        if (bags > 0) {
          next[match.id] = { itemId: match.id, bags, unitCost };
        }
      }
    }
    setStockRows(next);
    e.target.value = '';
  }

  const activeStock = Object.values(stockRows).filter((r) => r.bags > 0);
  const activeBuyers = Object.values(buyerRows).filter((r) => r.amount > 0);
  const activeParties = Object.values(partyRows).filter((r) => r.amount > 0);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">{bn.opening.title}</h1>
        <p className="text-sm text-stone-600">{bn.opening.subtitle}</p>
      </div>

      <FeedbackBanner kind="error" message={error} />
      <FeedbackBanner kind="success" message={success} />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-semibold">
        {[
          { n: 1 as const, label: bn.opening.stepStock },
          { n: 2 as const, label: bn.opening.stepBuyers },
          { n: 3 as const, label: bn.opening.stepParties },
          { n: 4 as const, label: bn.opening.stepReview },
        ].map((s) => (
          <button
            key={s.n}
            type="button"
            onClick={() => setStep(s.n)}
            className={`min-h-11 px-3 py-2 rounded-xl border text-center ${
              step === s.n
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white text-stone-700 border-stone-200'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <label className="block space-y-1 bg-white rounded-2xl border border-stone-200 p-4">
        <span className="block text-sm font-semibold text-stone-700">{bn.opening.dateLabel}</span>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-full min-h-12 px-3.5 py-2 rounded-xl border border-stone-300 text-base"
        />
      </label>

      {step === 1 && (
        <div className="space-y-3">
          <label className="block bg-stone-100 rounded-xl p-3 text-sm font-medium text-stone-700 cursor-pointer">
            {bn.opening.importCsv} (brand,bagKg,bags,costTaka)
            <input type="file" accept=".csv,text/csv" onChange={handleStockCsv} className="hidden" />
          </label>

          {itemsQuery.data?.map((item) => {
            const entry = stockRows[item.id] ?? { itemId: item.id, bags: 0, unitCost: 0 };
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3"
              >
                <p className="font-bold">
                  {item.brand} ({toBnDigits(item.bagKg)} {bn.common.kg})
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <BagInput
                    label={bn.common.bag}
                    value={entry.bags}
                    onChange={(bags) =>
                      setStockRows((prev) => ({
                        ...prev,
                        [item.id]: { ...entry, bags },
                      }))
                    }
                  />
                  <MoneyInput
                    label={bn.opening.unitCost}
                    value={entry.unitCost}
                    onChange={(unitCost) =>
                      setStockRows((prev) => ({
                        ...prev,
                        [item.id]: { ...entry, unitCost },
                      }))
                    }
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          {buyersQuery.data?.map((b) => {
            const entry = buyerRows[b.id] ?? { id: b.id, kind: 'due', amount: 0 };
            return (
              <div
                key={b.id}
                className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3"
              >
                <p className="font-bold">{b.name}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={entry.kind}
                    onChange={(e) =>
                      setBuyerRows((prev) => ({
                        ...prev,
                        [b.id]: { ...entry, kind: e.target.value as 'due' | 'advance' },
                      }))
                    }
                    className="min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-base"
                  >
                    <option value="due">{bn.opening.due}</option>
                    <option value="advance">{bn.opening.advance}</option>
                  </select>
                  <MoneyInput
                    label={bn.common.taka}
                    value={entry.amount}
                    onChange={(amount) =>
                      setBuyerRows((prev) => ({
                        ...prev,
                        [b.id]: { ...entry, amount },
                      }))
                    }
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3">
          {partiesQuery.data?.map((p) => {
            const entry = partyRows[p.id] ?? { id: p.id, kind: 'payable', amount: 0 };
            return (
              <div
                key={p.id}
                className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3"
              >
                <p className="font-bold">{p.name}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    value={entry.kind}
                    onChange={(e) =>
                      setPartyRows((prev) => ({
                        ...prev,
                        [p.id]: { ...entry, kind: e.target.value as 'payable' | 'advance' },
                      }))
                    }
                    className="min-h-12 px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white text-base"
                  >
                    <option value="payable">{bn.opening.payable}</option>
                    <option value="advance">{bn.opening.advance}</option>
                  </select>
                  <MoneyInput
                    label={bn.common.taka}
                    value={entry.amount}
                    onChange={(amount) =>
                      setPartyRows((prev) => ({
                        ...prev,
                        [p.id]: { ...entry, amount },
                      }))
                    }
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {step === 4 && (
        <div className="bg-white rounded-2xl border border-stone-200 p-5 space-y-3">
          <p className="font-bold">
            {bn.opening.dateLabel}: {formatBnDate(date)}
          </p>
          <p className="text-sm text-stone-700">
            {bn.opening.stepStock}: {toBnDigits(activeStock.length)} টি চাল (
            {toBnDigits(activeStock.reduce((s, r) => s + r.bags, 0))} {bn.common.bag})
          </p>
          <p className="text-sm text-stone-700">
            {bn.opening.stepBuyers}: {toBnDigits(activeBuyers.length)} জন (
            {formatTaka(activeBuyers.reduce((s, r) => s + r.amount, 0))})
          </p>
          <p className="text-sm text-stone-700">
            {bn.opening.stepParties}: {toBnDigits(activeParties.length)} জন (
            {formatTaka(activeParties.reduce((s, r) => s + r.amount, 0))})
          </p>
          <BigButton
            type="button"
            className="w-full"
            onClick={() => {
              const parsed = buildPayload();
              if (!parsed.success) {
                setError(parsed.error.issues[0]?.message ?? 'তথ্য ঠিকভাবে লিখুন।');
                return;
              }
              setConfirmOpen(true);
            }}
          >
            {bn.common.save}
          </BigButton>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <BigButton
          type="button"
          tone="neutral"
          disabled={step === 1}
          onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
        >
          {bn.common.back}
        </BigButton>
        <BigButton
          type="button"
          disabled={step === 4}
          onClick={() => setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : s))}
        >
          {bn.common.next}
        </BigButton>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title={bn.opening.title}
        summary={bn.opening.confirmSave}
        busy={saveMutation.isPending}
        onConfirm={() => {
          const parsed = buildPayload();
          if (parsed.success) {
            saveMutation.mutate(parsed.data);
          }
        }}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
