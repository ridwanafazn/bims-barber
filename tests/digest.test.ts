import { describe, expect, it } from 'vitest';
import { buildDigestText } from '@/server/reports/digest';
import type { ReportData } from '@/server/reports';

const report: ReportData = {
  range: { period: 'day', from: '2026-11-21', to: '2026-11-21', label: 'Sabtu' },
  bookings: {
    total: 10,
    pending: 1,
    confirmed: 2,
    completed: 6,
    cancelled: 0,
    noShow: 1,
    walkin: 3,
    web: 5,
    whatsapp: 2,
    admin: 0,
  },
  revenue: {
    net: 500_000,
    cash: 400_000,
    qris: 100_000,
    refunded: 0,
    averageTicket: 83_333,
    commission: 75_000,
  },
  customers: { newCount: 3, repeatCount: 7 },
  serviceMix: [{ name: 'Cukur Saja', count: 8, revenue: 400_000 }],
  barbers: [
    {
      name: 'Alin',
      bookings: 5,
      completed: 4,
      revenue: 300_000,
      commission: 45_000,
    },
  ],
  cash: { expected: 400_000, counted: 400_000, variance: 0, closedDays: 1 },
};

describe('report digest', () => {
  it('memuat angka utama dan barber', () => {
    const text = buildDigestText(report);
    expect(text).toContain('REKAP BIMS');
    expect(text).toContain('Rp 500.000');
    expect(text).toContain('Alin');
    expect(text).toContain('Rp 45.000');
  });
});
