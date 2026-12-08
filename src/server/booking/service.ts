import { randomBytes } from 'node:crypto';
import { and, eq, gt, gte, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import {
  barbers,
  bookingEvents,
  bookings,
  customers,
  scheduleBlocks,
  services,
} from '@/db/schema';
import { generateSlots } from '@/lib/availability';
import { bookingConfig } from '@/lib/config';
import { effectivePrice } from '@/lib/pricing';
import { logger } from '@/lib/logger';
import {
  addDaysToDateKey,
  getZonedParts,
  timeStringToMinutes,
  toDateKey,
  zonedDateTimeToUtc,
} from '@/lib/time';
import { getCatalog } from '../catalog';
import type { SlotOption } from '../agent/types';

export class BookingError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'BookingError';
    this.code = code;
  }
}

/**
 * Slot dihitung dari katalog Postgres + booking di Postgres.
 * Tidak ada lagi Apps Script di jalur ini.
 */
export async function getSlots(input: {
  serviceExternalId: string;
  barberExternalId: string;
  dateFrom: string;
  dateTo: string;
  now?: Date;
  /** true = sertakan slot penuh/lewat untuk ditampilkan di UI. */
  includeUnavailable?: boolean;
}): Promise<SlotOption[]> {
  const catalog = await getCatalog();
  const service = catalog.services.find(
    (item) => item.externalId === input.serviceExternalId && item.active,
  );
  const barber = catalog.barbers.find(
    (item) => item.externalId === input.barberExternalId,
  );

  if (!service) {
    throw new BookingError('SERVICE_NOT_FOUND', 'Layanan tidak ditemukan');
  }
  if (!barber) {
    throw new BookingError('BARBER_NOT_FOUND', 'Barber tidak ditemukan');
  }

  const db = getDb();
  const rangeStart = zonedDateTimeToUtc(input.dateFrom, 0);
  const rangeEnd = zonedDateTimeToUtc(
    addDaysToDateKey(input.dateTo, 1),
    0,
  );

  const activeBookings = await db
    .select({
      startAt: bookings.startAt,
      blockedUntil: bookings.blockedUntil,
    })
    .from(bookings)
    .where(
      and(
        eq(bookings.barberId, barber.id),
        inArray(bookings.status, ['pending', 'confirmed']),
        gte(bookings.startAt, rangeStart),
        lt(bookings.startAt, rangeEnd),
      ),
    );

  const blocks = await db
    .select({
      barberId: scheduleBlocks.barberId,
      startAt: scheduleBlocks.startAt,
      endAt: scheduleBlocks.endAt,
    })
    .from(scheduleBlocks)
    .where(
      and(
        or(
          isNull(scheduleBlocks.barberId),
          eq(scheduleBlocks.barberId, barber.id),
        ),
        gte(scheduleBlocks.endAt, rangeStart),
        lt(scheduleBlocks.startAt, rangeEnd),
      ),
    );

  const slots = generateSlots({
    barberId: barber.externalId,
    dateFrom: input.dateFrom,
    dateTo: input.dateTo,
    serviceDurationMin: service.durationMin,
    bufferMin: bookingConfig.bufferMin,
    minAdvanceMin: bookingConfig.minAdvanceMin,
    horizonDays: bookingConfig.horizonDays,
    slotStepMin: bookingConfig.slotStepMin,
    now: input.now ?? new Date(),
    timeZone: bookingConfig.timeZone,
    shopHours: catalog.shopHours,
    barberDays: barber.schedules,
    holidays: catalog.holidays.map((holiday) => ({
      startDate: holiday.startDate,
      endDate: holiday.endDate,
      barberId: holiday.isShopWide ? null : holiday.barberExternalId,
      isShopWide: holiday.isShopWide,
    })),
    blocks: blocks.map((block) => ({
      barberId: block.barberId ? barber.externalId : null,
      startAt: block.startAt,
      endAt: block.endAt,
    })),
    bookings: activeBookings.map((booking) => ({
      barberId: barber.externalId,
      startAt: booking.startAt,
      blockedUntil: booking.blockedUntil,
    })),
    includeUnavailable: input.includeUnavailable ?? false,
  });

  return slots.map((slot) => ({
    barberExternalId: barber.externalId,
    startAt: slot.startAt.toISOString(),
    localDate: slot.localDate,
    label: slot.label,
    available: slot.available,
    ...(slot.reason ? { reason: slot.reason } : {}),
  }));
}

