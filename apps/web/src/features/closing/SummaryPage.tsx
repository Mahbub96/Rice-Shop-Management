import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { businessDate, formatBnDate, formatTaka } from '@amin/shared';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { parseTakaInputToPaisa } from '../../components/inputParsers';
import { BigButton } from '../../components/BigButton';

type Summary = {
  totalSales: number;
  cashIn: number;
  cashOut: number;
  outstandingDue: number;
  stockBags: number;
  hasOpeningCash: boolean;
  closing: null | {
    reopened: boolean;
    reviewRequired: boolean;
    expected: number;
    counted: number;
    difference: number;
  };
};
type Action = 'open' | 'close' | 'reopen';

export function SummaryPage() {
  const { user } = useAuth();
  const owner = user?.role === 'owner';
  const today = businessDate();
  const [date, setDate] = useState(today);
  const [cashText, setCashText] = useState('');
  const amount = cashText.trim() ? parseTakaInputToPaisa(cashText) : null;
  const cache = useQueryClient();
  const q = useQuery({
    queryKey: ['summary', date],
    queryFn: () => apiFetch<Summary>('/summary/daily?date=' + date),
  });
  const save = useMutation({
    mutationFn: (action: Action) => {
      const path =
        action === 'open'
          ? '/closings/opening-cash'
          : action === 'reopen'
            ? '/closings/' + date + '/reopen'
            : '/closings';
      return apiFetch(path, {
        method: 'POST',
        body: JSON.stringify(
          action === 'open'
            ? { date, amount }
            : action === 'close'
              ? { date, counted: amount }
              : {},
        ),
      });
    },
    onSuccess: async () => {
      setCashText('');
      await cache.invalidateQueries({ queryKey: ['summary'] });
    },
  });
  const summary = q.data;
  const closing = summary?.closing;
  const locked = closing && !closing.reopened && !closing.reviewRequired;
  const needsOpening = summary && !summary.hasOpeningCash && !closing;
  const canClose = !locked && !needsOpening && (date === today || owner);
  const canEnterCash = needsOpening ? owner : canClose;

  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold">দৈনিক হিসাব</h1>
      <div className="hidden print:block">{formatBnDate(date)}</div>
      <label className="print:hidden block">
        তারিখ{' '}
        <input
          type="date"
          value={date}
          max={today}
          disabled={save.isPending}
          onChange={(event) => {
            if (event.target.value) {
              setDate(event.target.value);
              setCashText('');
              save.reset();
            }
          }}
          className="min-h-11 rounded-xl border px-3"
        />
      </label>
      {q.isLoading && <p>লোড হচ্ছে...</p>}
      {q.error && <p role="alert">{q.error.message}</p>}
      {summary && (
        <>
          <dl className="bg-white rounded-2xl border p-4 grid grid-cols-2 gap-2">
            <dt>মোট বিক্রি</dt>
            <dd>{formatTaka(summary.totalSales)}</dd>
            <dt>নগদ আসা</dt>
            <dd>{formatTaka(summary.cashIn)}</dd>
            <dt>নগদ দেওয়া</dt>
            <dd>{formatTaka(summary.cashOut)}</dd>
            <dt>মোট বাকি</dt>
            <dd>{formatTaka(summary.outstandingDue)}</dd>
            <dt>স্টক</dt>
            <dd>{summary.stockBags} বস্তা</dd>
            {closing && (
              <>
                <dt>প্রত্যাশিত নগদ</dt>
                <dd>{formatTaka(closing.expected)}</dd>
                <dt>গোনা নগদ</dt>
                <dd>{formatTaka(closing.counted)}</dd>
                <dt>পার্থক্য</dt>
                <dd>{formatTaka(closing.difference)}</dd>
              </>
            )}
          </dl>
          <div className="print:hidden bg-white rounded-2xl border p-4 space-y-3">
            {closing?.reviewRequired && <p>এই দিনের হিসাব আবার যাচাই করুন।</p>}
            {closing?.reopened && <p>দিনটি আবার খোলা হয়েছে।</p>}
            {locked && <p>দিনের হিসাব বন্ধ হয়েছে।</p>}
            {needsOpening && !owner && <p>মালিককে শুরুর নগদ সেট করতে হবে।</p>}
            {canEnterCash && (
              <>
                <label className="block">
                  {needsOpening ? 'শুরুর নগদ (টাকা)' : 'গোনা নগদ (টাকা)'}
                  <input
                    className="block w-full min-h-11 rounded-xl border px-3"
                    inputMode="decimal"
                    value={cashText}
                    onChange={(event) => setCashText(event.target.value)}
                  />
                </label>
                <BigButton
                  disabled={amount === null || save.isPending}
                  onClick={() => save.mutate(needsOpening ? 'open' : 'close')}
                >
                  {needsOpening ? 'শুরুর নগদ সেভ করুন' : 'দিন বন্ধ করুন'}
                </BigButton>
              </>
            )}
            {owner && closing && !closing.reopened && (
              <BigButton
                tone="neutral"
                disabled={save.isPending}
                onClick={() => {
                  if (window.confirm('দিনের হিসাব আবার খুলবেন?')) save.mutate('reopen');
                }}
              >
                দিন আবার খুলুন
              </BigButton>
            )}
            {save.error && <p role="alert">{save.error.message}</p>}
          </div>
          <BigButton tone="neutral" className="print:hidden" onClick={() => window.print()}>
            প্রিন্ট করুন
          </BigButton>
        </>
      )}
    </section>
  );
}
