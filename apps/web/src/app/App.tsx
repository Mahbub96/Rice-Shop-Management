import { BrowserRouter, Link, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { formatBnDate, businessDate } from '@amin/shared';
import { fetchHealth } from '../api/client';
import { AuthProvider } from '../auth/AuthContext';
import { RequireAuth, RequireOwner } from '../auth/RouteGuards';
import { SettingsPage } from '../features/admin/SettingsPage';
import { UsersPage } from '../features/admin/UsersPage';
import { LoginPage } from '../features/auth/LoginPage';
import { CounterpartyPage } from '../features/counterparties/CounterpartyPage';
import { ItemsPage } from '../features/items/ItemsPage';
import { OpeningWizardPage } from '../features/opening/OpeningWizardPage';
import { StockPage } from '../features/stock/StockPage';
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
      <AuthProvider>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route
                path="/"
                element={
                  <RequireAuth>
                    <HomePage />
                  </RequireAuth>
                }
              />
              <Route
                path="/sales/new"
                element={
                  <RequireAuth>
                    <PlaceholderPage title={bn.nav.newSale} />
                  </RequireAuth>
                }
              />
              <Route
                path="/purchases/new"
                element={
                  <RequireAuth>
                    <PlaceholderPage title={bn.nav.newPurchase} />
                  </RequireAuth>
                }
              />
              <Route
                path="/payments/new"
                element={
                  <RequireAuth>
                    <PlaceholderPage title={bn.nav.payment} />
                  </RequireAuth>
                }
              />
              <Route
                path="/summary"
                element={
                  <RequireAuth>
                    <PlaceholderPage title={bn.nav.summary} />
                  </RequireAuth>
                }
              />
              <Route
                path="/dues"
                element={
                  <RequireAuth>
                    <PlaceholderPage title={bn.nav.dues} />
                  </RequireAuth>
                }
              />
              <Route
                path="/stock"
                element={
                  <RequireAuth>
                    <StockPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/returns"
                element={
                  <RequireAuth>
                    <PlaceholderPage title={bn.nav.returns} />
                  </RequireAuth>
                }
              />
              <Route
                path="/buyers"
                element={
                  <RequireAuth>
                    <CounterpartyPage kind="buyers" />
                  </RequireAuth>
                }
              />
              <Route
                path="/parties"
                element={
                  <RequireAuth>
                    <CounterpartyPage kind="parties" />
                  </RequireAuth>
                }
              />
              <Route
                path="/items"
                element={
                  <RequireAuth>
                    <ItemsPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/opening"
                element={
                  <RequireOwner>
                    <OpeningWizardPage />
                  </RequireOwner>
                }
              />
              <Route
                path="/users"
                element={
                  <RequireOwner>
                    <UsersPage />
                  </RequireOwner>
                }
              />
              <Route
                path="/settings"
                element={
                  <RequireOwner>
                    <SettingsPage />
                  </RequireOwner>
                }
              />
              <Route
                path="*"
                element={
                  <RequireAuth>
                    <HomePage />
                  </RequireAuth>
                }
              />
            </Routes>
          </Layout>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
