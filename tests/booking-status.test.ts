import { describe, expect, it } from 'vitest';
import {
  canCustomerChange,
  canTransitionBookingStatus,
} from '@/lib/booking-status';

const startAt = new Date('2026-11-21T10:00:00+07:00');
const before = new Date('2026-11-21T09:00:00+07:00');
const after = new Date('2026-11-21T10:30:00+07:00');

describe('booking status transition', () => {
  it('mengizinkan pending -> confirmed dan completed', () => {
    expect(
      canTransitionBookingStatus({
        from: 'pending',
        to: 'confirmed',
        startAt,
        now: before,
      }).ok,
    ).toBe(true);
    expect(
      canTransitionBookingStatus({
        from: 'pending',
        to: 'completed',
        startAt,
        now: after,
      }).ok,
    ).toBe(true);
  });

  it('menolak no-show sebelum jam booking', () => {
    expect(
      canTransitionBookingStatus({
        from: 'confirmed',
        to: 'no_show',
        startAt,
        now: before,
      }).ok,
    ).toBe(false);
  });

  it('menolak perubahan dari status terminal', () => {
    expect(
      canTransitionBookingStatus({
        from: 'completed',
        to: 'cancelled',
        startAt,
        now: after,
      }).ok,
    ).toBe(false);
  });

  it('menolak status yang sama', () => {
    expect(
      canTransitionBookingStatus({
        from: 'pending',
        to: 'pending',
        startAt,
        now: before,
      }).ok,
    ).toBe(false);
  });

  it('hanya booking pending yang bisa dikonfirmasi', () => {
    const r = canTransitionBookingStatus({ from: 'confirmed', to: 'confirmed', startAt, now: before });
    expect(r.ok).toBe(false);
  });

  it('mengizinkan batal dari pending dan confirmed, menolak dari selesai', () => {
    for (const from of ['pending', 'confirmed'] as const) {
      expect(canTransitionBookingStatus({ from, to: 'cancelled', startAt, now: before }).ok).toBe(true);
    }
    expect(canTransitionBookingStatus({ from: 'completed', to: 'cancelled', startAt, now: after }).ok).toBe(false);
  });

  it('mengizinkan no-show tepat setelah jam booking', () => {
    expect(canTransitionBookingStatus({ from: 'confirmed', to: 'no_show', startAt, now: after }).ok).toBe(true);
  });

  it('menolak menyelesaikan booking yang sudah dibatalkan atau no-show', () => {
    for (const from of ['cancelled', 'no_show'] as const) {
      expect(canTransitionBookingStatus({ from, to: 'completed', startAt, now: after }).ok).toBe(false);
    }
  });
});

describe('pelanggan batal / ganti jadwal (H-1 jam)', () => {
  const start = new Date('2026-12-11T10:00:00+07:00');

  it('boleh bila lebih dari 1 jam sebelum jadwal', () => {
    const now = new Date('2026-12-11T08:30:00+07:00');
    expect(canCustomerChange({ status: 'pending', startAt: start, now }).ok).toBe(true);
    expect(canCustomerChange({ status: 'confirmed', startAt: start, now }).ok).toBe(true);
  });

  it('boleh tepat 1 jam sebelum jadwal', () => {
    const now = new Date('2026-12-11T09:00:00+07:00');
    expect(canCustomerChange({ status: 'pending', startAt: start, now }).ok).toBe(true);
  });

  it('ditolak kurang dari 1 jam sebelum jadwal', () => {
    const now = new Date('2026-12-11T09:01:00+07:00');
    const r = canCustomerChange({ status: 'pending', startAt: start, now });
    expect(r.ok).toBe(false);
  });

  it('ditolak setelah jadwal lewat', () => {
    const now = new Date('2026-12-11T10:30:00+07:00');
    expect(canCustomerChange({ status: 'confirmed', startAt: start, now }).ok).toBe(false);
  });

  it('ditolak untuk booking yang sudah tidak aktif', () => {
    const now = new Date('2026-12-10T10:00:00+07:00');
    for (const status of ['completed', 'cancelled', 'no_show'] as const) {
      expect(canCustomerChange({ status, startAt: start, now }).ok).toBe(false);
    }
  });
});
