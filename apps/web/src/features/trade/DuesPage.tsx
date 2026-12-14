import { useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../api/client';
import { formatTaka, formatBnDate } from '@amin/shared';
export function DuesPage() {
  const [kind, setKind] = useState<'buyers' | 'parties'>('buyers');
  const q = useQuery({
    queryKey: ['dues', kind],
    queryFn: () =>
      apiFetch<
        Array<{
          buyerId?: string;
          partyId?: string;
          name: string;
          phone: string | null;
          due: number;
          oldestDate: string | null;
        }>
      >(`/dues/${kind}`),
  });
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">বাকির তালিকা</h1>
      <div className="grid grid-cols-2 gap-2">
        <button
          className={`min-h-11 rounded-xl ${kind === 'buyers' ? 'bg-emerald-700 text-white' : 'border'}`}
          onClick={() => setKind('buyers')}
        >
          ক্রেতার বাকি
        </button>
        <button
          className={`min-h-11 rounded-xl ${kind === 'parties' ? 'bg-sky-700 text-white' : 'border'}`}
          onClick={() => setKind('parties')}
        >
          পার্টির পাওনা
        </button>
      </div>
      {q.isLoading && <p>লোড হচ্ছে...</p>}
      <div className="space-y-2">
        {q.data?.map((x) => (
          <div
            key={x.buyerId ?? x.partyId}
            className="bg-white rounded-2xl border p-4 flex justify-between"
          >
            <div>
              <Link
                className="font-bold underline"
                to={'/ledgers/' + kind + '/' + (x.buyerId ?? x.partyId)}
              >
                {x.name}
              </Link>
              <div className="text-xs text-stone-500">
                {x.phone ?? ''}
                {x.oldestDate ? ` · ${formatBnDate(x.oldestDate)}` : ''}
              </div>
            </div>
            <b>{formatTaka(x.due)}</b>
          </div>
        ))}
        {q.data?.length === 0 && <p className="text-stone-500">কোনো বাকি নেই।</p>}
      </div>
    </div>
  );
}
