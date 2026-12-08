import { describe, expect, it } from 'vitest';
import {
  addDaysToDateKey,
  dayOfWeekFromDateKey,
  formatDateKeyId,
  isValidDateKey,
  minutesToTimeString,
  timeStringToMinutes,
  toDateKey,
  zonedDateTimeToUtc,
} from '@/lib/time';

describe('time', () => {
  it('menghitung tanggal lokal Jakarta dari instant UTC', () => {
    expect(toDateKey(new Date('2026-11-20T17:30:00Z'))).toBe('2026-11-21');
    expect(toDateKey(new Date('2026-11-20T16:59:00Z'))).toBe('2026-11-20');
  });

  it('mengonversi jam lokal ke UTC dengan offset +7', () => {
    const utc = zonedDateTimeToUtc('2026-11-21', 9 * 60);
    expect(utc.toISOString()).toBe('2026-11-21T02:00:00.000Z');

    const evening = zonedDateTimeToUtc('2026-11-21', 18 * 60 + 45);
    expect(evening.toISOString()).toBe('2026-11-21T11:45:00.000Z');
  });

  it('bolak-balik tanggal dan jam tetap konsisten', () => {
    const utc = zonedDateTimeToUtc('2026-12-31', 23 * 60 + 30);
    expect(toDateKey(utc)).toBe('2026-12-31');
  });

  it('menambah hari melewati batas bulan dan tahun', () => {
    expect(addDaysToDateKey('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDaysToDateKey('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('menentukan hari dalam minggu', () => {
    expect(dayOfWeekFromDateKey('2026-11-21')).toBe(6); // Sabtu
    expect(dayOfWeekFromDateKey('2026-11-23')).toBe(1); // Senin
  });

  it('memvalidasi date key', () => {
    expect(isValidDateKey('2026-11-21')).toBe(true);
    expect(isValidDateKey('2026-02-30')).toBe(false);
    expect(isValidDateKey('21-11-2026')).toBe(false);
  });

  it('mengubah menit dan string jam', () => {
    expect(timeStringToMinutes('09:30')).toBe(570);
    expect(timeStringToMinutes('09:30:00')).toBe(570);
    expect(minutesToTimeString(570)).toBe('09:30');
    expect(() => timeStringToMinutes('25:00')).toThrow();
  });

  it('memformat tanggal Indonesia', () => {
    expect(formatDateKeyId('2026-11-21')).toBe('Sabtu, 21 November 2026');
  });
});
