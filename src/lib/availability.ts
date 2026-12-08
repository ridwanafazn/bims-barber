/**
 * Mesin ketersediaan — inti kebenaran jadwal.
 *
 * Aturan:
 * - Slot mengikuti grid tetap (default per jam), durasi layanan menentukan blokir.
 * - Menghormati jam toko, jam barber, libur toko, libur barber, dan blokir.
 * - Slot yang tidak tersedia bisa tetap dikembalikan agar UI menandainya.
 *
 * Fungsi ini murni (tanpa I/O) supaya bisa diuji dan dipakai ulang
 * oleh webhook, admin console, dan cron.
 */

import {
  DEFAULT_TIME_ZONE,
  addDaysToDateKey,
  dayOfWeekFromDateKey,
  minutesToTimeString,
  timeStringToMinutes,
  toDateKey,
  zonedDateTimeToUtc,
} from './time';

export type ShopHour = {
  dayOfWeek: number;
  isClosed: boolean;
  openTime: string | null;
  closeTime: string | null;
};

export type BarberDay = {
  dayOfWeek: number;
  isOff: boolean;
  startTime: string | null;
  endTime: string | null;
};

export type Holiday = {
  startDate: string;
  endDate: string;
  barberId: string | null;
  isShopWide: boolean;
};

export type ScheduleBlock = {
  startAt: Date;
  endAt: Date;
  /** null = berlaku untuk semua barber */
  barberId: string | null;
};

export type ActiveBooking = {
  startAt: Date;
  /** end_at + buffer */
  blockedUntil: Date;
  barberId: string;
};

export type AvailabilityInput = {
  barberId: string;
  /** YYYY-MM-DD lokal */
  dateFrom: string;
  /** YYYY-MM-DD lokal */
  dateTo: string;
  serviceDurationMin: number;
  bufferMin: number;
  minAdvanceMin: number;
  horizonDays: number;
  slotStepMin: number;
  now: Date;
  timeZone?: string;
  shopHours: ShopHour[];
  barberDays: BarberDay[];
  holidays: Holiday[];
  blocks: ScheduleBlock[];
  bookings: ActiveBooking[];
  /**
   * true = kembalikan seluruh grid jam, termasuk yang tidak tersedia.
   * Dipakai halaman booking web agar slot penuh tetap terlihat.
   */
  includeUnavailable?: boolean;
};

export type SlotReason = 'past' | 'booked' | 'blocked';

export type Slot = {
  startAt: Date;
  endAt: Date;
  blockedUntil: Date;
  /** YYYY-MM-DD lokal */
  localDate: string;
  /** HH:mm lokal */
  label: string;
  available: boolean;
  reason?: SlotReason;
};

export function rangesOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
): boolean {
  return aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();
}

function isHoliday(
  dateKey: string,
  barberId: string,
  holidays: Holiday[],
): boolean {
  return holidays.some((holiday) => {
    const within = dateKey >= holiday.startDate && dateKey <= holiday.endDate;
    if (!within) return false;
    if (holiday.isShopWide) return true;
    return holiday.barberId === barberId;
  });
}

export function generateSlots(input: AvailabilityInput): Slot[] {
  const {
    barberId,
    serviceDurationMin,
    bufferMin,
    minAdvanceMin,
    horizonDays,
    slotStepMin,
    now,
    timeZone = DEFAULT_TIME_ZONE,
    includeUnavailable = false,
  } = input;

  if (!Number.isFinite(serviceDurationMin) || serviceDurationMin <= 0) {
    throw new Error('serviceDurationMin harus lebih dari 0');
  }
  if (!Number.isFinite(slotStepMin) || slotStepMin <= 0) {
    throw new Error('slotStepMin harus lebih dari 0');
  }
  if (bufferMin < 0 || minAdvanceMin < 0 || horizonDays < 0) {
    throw new Error('buffer, minAdvance, dan horizon tidak boleh negatif');
  }

  const lastAllowedDate = addDaysToDateKey(toDateKey(now, timeZone), horizonDays);
  const dateTo =
    input.dateTo < lastAllowedDate ? input.dateTo : lastAllowedDate;

  if (input.dateFrom > dateTo) return [];

  const cutoff = now.getTime() + minAdvanceMin * 60_000;
  const slots: Slot[] = [];

  for (
    let dateKey = input.dateFrom;
    dateKey <= dateTo;
    dateKey = addDaysToDateKey(dateKey, 1)
  ) {
    const dayOfWeek = dayOfWeekFromDateKey(dateKey);
    const shop = input.shopHours.find((row) => row.dayOfWeek === dayOfWeek);

    if (!shop || shop.isClosed || !shop.openTime || !shop.closeTime) {
      continue;
    }

    if (isHoliday(dateKey, barberId, input.holidays)) continue;

    const barberDay = input.barberDays.find((row) => row.dayOfWeek === dayOfWeek);
    if (barberDay?.isOff) continue;

    const shopOpen = timeStringToMinutes(shop.openTime);
    const shopClose = timeStringToMinutes(shop.closeTime);
    const barberOpen = barberDay?.startTime
      ? timeStringToMinutes(barberDay.startTime)
      : shopOpen;
    const barberClose = barberDay?.endTime
      ? timeStringToMinutes(barberDay.endTime)
      : shopClose;

    const open = Math.max(shopOpen, barberOpen);
    const close = Math.min(shopClose, barberClose);

    // Jam tutup yang melewati tengah malam tidak didukung.
    if (close <= open) continue;

    const latestStart = close - serviceDurationMin - bufferMin;

    for (let startMin = open; startMin <= latestStart; startMin += slotStepMin) {
      const startAt = zonedDateTimeToUtc(dateKey, startMin, timeZone);
      const blockedUntil = new Date(
        startAt.getTime() + (serviceDurationMin + bufferMin) * 60_000,
      );

      const tooSoon = startAt.getTime() < cutoff;
      if (tooSoon && !includeUnavailable) continue;

      const blocked =
        !tooSoon &&
        input.blocks.some(
          (block) =>
            (block.barberId === null || block.barberId === barberId) &&
            rangesOverlap(startAt, blockedUntil, block.startAt, block.endAt),
        );
      if (blocked && !includeUnavailable) continue;

      const booked =
        !tooSoon &&
        !blocked &&
        input.bookings.some(
          (booking) =>
            booking.barberId === barberId &&
            rangesOverlap(
              startAt,
              blockedUntil,
              booking.startAt,
              booking.blockedUntil,
            ),
        );
      if (booked && !includeUnavailable) continue;

      const reason: SlotReason | undefined = tooSoon
        ? 'past'
        : blocked
          ? 'blocked'
          : booked
            ? 'booked'
            : undefined;

      slots.push({
        startAt,
        endAt: new Date(startAt.getTime() + serviceDurationMin * 60_000),
        blockedUntil,
        localDate: dateKey,
        label: minutesToTimeString(startMin),
        available: reason === undefined,
        ...(reason ? { reason } : {}),
      });
    }
  }

  return slots.sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
}
