import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ROLE_LABELS } from '@amin/shared';
import { useAuth } from '../auth/AuthContext';
import { ChangePasswordModal } from '../features/auth/ChangePasswordModal';
import { bn } from '../i18n/bn';

interface MenuItem {
  to: string;
  label: string;
  ownerOnly?: boolean;
}

const MENU_ITEMS: MenuItem[] = [
  { to: '/', label: bn.home },
  { to: '/dues', label: bn.nav.dues },
  { to: '/stock', label: bn.nav.stock },
  { to: '/returns', label: bn.nav.returns },
  { to: '/buyers', label: bn.nav.buyers },
  { to: '/parties', label: bn.nav.parties },
  { to: '/items', label: bn.nav.items },
  { to: '/opening', label: bn.nav.opening, ownerOnly: true },
  { to: '/users', label: bn.nav.users, ownerOnly: true },
  { to: '/settings', label: bn.nav.settings, ownerOnly: true },
  { to: '/profit', label: bn.nav.profit, ownerOnly: true },
];

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);

  const visibleItems = MENU_ITEMS.filter(
    (item) => !item.ownerOnly || user?.role === 'owner',
  );

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-emerald-900 text-white px-4 py-3 flex items-center justify-between shadow-sm">
        <Link to="/" className="text-lg font-bold tracking-tight">
          {bn.appName}
        </Link>

        {user && (
          <div className="flex items-center gap-2">
            <span className="hidden sm:inline text-xs bg-emerald-800 px-2.5 py-1 rounded-full">
              {user.name} ({ROLE_LABELS[user.role]})
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              className="px-3 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-sm font-semibold min-h-11"
              aria-expanded={menuOpen}
            >
              {bn.menu}
            </button>
          </div>
        )}
      </header>

      {user && menuOpen && (
        <nav className="bg-emerald-950 text-white px-4 py-3 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {visibleItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMenuOpen(false)}
                className="px-3 py-2.5 rounded-lg bg-emerald-900/70 hover:bg-emerald-800 text-sm font-medium min-h-11 flex items-center"
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-emerald-900">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setPasswordOpen(true);
              }}
              className="px-3 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-xs font-medium min-h-11"
            >
              {bn.auth.changePassword}
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                void logout();
              }}
              className="px-3 py-2 rounded-lg bg-rose-900/80 hover:bg-rose-800 text-xs font-medium min-h-11"
            >
              {bn.auth.logout}
            </button>
          </div>
        </nav>
      )}

      <main className="flex-1 w-full max-w-3xl mx-auto p-4">{children}</main>

      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}
