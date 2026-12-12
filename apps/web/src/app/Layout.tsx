import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { bn } from '../i18n/bn';

const MENU_ITEMS = [
  { to: '/', label: bn.home },
  { to: '/dues', label: bn.nav.dues },
  { to: '/stock', label: bn.nav.stock },
  { to: '/returns', label: bn.nav.returns },
  { to: '/buyers', label: bn.nav.buyers },
  { to: '/parties', label: bn.nav.parties },
  { to: '/items', label: bn.nav.items },
  { to: '/settings', label: bn.nav.settings },
];

export function Layout({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-emerald-900 text-white px-4 py-3 flex items-center justify-between shadow-sm">
        <Link to="/" className="text-lg font-bold tracking-tight">
          {bn.appName}
        </Link>
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          className="px-3 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-sm font-semibold min-h-11"
          aria-expanded={menuOpen}
        >
          {bn.menu}
        </button>
      </header>

      {menuOpen && (
        <nav className="bg-emerald-950 text-white px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
          {MENU_ITEMS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMenuOpen(false)}
              className="px-3 py-2.5 rounded-lg bg-emerald-900/70 hover:bg-emerald-800 text-sm font-medium min-h-11 flex items-center"
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}

      <main className="flex-1 w-full max-w-3xl mx-auto p-4">{children}</main>
    </div>
  );
}
