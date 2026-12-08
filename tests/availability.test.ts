import { describe, expect, it } from 'vitest';
import {
  generateSlots,
  rangesOverlap,
  type AvailabilityInput,
  type BarberDay,
  type ShopHour,
} from '@/lib/availability';

const shopHours: ShopHour[] = Array.from({ length: 7 }, (_, dayOfWeek) => ({
  dayOfWeek,
  isClosed: false,
  openTime: '09:00',
  closeTime: '19:00',
}));

const barberDays: BarberDay[] = Array.from({ length: 7 }, (_, dayOfWeek) => ({
  dayOfWeek,
  isOff: false,
  startTime: '09:00',
  endTime: '19:00',
}));

const base: AvailabilityInput = {
  barberId: 'barber-a',
  dateFrom: '2026-11-23', // Senin
  dateTo: '2026-11-23',
  serviceDurationMin: 30,
  bufferMin: 5,
  minAdvanceMin: 0,
  horizonDays: 30,
  slotStepMin: 15,
  now: new Date('2026-11-22T00:00:00Z'),
  timeZone: 'Asia/Jakarta',
  shopHours,
  barberDays,
  holidays: [],
  blocks: [],
  bookings: [],
};

describe('generateSlots', () => {
  it('menghasilkan slot 15 menit dan berhenti sebelum jam tutup + buffer', () => {
    const slots = generateSlots(base);

    expect(slots[0].label).toBe('09:00');
    expect(slots[0].startAt.toISOString()).toBe('2026-11-23T02:00:00.000Z');
    expect(slots.at(-1)?.label).toBe('18:15');
    expect(slots).toHaveLength(38);
  });

  it('memperhitungkan durasi layanan 45 menit', () => {
    const slots = generateSlots({
      ...base,
      serviceDurationMin: 45,
    });

    expect(slots.at(-1)?.label).toBe('18:00');
    expect(slots.at(-1)?.endAt.toISOString()).toBe('2026-11-23T11:45:00.000Z');
  });

  it('menghasilkan grid per jam 09.00–18.00 saat slotStepMin 60', () => {
    const slots = generateSlots({
      ...base,
      slotStepMin: 60,
      bufferMin: 0,
    });

    expect(slots.map((slot) => slot.label)).toEqual([
      '09:00',
      '10:00',
      '11:00',
      '12:00',
      '13:00',
      '14:00',
      '15:00',
      '16:00',
      '17:00',
      '18:00',
    ]);
  });

  it('tetap menampilkan slot terbooking saat includeUnavailable', () => {
    const slots = generateSlots({
      ...base,
      includeUnavailable: true,
      bookings: [
        {
          barberId: 'barber-a',
          startAt: new Date('2026-11-23T02:00:00Z'), // 09:00 WIB
          blockedUntil: new Date('2026-11-23T02:50:00Z'),
        },
      ],
    });

    const booked = slots.find((slot) => slot.label === '09:00');
    expect(booked?.available).toBe(false);
    expect(booked?.reason).toBe('booked');
    expect(slots.filter((slot) => slot.available)).toHaveLength(34);
  });

  it('menandai slot lewat tanpa menghapusnya saat includeUnavailable', () => {
    const slots = generateSlots({
      ...base,
      includeUnavailable: true,
      now: new Date('2026-11-23T05:00:00Z'), // 12:00 WIB
      minAdvanceMin: 60,
    });

    expect(slots[0].label).toBe('09:00');
    expect(slots[0].available).toBe(false);
    expect(slots[0].reason).toBe('past');
    expect(slots.find((slot) => slot.label === '13:00')?.available).toBe(true);
  });

  it('menolak slot yang overlap dengan booking aktif', () => {
    const slots = generateSlots({
      ...base,
      bookings: [
        {
          barberId: 'barber-a',
          startAt: new Date('2026-11-23T09:00:00Z'), // 16:00 WIB
          blockedUntil: new Date('2026-11-23T09:50:00Z'),
        },
      ],
    });

    const labels = slots.map((slot) => slot.label);
    expect(labels).not.toContain('15:30');
    expect(labels).not.toContain('16:00');
    expect(labels).not.toContain('16:45');
    expect(labels).toContain('15:15');
    expect(labels).toContain('17:00');
  });

  it('mengizinkan slot tepat setelah buffer habis', () => {
    const slots = generateSlots({
      ...base,
      slotStepMin: 5,
      bookings: [
        {
          barberId: 'barber-a',
          startAt: new Date('2026-11-23T03:00:00Z'), // 10:00 WIB
          blockedUntil: new Date('2026-11-23T03:35:00Z'), // 10:35 WIB
        },
      ],
    });

    const labels = slots.map((slot) => slot.label);
    expect(labels).not.toContain('10:30');
    expect(labels).toContain('10:35');
  });

  it('tidak terpengaruh booking barber lain', () => {
    const slots = generateSlots({
      ...base,
      bookings: [
        {
          barberId: 'barber-b',
          startAt: new Date('2026-11-23T02:00:00Z'),
          blockedUntil: new Date('2026-11-23T02:50:00Z'),
        },
      ],
    });

    expect(slots[0].label).toBe('09:00');
  });

  it('menghormati hari libur barber', () => {
    const slots = generateSlots({
      ...base,
      barberDays: barberDays.map((day) =>
        day.dayOfWeek === 1 ? { ...day, isOff: true } : day,
      ),
    });

    expect(slots).toHaveLength(0);
  });

  it('menghormati toko tutup', () => {
    const slots = generateSlots({
      ...base,
      shopHours: shopHours.map((row) =>
        row.dayOfWeek === 1 ? { ...row, isClosed: true } : row,
      ),
    });

    expect(slots).toHaveLength(0);
  });

  it('menghormati libur toko dan libur khusus barber', () => {
    expect(
      generateSlots({
        ...base,
        holidays: [
          {
            startDate: '2026-11-23',
            endDate: '2026-11-23',
            barberId: null,
            isShopWide: true,
          },
        ],
      }),
    ).toHaveLength(0);

    expect(
      generateSlots({
        ...base,
        holidays: [
          {
            startDate: '2026-11-23',
            endDate: '2026-11-23',
            barberId: 'barber-b',
            isShopWide: false,
          },
        ],
      }).length,
    ).toBeGreaterThan(0);
  });

  it('memblokir rentang waktu tertentu', () => {
    const slots = generateSlots({
      ...base,
      blocks: [
        {
          barberId: null,
          startAt: new Date('2026-11-23T05:00:00Z'), // 12:00 WIB
          endAt: new Date('2026-11-23T06:00:00Z'), // 13:00 WIB
        },
      ],
    });

    const labels = slots.map((slot) => slot.label);
    expect(labels).not.toContain('11:30');
    expect(labels).not.toContain('12:00');
    expect(labels).not.toContain('12:30');
    expect(labels).toContain('13:00');
  });

  it('menerapkan minimal advance dari sekarang', () => {
    const slots = generateSlots({
      ...base,
      now: new Date('2026-11-23T05:00:00Z'), // 12:00 WIB
      minAdvanceMin: 60,
    });

    expect(slots[0].label).toBe('13:00');
  });

  it('membatasi horizon booking', () => {
    const slots = generateSlots({
      ...base,
      dateTo: '2027-01-31',
      horizonDays: 2,
    });

    const dates = new Set(slots.map((slot) => slot.localDate));
    expect([...dates]).toEqual(['2026-11-23', '2026-11-24']);
  });

  it('mengembalikan kosong untuk rentang tanggal terbalik', () => {
    expect(
      generateSlots({ ...base, dateFrom: '2026-11-25', dateTo: '2026-11-24' }),
    ).toHaveLength(0);
  });
});

describe('rangesOverlap', () => {
  it('memakai rentang half-open', () => {
    const a = new Date('2026-11-23T02:00:00Z');
    const b = new Date('2026-11-23T02:30:00Z');
    const c = new Date('2026-11-23T03:00:00Z');

    expect(rangesOverlap(a, b, b, c)).toBe(false);
    expect(rangesOverlap(a, c, b, c)).toBe(true);
  });
});
