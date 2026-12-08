import type { StaffRole } from './token';

export const STAFF_ROLES: StaffRole[] = ['owner', 'cashier', 'barber'];

/**
 * Enum lama masih menyimpan `admin`. Secara aplikasi, admin lama
 * diperlakukan sebagai owner agar tidak ada dua istilah.
 */
export function normalizeStaffRole(role: string): StaffRole | null {
  if (role === 'admin') return 'owner';
  if (role === 'owner' || role === 'cashier' || role === 'barber') {
    return role;
  }
  return null;
}

export function homeForRole(role: StaffRole): string {
  if (role === 'owner') return '/owner';
  if (role === 'cashier') return '/cashier';
  return '/barber';
}

export function roleLabel(role: StaffRole): string {
  if (role === 'owner') return 'Owner';
  if (role === 'cashier') return 'Kasir';
  return 'Barber';
}

export function canAccess(
  role: StaffRole,
  allowed: StaffRole[],
): boolean {
  return allowed.includes(role);
}
