import { describe, expect, it } from 'vitest';
import { resolveReportRange } from '@/server/reports';

describe('report range', () => {
  it('menghitung harian', () => {
    const range = resolveReportRange('day', '2026-11-21');
    expect(range.from).toBe('2026-11-21');
    expect(range.to).toBe('2026-11-21');
  });

  it('menghitung mingguan Senin–Minggu', () => {
    // 2026-11-21 = Sabtu
    const range = resolveReportRange('week', '2026-11-21');
    expect(range.from).toBe('2026-11-16');
    expect(range.to).toBe('2026-11-22');
  });

  it('menghitung bulanan', () => {
    const range = resolveReportRange('month', '2026-11-21');
    expect(range.from).toBe('2026-11-01');
    expect(range.to).toBe('2026-11-30');
  });

  it('menolak tanggal tidak valid', () => {
    expect(() => resolveReportRange('day', '2026-02-31')).toThrow();
  });
});
