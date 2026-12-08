'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { CloseIcon, MenuIcon } from './icons';

export type MenuLink = { href: string; label: string; current?: boolean };

// Menu hamburger untuk layar kecil (<= 760px). Di layar lebar disembunyikan
// lewat CSS dan navigasi biasa yang tampil. Menutup lewat: pilih tautan,
// Escape, ketuk di luar menu, atau pindah halaman.
export function MobileMenu({
  links,
  variant,
}: {
  links: MenuLink[];
  variant: 'float' | 'bar';
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      setOpen(false);
      buttonRef.current?.focus();
    }
    function onPointer(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [open]);

  return (
    <div
      className={`menu menu-${variant}`}
      data-open={open ? 'true' : 'false'}
      ref={rootRef}
    >
      <button
        ref={buttonRef}
        type="button"
        className="menu-btn"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? 'Tutup menu' : 'Buka menu'}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? <CloseIcon size={22} /> : <MenuIcon size={22} />}
      </button>
      <nav id={panelId} className="menu-panel" aria-label="Menu">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={link.current ? 'page' : undefined}
            onClick={() => setOpen(false)}
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
