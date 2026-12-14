import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { Link } from 'react-router';
import {
  businessDate,
  formatBnDate,
  formatBnNumber,
  formatTaka,
  type StockItemDto,
} from '@amin/shared';
import type { ReactNode } from 'react';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import './dashboard.css';

type Summary = {
  totalSales: number;
  cashIn: number;
  cashOut: number;
  stockBags: number;
  hasOpeningCash: boolean;
  closing: null | { reopened: boolean; reviewRequired: boolean; difference: number };
};
type Due = { due: number };
type DaySales = { date: string; amount: number };
type SalesOverview = {
  days: DaySales[];
  recent: Array<DaySales & { id: string; receiptNo: string | null; buyer: string | null }>;
};
const money = (amount: number) => formatTaka(amount, { withUnit: false });

function useDashboardData<T>(path: string, enabled = true) {
  return useQuery({
    queryKey: ['dashboard', path],
    queryFn: () => apiFetch<T>(path),
    enabled,
    staleTime: 0,
  });
}

function QueryContent<T>({
  query,
  children,
}: {
  query: UseQueryResult<T>;
  children: (data: T) => ReactNode;
}) {
  if (query.isError)
    return (
      <div className="dashboard-feedback" role="alert">
        <span>তথ্য লোড করা যায়নি।</span>
        <button type="button" onClick={() => void query.refetch()}>
          আবার চেষ্টা করুন
        </button>
      </div>
    );
  if (query.data === undefined)
    return (
      <p className="dashboard-feedback" role="status">
        লোড হচ্ছে…
      </p>
    );
  return children(query.data);
}

function Money({ value }: { value: number }) {
  return (
    <>
      {money(value)} <span className="dashboard-unit">টাকা</span>
    </>
  );
}

function ClosingStatus({ data }: { data: Summary }) {
  const status = data.closing?.reopened
    ? 'আবার খোলা হয়েছে'
    : data.closing?.reviewRequired
      ? 'যাচাই বাকি'
      : data.closing
        ? 'হিসাব বন্ধ'
        : data.hasOpeningCash
          ? 'হিসাব খোলা'
          : 'শুরুর নগদ বাকি';
  return (
    <span
      className={
        data.closing && !data.closing.reopened && !data.closing.reviewRequired
          ? 'closing-indicator is-closed'
          : 'closing-indicator'
      }
    >
      {status}
    </span>
  );
}

function SalesChart({ days }: { days: DaySales[] }) {
  const highest = Math.max(0, ...days.map((day) => day.amount));
  const total = days.reduce((sum, day) => sum + day.amount, 0);
  return (
    <figure className="dashboard-figure">
      <figcaption>
        <strong>
          <Money value={total} />
        </strong>
        <span>সাত দিনের মোট বিক্রি</span>
      </figcaption>
      {highest === 0 && <p className="dashboard-empty">এই সাত দিনে কোনো বিক্রি হয়নি।</p>}
      <ol className="sales-chart" aria-label="দিন অনুযায়ী বিক্রির পরিমাণ">
        {days.map((day, index) => (
          <li
            key={day.date}
            className={index === days.length - 1 ? 'is-today' : undefined}
            aria-label={formatBnDate(day.date) + ' · ' + formatTaka(day.amount)}
          >
            <div className="sales-chart-track">
              {day.amount > 0 && (
                <div
                  className="sales-chart-bar"
                  style={{ height: (day.amount / highest) * 100 + '%' }}
                />
              )}
            </div>
            <span>{formatBnNumber(Number(day.date.slice(-2)))}</span>
            <small>{money(day.amount)}</small>
          </li>
        ))}
      </ol>
    </figure>
  );
}

