import { BrowserRouter, Route, Routes } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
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
import { Layout } from './Layout';
import { DashboardPage } from '../features/dashboard/DashboardPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
  },
});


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
                    <DashboardPage />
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
                    <DashboardPage />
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