/** Batas booking aktif per pelanggan agar slot tidak dihabiskan satu nomor. */
export const MAX_ACTIVE_BOOKINGS = 3;

export async function countActiveBookings(
  customerId: string,
  now: Date = new Date(),
): Promise<number> {
  const [row] = await getDb()
    .select({ total: sql<number>`count(*)::int` })
    .from(bookings)
    .where(
      and(
        eq(bookings.customerId, customerId),
        inArray(bookings.status, ['pending', 'confirmed']),
        gt(bookings.startAt, now),
      ),
    );
  return row?.total ?? 0;
}

/** Rekap WA "booking dibuat" maksimal sekali per jendela waktu per pelanggan. */
export const RECAP_COOLDOWN_MS = 10 * 60_000;

export async function countRecentBookings(
  customerId: string,
  now: Date = new Date(),
): Promise<number> {
  const [row] = await getDb()
    .select({ total: sql<number>`count(*)::int` })
    .from(bookings)
    .where(
      and(
        eq(bookings.customerId, customerId),
        gt(bookings.createdAt, new Date(now.getTime() - RECAP_COOLDOWN_MS)),
      ),
    );
  return row?.total ?? 0;
}

export async function createBooking(input: {
  customerId: string;
  serviceExternalId: string;
  barberExternalId: string;
  startAt: string;
  note?: string;
  idempotencyKey: string;
  source?: 'whatsapp' | 'web' | 'walkin' | 'admin';
}): Promise<{ externalId: string; startAt: string }> {
  const catalog = await getCatalog();
  const service = catalog.services.find(
    (item) => item.externalId === input.serviceExternalId,
  );
  const barber = catalog.barbers.find(
    (item) => item.externalId === input.barberExternalId,
  );

  if (!service || !barber) {
    throw new BookingError('INVALID_INPUT', 'Layanan atau barber tidak valid');
  }

  const { localDate, localTime } = localDateTime(input.startAt);

  // Cek cepat untuk memberi pesan yang ramah; constraint DB tetap penentu akhir.
  const slots = await getSlots({
    serviceExternalId: service.externalId,
    barberExternalId: barber.externalId,
    dateFrom: localDate,
    dateTo: localDate,
  });

  if (!slots.some((slot) => slot.startAt === input.startAt && slot.available)) {
    throw new BookingError('SLOT_TAKEN', 'Slot sudah penuh');
  }

  const start = new Date(input.startAt);
  const endAt = new Date(
    start.getTime() + service.durationMin * 60_000,
  );
  const blockedUntil = new Date(
    endAt.getTime() + bookingConfig.bufferMin * 60_000,
  );

  const db = getDb();

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const externalId = generateBookingCode(start);

    try {
      await db.insert(bookings).values({
        externalId,
        customerId: input.customerId,
        barberId: barber.id,
        serviceId: service.id,
        startAt: start,
        endAt,
        blockedUntil,
        priceSnapshot: effectivePrice(
          service,
          localDate,
          timeStringToMinutes(localTime),
        ),
        status: 'pending',
        source: input.source ?? 'whatsapp',
        note: input.note ?? null,
        idempotencyKey: input.idempotencyKey,
      });

      return { externalId, startAt: input.startAt };
    } catch (error) {
      if (isExclusionViolation(error)) {
        throw new BookingError('SLOT_TAKEN', 'Slot sudah penuh');
      }

      if (isUniqueViolation(error)) {
        const [existing] = await db
          .select({ externalId: bookings.externalId })
          .from(bookings)
          .where(eq(bookings.idempotencyKey, input.idempotencyKey))
          .limit(1);

        if (existing?.externalId) {
          return { externalId: existing.externalId, startAt: input.startAt };
        }

        // Tabrakan kode booking: coba kode baru.
        continue;
      }

      logger.error('booking.insert_failed', {
        error: error instanceof Error ? error.message : String(error),
      });
      throw new BookingError('BOOKING_FAILED', 'Gagal menyimpan booking');
    }
  }

  throw new BookingError('BOOKING_FAILED', 'Gagal membuat kode booking');
}

export async function cancelBooking(externalId: string): Promise<void> {
  const db = getDb();
  const updated = await db
    .update(bookings)
    .set({ status: 'cancelled', updatedAt: new Date() })
    .where(eq(bookings.externalId, externalId))
    .returning({ id: bookings.id });

  if (updated.length === 0) {
    throw new BookingError('BOOKING_NOT_FOUND', 'Booking tidak ditemukan');
  }

  await db.insert(bookingEvents).values({
    bookingId: updated[0].id,
    type: 'cancelled',
    actor: 'customer',
    payload: { source: 'whatsapp' },
  });
}

