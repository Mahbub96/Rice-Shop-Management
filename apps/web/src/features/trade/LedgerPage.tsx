import { useState } from 'react';
import { useParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { businessDate, formatBnDate, formatTaka } from '@amin/shared';
import { apiFetch } from '../../api/client';
import { BigButton } from '../../components/BigButton';

type Ledger = {
  party: { name: string };
  openingBalance: number;
  balance: number;
  entries: Array<{
    date: string;
    description: string;
    debit: number;
    credit: number;
    balance: number;
  }>;
};

export function LedgerPage({ kind }: { kind: 'buyers' | 'parties' }) {
  const { id } = useParams();
  const [to, setTo] = useState(businessDate);
  const [from, setFrom] = useState('');
  const params = new URLSearchParams({ to, ...(from ? { from } : {}) });
  const ledger = useQuery({
    queryKey: ['ledger', kind, id, from, to],
    queryFn: () => apiFetch<Ledger>('/ledgers/' + kind + '/' + id + '?' + params),
    enabled: Boolean(id && to && (!from || from <= to)),
  });
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold">{ledger.data?.party.name ?? 'লেনদেনের খাতা'}</h1>
      <div className="print:hidden flex flex-wrap gap-2">
        <label>
          শুরু{' '}
          <input
            className="min-h-11 rounded-xl border px-2"
            type="date"
            max={to}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label>
          শেষ{' '}
          <input
            className="min-h-11 rounded-xl border px-2"
            type="date"
            min={from || undefined}
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
      </div>
      {ledger.isLoading && <p>লোড হচ্ছে...</p>}
      {ledger.error && <p role="alert">{ledger.error.message}</p>}
      {ledger.data && (
        <>
          <p>শুরুর হিসাব {formatTaka(ledger.data.openingBalance)}</p>
          {ledger.data.entries.length ? (
            <div className="overflow-x-auto print:overflow-visible">
              <table className="w-full text-sm">
                <thead>
                  <tr>
                    <th>তারিখ</th>
                    <th>বিবরণ</th>
                    <th>ডেবিট</th>
                    <th>ক্রেডিট</th>
                    <th>ব্যালেন্স</th>
                  </tr>
                </thead>
                <tbody>
                  {ledger.data.entries.map((row, index) => (
                    <tr key={index} className="border-t text-center">
                      <td>{formatBnDate(row.date)}</td>
                      <td>{row.description}</td>
                      <td>{formatTaka(row.debit)}</td>
                      <td>{formatTaka(row.credit)}</td>
                      <td>{formatTaka(row.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>এই সময়ে কোনো লেনদেন নেই।</p>
          )}
          <p>শেষের হিসাব {formatTaka(ledger.data.balance)}</p>
          <BigButton type="button" className="print:hidden" onClick={() => window.print()}>
            খাতা প্রিন্ট করুন
          </BigButton>
        </>
      )}
    </section>
  );
}
