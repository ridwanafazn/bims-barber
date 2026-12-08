import { describe, expect, it } from 'vitest';
import {
  homeForRole,
  normalizeStaffRole,
  roleLabel,
} from '@/server/auth/permissions';

describe('staff permissions', () => {
  it('memetakan role lama admin ke owner', () => {
    expect(normalizeStaffRole('admin')).toBe('owner');
    expect(normalizeStaffRole('owner')).toBe('owner');
    expect(normalizeStaffRole('cashier')).toBe('cashier');
    expect(normalizeStaffRole('barber')).toBe('barber');
    expect(normalizeStaffRole('unknown')).toBeNull();
  });

  it('menentukan halaman rumah per role', () => {
    expect(homeForRole('owner')).toBe('/owner');
    expect(homeForRole('cashier')).toBe('/cashier');
    expect(homeForRole('barber')).toBe('/barber');
  });

  it('memberi label yang tampil di UI', () => {
    expect(roleLabel('owner')).toBe('Owner');
    expect(roleLabel('cashier')).toBe('Kasir');
    expect(roleLabel('barber')).toBe('Barber');
  });
});
