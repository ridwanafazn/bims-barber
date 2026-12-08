import { describe, expect, it } from 'vitest';
import {
  hashPassword,
  passwordError,
  verifyPassword,
} from '@/server/auth/password';

describe('password hashing', () => {
  it('menerima password yang benar dan menolak yang salah', () => {
    const stored = hashPassword('rahasia123');
    expect(stored.startsWith('scrypt$')).toBe(true);
    expect(verifyPassword('rahasia123', stored)).toBe(true);
    expect(verifyPassword('rahasia124', stored)).toBe(false);
  });

  it('menolak hash kosong atau rusak', () => {
    expect(verifyPassword('apa saja', null)).toBe(false);
    expect(verifyPassword('apa saja', 'bukan-hash')).toBe(false);
    expect(verifyPassword('apa saja', 'scrypt$x$y$z$salt$hash')).toBe(false);
  });

  it('menegakkan policy staff dan customer', () => {
    expect(passwordError('pendek', 'customer')).not.toBeNull();
    expect(passwordError('tanpaangka', 'customer')).not.toBeNull();
    expect(passwordError('hanya123', 'customer')).toBeNull();
    expect(passwordError('hanya123', 'staff')).not.toBeNull();
    expect(passwordError('stafaman123', 'staff')).toBeNull();
  });
});
