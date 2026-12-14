import { useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { ROLE_LABELS } from '@amin/shared';
import { useAuth } from '../auth/AuthContext';
import { ChangePasswordModal } from '../features/auth/ChangePasswordModal';
import { bn } from '../i18n/bn';

const daily = [
  ['/', 'ড্যাশবোর্ড'],
  ['/sales/new', bn.nav.newSale],
  ['/purchases/new', bn.nav.newPurchase],
  ['/payments/new', bn.nav.payment],
  ['/returns', bn.nav.returns],
  ['/summary', 'দৈনিক হিসাব'],
] as const;
const records = [
  ['/dues', bn.nav.dues],
  ['/stock', bn.nav.stock],
  ['/buyers', bn.nav.buyers],
  ['/parties', bn.nav.parties],
  ['/items', bn.nav.items],
] as const;
const owner = [
  ['/profit', bn.nav.profit],
  ['/opening', bn.nav.opening],
  ['/users', bn.nav.users],
  ['/settings', bn.nav.settings],
] as const;

export function Layout({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (!user || pathname === '/login') return <main className="guest-workspace">{children}</main>;

  return <Workspace pathname={pathname}>{children}</Workspace>;
}

function Workspace({ children, pathname }: { children: ReactNode; pathname: string }) {
  const { user, logout } = useAuth();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menuOpen = menuPath === pathname;
  const [passwordOpen, setPasswordOpen] = useState(false);
  const groups = [
    { label: 'দৈনন্দিন কাজ', links: daily },
    { label: 'রেকর্ড', links: records },
    ...(user?.role === 'owner' ? [{ label: 'পরিচালনা', links: owner }] : []),
  ];

  return (
    <div className="shop-workspace">
      <header className="shop-topbar">
        <Link to="/" className="shop-brand" onClick={() => setMenuPath(null)}>
          <span className="shop-brand-mark" aria-hidden="true">
            আ
          </span>
          {bn.appName}
        </Link>
        <div className="shop-account">
          <span className="shop-account-name">
            {user?.name}
            <small>{user && ROLE_LABELS[user.role]}</small>
          </span>
          <button
            type="button"
            className="shop-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="shop-navigation"
            onClick={() => setMenuPath(menuOpen ? null : pathname)}
          >
            {menuOpen ? 'মেনু বন্ধ করুন' : bn.menu}
          </button>
        </div>
      </header>
      <div className="shop-body">
        <aside id="shop-navigation" className={menuOpen ? 'shop-sidebar is-open' : 'shop-sidebar'}>
          <nav aria-label="প্রধান মেনু">
            {groups.map((group) => (
              <div className="shop-nav-group" key={group.label}>
                <p>{group.label}</p>
                {group.links.map(([to, label]) => (
                  <NavLink key={to} to={to} end={to === '/'} onClick={() => setMenuPath(null)}>
                    {label}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
          <div className="shop-account-actions">
            <button type="button" onClick={() => setPasswordOpen(true)}>
              {bn.auth.changePassword}
            </button>
            <button type="button" onClick={() => void logout()}>
              {bn.auth.logout}
            </button>
          </div>
        </aside>
        <main className="shop-main" key={pathname} tabIndex={0}>
          {children}
        </main>
      </div>
      <ChangePasswordModal open={passwordOpen} onClose={() => setPasswordOpen(false)} />
    </div>
  );
}
