import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { formatBnDate, businessDate } from '@amin/shared';
import { fetchHealth } from '../api/client';
import { bn } from '../i18n/bn';
import { Layout } from './Layout';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
});

const HOME_ACTIONS = [
  { to: '/sales/new', label: bn.nav.newSale, tone: 'bg-emerald-700 hover:bg-emerald-800 text-white' },
  { to: '/purchases/new', label: bn.nav.newPurchase, tone: 'bg-sky-700 hover:bg-sky-800 text-white' },
  { to: '/payments/new', label: bn.nav.payment, tone: 'bg-amber-600 hover:bg-amber-700 text-white' },
  { to: '/summary', label: bn.nav.summary, tone: 'bg-stone-800 hover:bg-stone-900 text-white' },
];

function HomePage() {
  const health = useQuery({ queryKey: ['health'], queryFn: fetchHealth });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between text-sm text-stone-600">
        <span>{formatBnDate(businessDate())}</span>
        <span>
          {health.isLoading
            ? bn.status.loading
            : health.data?.status === 'ok'
              ? bn.status.serverOk
              : bn.status.serverDown}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {HOME_ACTIONS.map((action) => (
          <Link
            key={action.to}
            to={action.to}
            className={`${action.tone} rounded-2xl p-6 text-xl font-bold text-center shadow-sm transition min-h-24 flex items-center justify-center`}
          >
            {action.label}
          </Link>
        ))}
      </div>

      <p className="text-xs text-stone-500 text-center">{bn.placeholder.phaseNotice}</p>
    </div>
  );
}

function PlaceholderPage({ title }: { title: string }) {
  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-3">
      <h1 className="text-xl font-bold">{title}</h1>
      <p className="text-sm text-stone-600">{bn.placeholder.phaseNotice}</p>
      <Link to="/" className="inline-block text-sm font-semibold text-emerald-800 underline">
        {bn.home}
      </Link>
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/sales/new" element={<PlaceholderPage title={bn.nav.newSale} />} />
            <Route path="/purchases/new" element={<PlaceholderPage title={bn.nav.newPurchase} />} />
            <Route path="/payments/new" element={<PlaceholderPage title={bn.nav.payment} />} />
            <Route path="/summary" element={<PlaceholderPage title={bn.nav.summary} />} />
            <Route path="/dues" element={<PlaceholderPage title={bn.nav.dues} />} />
            <Route path="/stock" element={<PlaceholderPage title={bn.nav.stock} />} />
            <Route path="/returns" element={<PlaceholderPage title={bn.nav.returns} />} />
            <Route path="/buyers" element={<PlaceholderPage title={bn.nav.buyers} />} />
            <Route path="/parties" element={<PlaceholderPage title={bn.nav.parties} />} />
            <Route path="/items" element={<PlaceholderPage title={bn.nav.items} />} />
            <Route path="/settings" element={<PlaceholderPage title={bn.nav.settings} />} />
            <Route path="*" element={<PlaceholderPage title={bn.home} />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
