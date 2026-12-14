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
import { TradePage } from '../features/trade/TradePage';
import { ReceiptPage } from '../features/trade/ReceiptPage';
import { DuesPage } from '../features/trade/DuesPage';
import { LedgerPage } from '../features/trade/LedgerPage';
import { SummaryPage } from '../features/closing/SummaryPage';
import { ReturnPage } from '../features/trade/ReturnPage';
import { ProfitPage } from '../features/reports/ProfitPage';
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
                    <TradePage kind="sale" />
                  </RequireAuth>
                }
              />
              <Route path="/sales/:id/receipt" element={<RequireAuth><ReceiptPage /></RequireAuth>} />
              <Route
                path="/purchases/new"
                element={
                  <RequireAuth>
                    <TradePage kind="purchase" />
                  </RequireAuth>
                }
              />
              <Route
                path="/payments/new"
                element={
                  <RequireAuth>
                    <TradePage kind="payment" />
                  </RequireAuth>
                }
              />
              <Route
                path="/summary"
                element={
                  <RequireAuth>
                    <SummaryPage />
                  </RequireAuth>
                }
              />
              <Route
                path="/dues"
                element={
                  <RequireAuth>
                    <DuesPage />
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
                    <ReturnPage />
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
              <Route path="/profit" element={<RequireOwner><ProfitPage /></RequireOwner>} />
              <Route path="/ledgers/buyers/:id" element={<RequireAuth><LedgerPage kind="buyers" /></RequireAuth>} />
              <Route path="/ledgers/parties/:id" element={<RequireAuth><LedgerPage kind="parties" /></RequireAuth>} />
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
