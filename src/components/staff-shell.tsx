import { cookies } from 'next/headers';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Brand } from './brand';
import { LogOutIcon } from './icons';
import { DrawerClose, SidebarToggle } from './sidebar-toggle';
import { StaffNav, type StaffNavItem } from './staff-nav';
import { logoutAction } from '@/app/login/actions';
import { roleLabel } from '@/server/auth/permissions';
import type { StaffRole } from '@/server/auth/token';

function navItems(role: StaffRole): StaffNavItem[] {
  if (role === 'owner') {
    return [
      { href: '/owner', label: 'Ringkasan', icon: 'shield' },
      { href: '/owner/catalog', label: 'Katalog', icon: 'scissors' },
      { href: '/owner/blocks', label: 'Jadwal', icon: 'calendar' },
      { href: '/owner/reports', label: 'Rekap', icon: 'activity' },
      { href: '/owner/users', label: 'Tim', icon: 'user' },
      { href: '/cashier', label: 'Kasir', icon: 'calendar' },
      { href: '/security', label: 'Keamanan', icon: 'shield' },
    ];
  }

  if (role === 'cashier') {
    return [
      { href: '/cashier', label: 'Hari ini', icon: 'calendar' },
      { href: '/cashier/new', label: 'Walk-in', icon: 'user' },
      { href: '/cashier/reports', label: 'Rekap', icon: 'activity' },
      { href: '/security', label: 'Keamanan', icon: 'shield' },
    ];
  }

  return [
    { href: '/barber', label: 'Jadwal', icon: 'calendar' },
    { href: '/security', label: 'Keamanan', icon: 'shield' },
  ];
}

export async function StaffShell({
  role,
  name,
  username,
  children,
}: {
  role: StaffRole;
  name: string;
  username: string;
  children: ReactNode;
}) {
  const items = navItems(role);
  const saved = (await cookies()).get('bims_sidebar')?.value;
  const sidebar = saved === 'open' || saved === 'closed' ? saved : 'auto';

  return (
    <div className="admin-shell" data-sidebar={sidebar} data-drawer="closed">
      <aside className="admin-sidebar" id="staff-sidebar">
        <div className="admin-sidebar-top">
          <Brand tone="light" />
          <DrawerClose />
          <p className="admin-sidebar-note">{roleLabel(role)} · BIMS</p>
        </div>

        <StaffNav items={items} />

        <div className="admin-sidebar-foot">
          <Link className="admin-public-link" href="/booking">
            Booking publik
          </Link>
          <span className="agent-pill">
            <span className="status-dot is-live" aria-hidden="true" />
            {roleLabel(role)}
          </span>
          <div className="app-user">
            <strong>{name}</strong>
            <span>@{username}</span>
          </div>
          <form action={logoutAction}>
            <button
              className="admin-logout"
              type="submit"
              aria-label="Keluar"
              title="Keluar"
            >
              <LogOutIcon size={16} />
              <span className="admin-logout-label">Keluar</span>
            </button>
          </form>
        </div>
      </aside>
      <div className="admin-scrim" aria-hidden="true" />

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar-id">
            <SidebarToggle initialOpen={sidebar !== 'closed'} />
            <strong className="app-topbar-name">{name}</strong>
          </div>
          <div className="admin-top-actions">
            <Link className="admin-top-link" href="/security">
              Keamanan akun
            </Link>
            <Link className="admin-top-link" href="/booking">
              Booking publik
            </Link>
          </div>
        </header>

        <main className="app-content">{children}</main>
      </div>
    </div>
  );
}
