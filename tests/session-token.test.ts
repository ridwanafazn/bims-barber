import { describe, expect, it } from 'vitest';
import {
  createSessionToken,
  verifySessionToken,
} from '@/server/auth/token';

const secret = 'test-secret-yang-cukup-panjang';

describe('session token', () => {
  it('membuat dan memverifikasi staff session', () => {
    const token = createSessionToken(
      {
        v: 1,
        kind: 'staff',
        sub: 'user-1',
        role: 'owner',
        exp: Date.now() + 60_000,
      },
      secret,
    );

    const payload = verifySessionToken(token, secret);
    expect(payload?.kind).toBe('staff');
    expect(payload?.sub).toBe('user-1');
    expect(payload?.role).toBe('owner');
  });

  it('menolak signature yang diubah', () => {
    const token = createSessionToken(
      {
        v: 1,
        kind: 'customer',
        sub: 'cust-1',
        exp: Date.now() + 60_000,
      },
      secret,
    );
    const tampered = `${token.slice(0, -1)}x`;
    expect(verifySessionToken(tampered, secret)).toBeNull();
  });

  it('menolak token kedaluwarsa', () => {
    const token = createSessionToken(
      {
        v: 1,
        kind: 'customer',
        sub: 'cust-1',
        exp: Date.now() - 1,
      },
      secret,
    );
    expect(verifySessionToken(token, secret)).toBeNull();
  });

  it('menolak role staff yang tidak dikenal', () => {
    const token = createSessionToken(
      {
        v: 1,
        kind: 'staff',
        sub: 'user-1',
        role: 'superadmin' as never,
        exp: Date.now() + 60_000,
      },
      secret,
    );
    expect(verifySessionToken(token, secret)).toBeNull();
  });
});
