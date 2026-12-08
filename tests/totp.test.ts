import { describe, expect, it } from 'vitest';
import { generateTotp, verifyTotp } from '@/server/totp';

// RFC 6238 test secret: ASCII "12345678901234567890"
const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

describe('TOTP', () => {
  it('cocok dengan vektor RFC 6238', () => {
    expect(generateTotp(SECRET, 59_000, 30, 8)).toBe('94287082');
  });

  it('memverifikasi kode pada window ±1 langkah', () => {
    const time = 1_700_000_000_000;
    const code = generateTotp(SECRET, time);

    expect(verifyTotp(SECRET, code, time)).toBe(true);
    expect(verifyTotp(SECRET, code, time + 30_000)).toBe(true);
    expect(verifyTotp(SECRET, code, time + 120_000)).toBe(false);
  });

  it('menolak kode dengan format salah', () => {
    expect(verifyTotp(SECRET, '12345')).toBe(false);
    expect(verifyTotp(SECRET, 'abcdef')).toBe(false);
    expect(verifyTotp(SECRET, '')).toBe(false);
  });
});