export async function rescheduleBooking(
  externalId: string,
  startAt: string,
): Promise<{ externalId: string; startAt: string }> {
  const db = getDb();
  const [row] = await db
    .select({
      id: bookings.id,
      status: bookings.status,
      barberExternalId: barbers.externalId,
      serviceExternalId: services.externalId,
      durationMin: services.durationMin,
    })
    .from(bookings)
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .where(eq(bookings.externalId, externalId))
    .limit(1);

  if (!row) {
    throw new BookingError('BOOKING_NOT_FOUND', 'Booking tidak ditemukan');
  }
  if (row.status !== 'pending' && row.status !== 'confirmed') {
    throw new BookingError('BOOKING_NOT_ACTIVE', 'Booking sudah tidak aktif');
  }

  const { localDate } = localDateTime(startAt);
  const slots = await getSlots({
    serviceExternalId: row.serviceExternalId,
    barberExternalId: row.barberExternalId,
    dateFrom: localDate,
    dateTo: localDate,
  });

  if (!slots.some((slot) => slot.startAt === startAt && slot.available)) {
    throw new BookingError('SLOT_TAKEN', 'Slot tujuan sudah penuh');
  }

  const start = new Date(startAt);
  const endAt = new Date(start.getTime() + row.durationMin * 60_000);
  const blockedUntil = new Date(
    endAt.getTime() + bookingConfig.bufferMin * 60_000,
  );

  try {
    await db
      .update(bookings)
      .set({ startAt: start, endAt, blockedUntil, updatedAt: new Date() })
      .where(eq(bookings.externalId, externalId));
  } catch (error) {
    if (isExclusionViolation(error)) {
      throw new BookingError('SLOT_TAKEN', 'Slot tujuan sudah penuh');
    }
    throw error;
  }

  await db.insert(bookingEvents).values({
    bookingId: row.id,
    type: 'rescheduled',
    actor: 'customer',
    payload: { startAt },
  });

  return { externalId, startAt };
}

export async function confirmBooking(externalId: string): Promise<void> {
  const db = getDb();
  const updated = await db
    .update(bookings)
    .set({ status: 'confirmed', updatedAt: new Date() })
    .where(eq(bookings.externalId, externalId))
    .returning({ id: bookings.id });

  if (updated.length === 0) return;

  await db.insert(bookingEvents).values({
    bookingId: updated[0].id,
    type: 'confirmed',
    actor: 'customer',
    payload: { source: 'reminder' },
  });
}

export async function findBookingByCode(externalId: string) {
  const db = getDb();
  const [row] = await db
    .select({
      externalId: bookings.externalId,
      status: bookings.status,
      startAt: bookings.startAt,
      note: bookings.note,
      serviceName: services.name,
      serviceExternalId: services.externalId,
      barberName: barbers.name,
      barberExternalId: barbers.externalId,
      customerId: customers.id,
      customerPhone: customers.waNumber,
      customerName: customers.displayName,
    })
    .from(bookings)
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .innerJoin(customers, eq(customers.id, bookings.customerId))
    .where(eq(bookings.externalId, externalId))
    .limit(1);

  return row ?? null;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function localDateTime(iso: string): { localDate: string; localTime: string } {
  const date = new Date(iso);
  const parts = getZonedParts(date, bookingConfig.timeZone);
  return {
    localDate: toDateKey(date, bookingConfig.timeZone),
    localTime: `${String(parts.hour).padStart(2, '0')}:${String(
      parts.minute,
    ).padStart(2, '0')}`,
  };
}

function generateBookingCode(start: Date): string {
  const date = toDateKey(start).replaceAll('-', '').slice(2);
  const suffix = randomBytes(4).toString('hex').toUpperCase();
  return `BK${date}${suffix}`;
}

function isExclusionViolation(error: unknown): boolean {
  return errorCode(error) === '23P01';
}

function isUniqueViolation(error: unknown): boolean {
  return errorCode(error) === '23505';
}

function errorCode(error: unknown): string | undefined {
  if (
    error &&
    typeof error === 'object' &&
    'code' in error &&
    typeof (error as { code?: unknown }).code === 'string'
  ) {
    return (error as { code: string }).code;
  }
  return undefined;
}
