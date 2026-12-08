import { describe, expect, it } from 'vitest';
import {
  effectivePrice,
  promoActive,
  promoWindowLabel,
  servicePriceLabel,
} from '@/lib/pricing';

const service = {
  price: 80_000,
  promoPrice: 50_000,
  promoDays: [1, 2, 3, 4],
  promoStartTime: '09:00',
  promoEndTime: '14:00',
};

describe('promo pricing', () => {
  it('memakai harga promo di hari dan jam yang tepat', () => {
    // 2026-11-23 = Senin
    expect(promoActive(service, '2026-11-23', 10 * 60)).toBe(true);
    expect(effectivePrice(service, '2026-11-23', 10 * 60)).toBe(50_000);
  });

  it('kembali ke harga normal di luar hari/jam promo', () => {
    expect(promoActive(service, '2026-11-23', 15 * 60)).toBe(false);
    expect(effectivePrice(service, '2026-11-23', 15 * 60)).toBe(80_000);
    // 2026-11-22 = Minggu
    expect(promoActive(service, '2026-11-22', 10 * 60)).toBe(false);
  });

  it('menampilkan label promo', () => {
    const label = promoWindowLabel(service);
    expect(label).toContain('Sen, Sel, Rab, Kam');
    expect(label).toContain('09.00–14.00');
  });

  it('menampilkan harga dasar + promo saat belum pilih slot', () => {
    expect(servicePriceLabel(service)).toContain('Rp 80.000');
    expect(servicePriceLabel(service)).toContain('Rp 50.000');
  });
});
