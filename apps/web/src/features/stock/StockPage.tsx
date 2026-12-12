import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { formatTaka, toBnDigits, type StockItemDto } from '@amin/shared';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import { bn } from '../../i18n/bn';

export function StockPage() {
  const { user } = useAuth();
  const stockQuery = useQuery({
    queryKey: ['stock'],
    queryFn: () => apiFetch<StockItemDto[]>('/stock'),
  });

  const totalBags = (stockQuery.data ?? []).reduce((sum, r) => sum + r.bags, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">{bn.stock.title}</h1>
        {user?.role === 'owner' && (
          <Link
            to="/opening"
            className="min-h-11 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold flex items-center"
          >
            {bn.stock.openingLink}
          </Link>
        )}
      </div>

      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between">
        <span className="font-semibold text-emerald-950">{bn.stock.totalBags}</span>
        <span className="text-2xl font-bold text-emerald-900">
          {toBnDigits(totalBags)} {bn.common.bag}
        </span>
      </div>

      {stockQuery.isLoading && <p className="text-stone-600">{bn.common.loading}</p>}

      <div className="space-y-2">
        {stockQuery.data?.map((row) => (
          <div
            key={row.itemId}
            className="bg-white rounded-2xl border border-stone-200 p-4 flex items-center justify-between"
          >
            <div>
              <p className="font-bold text-base">
                {row.brand} ({toBnDigits(row.bagKg)} {bn.common.kg})
              </p>
              <p className="text-xs text-stone-500">
                {formatTaka(row.sellPrice)} / {bn.common.bag}
              </p>
            </div>
            <span className="text-lg font-bold text-stone-900">
              {toBnDigits(row.bags)} {bn.common.bag}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