export function DashboardPage() {
  const date = businessDate();
  const { user } = useAuth();
  const owner = user?.role === 'owner';
  const summary = useDashboardData<Summary>('/summary/daily?date=' + date);
  const buyers = useDashboardData<Due[]>('/dues/buyers');
  const suppliers = useDashboardData<Due[]>('/dues/parties');
  const stock = useDashboardData<StockItemDto[]>('/stock');
  const sales = useDashboardData<SalesOverview>('/sales/overview');
  const profit = useDashboardData<{ total: { profit: number } }>(
    '/reports/profit?from=' + date + '&to=' + date,
    owner,
  );
  const totalDue = (rows: Due[]) => rows.reduce((sum, row) => sum + row.due, 0);

  return (
    <section className="business-dashboard">
      <div className="dashboard-heading">
        <div>
          <h1>দোকানের একনজর</h1>
          <p>{formatBnDate(date)}</p>
        </div>
        <div className="dashboard-actions">
          <Link to="/payments/new">বাকি আদায়</Link>
          <Link to="/purchases/new">নতুন কেনা</Link>
          <Link to="/sales/new" className="dashboard-action-primary">
            নতুন বিক্রি
          </Link>
        </div>
      </div>

      <dl className="dashboard-metrics">
        <div>
          <dt>আজকের বিক্রি</dt>
          <dd>
            <QueryContent query={summary}>
              {(data) => <Money value={data.totalSales} />}
            </QueryContent>
          </dd>
        </div>
        <div>
          <dt>ক্রেতার মোট বাকি</dt>
          <dd>
            <QueryContent query={buyers}>{(rows) => <Money value={totalDue(rows)} />}</QueryContent>
          </dd>
        </div>
        <div>
          <dt>পার্টির মোট পাওনা</dt>
          <dd>
            <QueryContent query={suppliers}>
              {(rows) => <Money value={totalDue(rows)} />}
            </QueryContent>
          </dd>
        </div>
        <div>
          <dt>মোট স্টক</dt>
          <dd>
            <QueryContent query={stock}>
              {(items) => (
                <>
                  {formatBnNumber(items.reduce((sum, item) => sum + item.bags, 0))}{' '}
                  <span className="dashboard-unit">বস্তা</span>
                </>
              )}
            </QueryContent>
          </dd>
        </div>
      </dl>

      <div className="dashboard-columns">
        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <h2>গত সাত দিনের বিক্রি</h2>
          </div>
          <QueryContent query={sales}>{(data) => <SalesChart days={data.days} />}</QueryContent>
        </section>
        <section className="dashboard-panel dashboard-cash">
          <div className="dashboard-panel-heading">
            <h2>আজকের নগদ</h2>
            <Link to="/summary">দৈনিক হিসাব</Link>
          </div>
          <QueryContent query={summary}>
            {(data) => (
              <>
                <dl className="dashboard-rows">
                  <div>
                    <dt>নগদ এসেছে</dt>
                    <dd>{formatTaka(data.cashIn)}</dd>
                  </div>
                  <div>
                    <dt>নগদ গেছে</dt>
                    <dd>{formatTaka(data.cashOut)}</dd>
                  </div>
                  <div>
                    <dt>নিট নগদ চলাচল</dt>
                    <dd>{formatTaka(data.cashIn - data.cashOut)}</dd>
                  </div>
                  <div>
                    <dt>ক্যাশ বন্ধ</dt>
                    <dd>
                      <ClosingStatus data={data} />
                    </dd>
                  </div>
                  {data.closing && !data.closing.reopened && !data.closing.reviewRequired && (
                    <div>
                      <dt>গোনা নগদের পার্থক্য</dt>
                      <dd>{formatTaka(data.closing.difference)}</dd>
                    </div>
                  )}
                </dl>
              </>
            )}
          </QueryContent>
          {owner && (
            <div className="dashboard-profit">
              <Link to="/profit">আজকের লাভ–ক্ষতি</Link>
              <QueryContent query={profit}>
                {(data) => (
                  <strong className={data.total.profit < 0 ? 'is-loss' : ''}>
                    {formatTaka(data.total.profit)}
                  </strong>
                )}
              </QueryContent>
            </div>
          )}
        </section>

        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <h2>সাম্প্রতিক বিক্রি</h2>
          </div>
          <QueryContent query={sales}>
            {(data) =>
              data.recent.length ? (
                <ul className="dashboard-list">
                  {data.recent.map((row) => (
                    <li key={row.id}>
                      <Link to={'/sales/' + row.id + '/receipt'}>
                        <span>
                          <strong>{row.buyer ?? 'ওয়াক-ইন'}</strong>
                          <small>
                            {row.receiptNo} · {formatBnDate(row.date)}
                          </small>
                        </span>
                        <b>{formatTaka(row.amount)}</b>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="dashboard-empty">এই সাত দিনে কোনো রশিদ নেই।</p>
              )
            }
          </QueryContent>
        </section>
        <section className="dashboard-panel">
          <div className="dashboard-panel-heading">
            <h2>চালের স্টক</h2>
            <Link to="/stock">পুরো স্টক</Link>
          </div>
          <QueryContent query={stock}>
            {(items) =>
              items.length ? (
                <ul className="dashboard-list">
                  {[...items]
                    .sort((a, b) => a.bags - b.bags)
                    .slice(0, 5)
                    .map((item) => (
                      <li className="dashboard-stock-row" key={item.itemId}>
                        <span>
                          <strong>{item.brand}</strong>
                          <small>{formatBnNumber(item.bagKg)} কেজি</small>
                        </span>
                        <b>{formatBnNumber(item.bags)} বস্তা</b>
                      </li>
                    ))}
                </ul>
              ) : (
                <p className="dashboard-empty">এখনও কোনো চাল যোগ করা হয়নি।</p>
              )
            }
          </QueryContent>
        </section>
      </div>
    </section>
  );
}
