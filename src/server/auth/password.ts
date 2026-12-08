import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'node:crypto';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;
const MAX_MEM = 128 * 1024 * 1024;

/**
 * Format: scrypt$N$r$p$saltHex$hashHex
 * Tidak memakai dependency eksternal; cukup untuk staff & customer.
 */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: MAX_MEM,
  }).toString('hex');

  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${hash}`;
}

export function verifyPassword(
  password: string,
  stored: string | null | undefined,
): boolean {
  if (!stored) return false;

  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;

  const n = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = parts[4];
  const expected = parts[5];

  if (
    !Number.isInteger(n) ||
    !Number.isInteger(r) ||
    !Number.isInteger(p) ||
    !salt ||
    !expected
  ) {
    return false;
  }

  try {
    const actual = scryptSync(password, salt, expected.length / 2, {
      N: n,
      r,
      p,
      maxmem: MAX_MEM,
    });
    const expectedBuffer = Buffer.from(expected, 'hex');
    if (actual.length !== expectedBuffer.length) return false;
    return timingSafeEqual(actual, expectedBuffer);
  } catch {
    return false;
  }
}

/** Hash dummy untuk menyamakan waktu respons saat user tidak ditemukan. */
export const DUMMY_PASSWORD_HASH = hashPassword(
  'bims-dummy-password-not-used-123',
);

export type PasswordPolicy = 'staff' | 'customer';

export function passwordError(
  password: string,
  policy: PasswordPolicy,
): string | null {
  const min = policy === 'staff' ? 10 : 8;
  if (password.length < min) {
    return `Password minimal ${min} karakter.`;
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password harus berisi huruf dan angka.';
  }
  return null;
}
