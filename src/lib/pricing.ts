import { dayOfWeekFromDateKey, timeStringToMinutes } from './time';

export type PromoRule = {
  price: number;
  promoPrice: number | null;
  promoDays: number[] | null;
  promoStartTime: string | null;
  promoEndTime: string | null;
};

const DAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const DAY_LONG = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export function promoActive(
  service: PromoRule,
  dateKey: string,
  minutes: number,
): boolean {
  if (service.promoPrice === null) return false;

  const days = service.promoDays ?? [];
  if (days.length > 0 && !days.includes(dayOfWeekFromDateKey(dateKey))) {
    return false;
  }

  if (service.promoStartTime && service.promoEndTime) {
    const start = timeStringToMinutes(service.promoStartTime);
    const end = timeStringToMinutes(service.promoEndTime);
    if (minutes < start || minutes >= end) return false;
  }

  return true;
}

export function effectivePrice(
  service: PromoRule,
  dateKey: string,
  minutes: number,
): number {
  return promoActive(service, dateKey, minutes)
    ? (service.promoPrice ?? service.price)
    : service.price;
}

function formatTime(value: string): string {
  return value.slice(0, 5).replace(':', '.');
}

export function promoWindowLabel(service: PromoRule): string | null {
  if (service.promoPrice === null) return null;

  const days = [...new Set(service.promoDays ?? [])].sort((a, b) => a - b);
  const dayLabel =
    days.length === 0 || days.length === 7
      ? 'setiap hari'
      : days.length === 1
        ? DAY_LONG[days[0]]
        : days
            .map((day) => DAY_SHORT[day] ?? '')
            .filter(Boolean)
            .join(', ');

  const timeLabel =
    service.promoStartTime && service.promoEndTime
      ? `${formatTime(service.promoStartTime)}–${formatTime(
          service.promoEndTime,
        )}`
      : null;

  return `Promo ${dayLabel}${timeLabel ? ` · ${timeLabel}` : ''}`;
}

export function rupiah(value: number): string {
  return `Rp ${new Intl.NumberFormat('id-ID').format(value)}`;
}

export function servicePriceLabel(
  service: PromoRule,
  dateKey?: string,
  minutes?: number,
): string {
  if (dateKey !== undefined && minutes !== undefined) {
    return rupiah(effectivePrice(service, dateKey, minutes));
  }
  if (service.promoPrice !== null) {
    return `${rupiah(service.price)} · promo ${rupiah(service.promoPrice)}`;
  }
  return service.price > 0 ? rupiah(service.price) : 'Harga dikonfirmasi';
}
