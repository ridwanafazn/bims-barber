import { describe, expect, it } from 'vitest';
import { canAccess, homeForRole } from '@/server/auth/permissions';

// Pola guard di halaman: kasir & owner untuk operasional, owner untuk
// katalog/tim, barber hanya agenda sendiri.
const CASHIER_AREA = ['cashier', 'owner'] as const;
const OWNER_AREA = ['owner'] as const;
const BARBER_AREA = ['barber'] as const;

describe('akses per peran', () => {
  it('kasir dan owner boleh area operasional; barber tidak', () => {
    expect(canAccess('cashier', [...CASHIER_AREA])).toBe(true);
    expect(canAccess('owner', [...CASHIER_AREA])).toBe(true);
    expect(canAccess('barber', [...CASHIER_AREA])).toBe(false);
  });

  it('hanya owner boleh katalog, tim, dan blokir', () => {
    expect(canAccess('owner', [...OWNER_AREA])).toBe(true);
    expect(canAccess('cashier', [...OWNER_AREA])).toBe(false);
    expect(canAccess('barber', [...OWNER_AREA])).toBe(false);
  });

  it('hanya barber boleh agenda barber', () => {
    expect(canAccess('barber', [...BARBER_AREA])).toBe(true);
    expect(canAccess('cashier', [...BARBER_AREA])).toBe(false);
  });

  it('setiap peran punya halaman rumah berbeda', () => {
    const homes = new Set(
      (['owner', 'cashier', 'barber'] as const).map(homeForRole),
    );
    expect(homes.size).toBe(3);
  });
});
