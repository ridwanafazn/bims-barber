'use client';

import { useEffect, useState } from 'react';
import { SidebarIcon } from './icons';

// Pilihan disimpan di cookie 'bims_sidebar' supaya server langsung
// menggambar menu pada keadaan yang benar (tanpa kedip).
function isOpen(shell: HTMLElement | null): boolean {
  const mode = shell?.dataset.sidebar;
  if (mode === 'open') return true;
  if (mode === 'closed') return false;
  return !window.matchMedia('(max-width: 920px)').matches;
}

export function SidebarToggle({ initialOpen }: { initialOpen: boolean }) {
  const [open, setOpen] = useState(initialOpen);

  // Mode 'auto' (belum memilih): di layar kecil menu mulai tertutup.
  useEffect(() => {
    setOpen(isOpen(document.querySelector<HTMLElement>('.admin-shell')));
  }, []);

  function toggle() {
    const shell = document.querySelector<HTMLElement>('.admin-shell');
    if (!shell) return;
    const next = isOpen(shell) ? 'closed' : 'open';
    shell.dataset.sidebar = next;
    setOpen(next === 'open');
    document.cookie = `bims_sidebar=${next}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <button
      type="button"
      className="sidebar-toggle"
      onClick={toggle}
      aria-expanded={open}
      aria-controls="staff-sidebar"
      aria-label={open ? 'Tutup menu samping' : 'Buka menu samping'}
      title={open ? 'Tutup menu' : 'Buka menu'}
    >
      <SidebarIcon size={18} />
    </button>
  );
}
