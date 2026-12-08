import type { StaffSession } from './auth/session';
import {
  clearSession,
  getStaffSession,
  requireStaff,
} from './auth/session';

/** Kompatibilitas untuk halaman admin lama: inbox hanya owner & kasir. */
export async function isAdminAuthenticated(): Promise<boolean> {
  return Boolean(await getStaffSession());
}

export async function requireAdmin(): Promise<StaffSession> {
  return requireStaff(['owner', 'cashier']);
}

export async function signOut(): Promise<void> {
  await clearSession();
}
