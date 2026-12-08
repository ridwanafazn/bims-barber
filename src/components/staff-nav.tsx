'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ActivityIcon,
  CalendarIcon,
  ScissorsIcon,
  ShieldIcon,
  UserIcon,
} from './icons';

const ICONS = {
  shield: ShieldIcon,
  scissors: ScissorsIcon,
  calendar: CalendarIcon,
  activity: ActivityIcon,
  user: UserIcon,
} as const;

export type StaffNavIcon = keyof typeof ICONS;
export type StaffNavItem = { href: string; label: string; icon: StaffNavIcon };

// Tautan aktif = href terpanjang yang cocok dengan alamat saat ini.
function activeHref(pathname: string, items: StaffNavItem[]): string | null {
  let best: string | null = null;
  for (const { href } of items) {
    const hit = pathname === href || pathname.startsWith(`${href}/`);
    if (hit && (!best || href.length > best.length)) best = href;
  }
  return best;
}

export function StaffNav({ items }: { items: StaffNavItem[] }) {
  const pathname = usePathname();
  const current = activeHref(pathname, items);

  return (
    <nav className="admin-nav" id="staff-nav" aria-label="Navigasi staf">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = item.href === current;
        return (
          <Link
            className={`admin-nav-link${active ? ' is-active' : ''}`}
            href={item.href}
            key={item.href}
            title={item.label}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={18} />
            <span className="admin-nav-label">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
