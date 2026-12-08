import { getDb } from '@/db/client';
import {
  barberSchedules,
  barbers,
  services,
  shopHours,
} from '@/db/schema';

export type CatalogService = {
  id: string;
  externalId: string;
  name: string;
  durationMin: number;
  price: number;
  promoPrice: number | null;
  promoDays: number[] | null;
  promoStartTime: string | null;
  promoEndTime: string | null;
  active: boolean;
};

export type CatalogBarber = {
  id: string;
  externalId: string;
  name: string;
  photoUrl: string | null;
  active: boolean;
  schedules: {
    dayOfWeek: number;
    isOff: boolean;
    startTime: string | null;
    endTime: string | null;
  }[];
};

export type CatalogShopHour = {
  dayOfWeek: number;
  isClosed: boolean;
  openTime: string | null;
  closeTime: string | null;
};

export type CatalogHoliday = {
  startDate: string;
  endDate: string;
  barberExternalId: string | null;
  isShopWide: boolean;
};

export type Catalog = {
  services: CatalogService[];
  barbers: CatalogBarber[];
  shopHours: CatalogShopHour[];
  holidays: CatalogHoliday[];
  warnings?: string[];
};

/**
 * Katalog sekarang dibaca dari Postgres.
 * Tidak ada lagi bridge Apps Script.
 */
export async function getCatalog(): Promise<Catalog> {
  const db = getDb();

  const [serviceRows, barberRows, scheduleRows, hourRows] = await Promise.all([
    db.select().from(services),
    db.select().from(barbers),
    db.select().from(barberSchedules),
    db.select().from(shopHours),
  ]);

  const schedulesByBarber = new Map<
    string,
    CatalogBarber['schedules']
  >();

  for (const schedule of scheduleRows) {
    const list = schedulesByBarber.get(schedule.barberId) ?? [];
    list.push({
      dayOfWeek: schedule.dayOfWeek,
      isOff: schedule.isOff,
      startTime: schedule.startTime,
      endTime: schedule.endTime,
    });
    schedulesByBarber.set(schedule.barberId, list);
  }

  return {
    services: serviceRows.map((service) => ({
      id: service.id,
      externalId: service.externalId,
      name: service.name,
      durationMin: service.durationMin,
      price: service.price,
      promoPrice: service.promoPrice,
      promoDays: service.promoDays,
      promoStartTime: service.promoStartTime,
      promoEndTime: service.promoEndTime,
      active: service.active,
    })),
    barbers: barberRows.map((barber) => ({
      id: barber.id,
      externalId: barber.externalId,
      name: barber.name,
      photoUrl: barber.photoUrl,
      active: barber.active,
      schedules: schedulesByBarber.get(barber.id) ?? [],
    })),
    shopHours: hourRows.map((hour) => ({
      dayOfWeek: hour.dayOfWeek,
      isClosed: hour.isClosed,
      openTime: hour.openTime,
      closeTime: hour.closeTime,
    })),
    holidays: [],
  };
}
