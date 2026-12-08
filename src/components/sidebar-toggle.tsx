'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { CloseIcon, MenuIcon, SidebarIcon } from './icons';

const MOBILE = '(max-width: 920px)';
const CLOSE_EVENT = 'bims:drawer-close';

function shellEl(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.admin-shell');
}

// Desktop: menu samping bisa diciutkan; pilihan disimpan di cookie
// 'bims_sidebar' supaya server langsung menggambar keadaan yang benar.
// Mobile (<= 920px): menu menjadi laci yang dibuka tombol hamburger;
// keadaannya tidak disimpan dan selalu mulai tertutup.
function desktopOpen(shell: HTMLElement | null): boolean {
  return shell?.dataset.sidebar !== 'closed';
}

export function SidebarToggle({ initialOpen }: { initialOpen: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const [drawer, setDrawer] = useState(false);
  const [mobile, setMobile] = useState(false);
  const pathname = usePathname();

  const closeDrawer = useCallback(() => {
    const shell = shellEl();
    if (shell) shell.dataset.drawer = 'closed';
    setDrawer(false);
  }, []);

  useEffect(() => {
    const query = window.matchMedia(MOBILE);
    const sync = () => {
      setMobile(query.matches);
      if (!query.matches) closeDrawer();
    };
    sync();
    setOpen(desktopOpen(shellEl()));
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, [closeDrawer]);

  // Pindah halaman menutup laci.
  useEffect(() => {
    closeDrawer();
  }, [pathname, closeDrawer]);

  // Laci terbuka: Esc, ketuk scrim, pilih tautan, atau tombol tutup.
  useEffect(() => {
    if (!drawer) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') closeDrawer();
    }
    function onClick(event: MouseEvent) {
      const target = event.target as HTMLElement;
      if (target.closest('.admin-scrim, .admin-sidebar a')) closeDrawer();
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick);
    window.addEventListener(CLOSE_EVENT, closeDrawer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onClick);
      window.removeEventListener(CLOSE_EVENT, closeDrawer);
    };
  }, [drawer, closeDrawer]);

  function toggle() {
    const shell = shellEl();
    if (!shell) return;
    if (window.matchMedia(MOBILE).matches) {
      const next = shell.dataset.drawer === 'open' ? 'closed' : 'open';
      shell.dataset.drawer = next;
      setDrawer(next === 'open');
      return;
    }
    const next = desktopOpen(shell) ? 'closed' : 'open';
    shell.dataset.sidebar = next;
    setOpen(next === 'open');
    document.cookie = `bims_sidebar=${next}; path=/; max-age=31536000; samesite=lax`;
  }

  const expanded = mobile ? drawer : open;
  const label = mobile
    ? drawer
      ? 'Tutup menu'
      : 'Buka menu'
    : open
      ? 'Tutup menu samping'
      : 'Buka menu samping';

  return (
    <button
      type="button"
      className="sidebar-toggle"
      onClick={toggle}
      aria-expanded={expanded}
      aria-controls="staff-sidebar"
      aria-label={label}
      title={label}
    >
      <SidebarIcon className="icon-desktop" size={18} />
      <MenuIcon className="icon-mobile" size={22} />
    </button>
  );
}

// Tombol tutup di dalam laci (hanya tampil di mobile lewat CSS).
export function DrawerClose() {
  return (
    <button
      type="button"
      className="drawer-close"
      aria-label="Tutup menu"
      onClick={() => window.dispatchEvent(new Event(CLOSE_EVENT))}
    >
      <CloseIcon size={20} />
    </button>
  );
}
