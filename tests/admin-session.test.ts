import { describe, expect, it } from 'vitest';
import {
  createSessionToken,
  verifyAdminPassword,
  verifySessionToken,
} from '@/server/admin-session';

const secret = 'test-secret';

describe('admin session', () => {
  const now = 1_763_635_200_000;

  it('membuat dan memverifikasi token', () => {
    const token = createSessionToken(now, secret);
    expect(verifySessionToken(token, now, secret)).toBe(true);
  });

  it('menolak token kedaluwarsa', () => {
    const token = createSessionToken(now, secret, 1000);
    expect(verifySessionToken(token, now + 2000, secret)).toBe(false);
  });

  it('menolak secret atau token yang diubah', () => {
    const token = createSessionToken(now, secret);
    expect(verifySessionToken(token, now, 'secret-lain')).toBe(false);
    expect(verifySessionToken(`${token}x`, now, secret)).toBe(false);
    expect(verifySessionToken(undefined, now, secret)).toBe(false);
  });

  it('memverifikasi password tanpa membocorkan panjang', () => {
    expect(verifyAdminPassword('rahasia', 'rahasia')).toBe(true);
    expect(verifyAdminPassword('salah', 'rahasia')).toBe(false);
    expect(verifyAdminPassword('rahasia', undefined)).toBe(false);
  });
});
