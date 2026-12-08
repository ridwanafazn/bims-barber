import { describe, expect, it } from 'vitest';
import { commissionFor } from '@/lib/commission';

describe('commission', () => {
  it('menghitung persen', () => {
    expect(
      commissionFor(100_000, {
        commissionType: 'percent',
        commissionValue: 30,
      }),
    ).toBe(30_000);
  });

  it('menghitung nominal tetap', () => {
    expect(
      commissionFor(100_000, {
        commissionType: 'flat',
        commissionValue: 15_000,
      }),
    ).toBe(15_000);
  });

  it('kembali 0 jika tidak diatur', () => {
    expect(
      commissionFor(100_000, {
        commissionType: null,
        commissionValue: null,
      }),
    ).toBe(0);
  });
});
