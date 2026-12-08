/**
 * Utilitas waktu. Semua perhitungan bisnis memakai zona Asia/Jakarta,
 * penyimpanan tetap UTC.
 */

export const DEFAULT_TIME_ZONE = 'Asia/Jakarta';

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string): Intl.DateTimeFormat {
  const cached = formatterCache.get(timeZone);
  if (cached) return cached;

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  formatterCache.set(timeZone, formatter);
  return formatter;
}

export type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

export function getZonedParts(
  date: Date,
  timeZone: string = DEFAULT_TIME_ZONE,
): ZonedParts {
  const parts = getFormatter(timeZone).formatToParts(date);
  const lookup = (type: Intl.DateTimeFormatPartTypes): number => {
    const value = parts.find((part) => part.type === type)?.value;
    if (value === undefined) throw new Error(`Bagian waktu ${type} tidak ditemukan`);
    return Number.parseInt(value, 10);
  };

  return {
    year: lookup('year'),
    month: lookup('month'),
    day: lookup('day'),
    hour: lookup('hour'),
    minute: lookup('minute'),
    second: lookup('second'),
  };
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Offset zona waktu dalam milidetik (positif = di timur UTC). */
export function getTimeZoneOffsetMs(
  date: Date,
  timeZone: string = DEFAULT_TIME_ZONE,
): number {
  const parts = getZonedParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const flooredSeconds = Math.floor(date.getTime() / 1000) * 1000;
  return asUtc - flooredSeconds;
}

/** `2026-11-21` dari sebuah instant. */
export function toDateKey(
  date: Date,
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  const parts = getZonedParts(date, timeZone);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

/** `21:05` dari menit sejak tengah malam. */
export function minutesToTimeString(minutes: number): string {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes >= 24 * 60) {
    throw new Error(`Menit tidak valid: ${minutes}`);
  }
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** `09:30` -> 570. Menerima `09:30:00`. */
export function timeStringToMinutes(value: string): number {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value.trim());
  if (!match) throw new Error(`Format jam tidak valid: ${value}`);
  const hour = Number.parseInt(match[1], 10);
  const minute = Number.parseInt(match[2], 10);
  if (hour > 23 || minute > 59) throw new Error(`Jam tidak valid: ${value}`);
  return hour * 60 + minute;
}

export function isValidDateKey(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function parseDateKey(value: string): {
  year: number;
  month: number;
  day: number;
} {
  if (!isValidDateKey(value)) throw new Error(`Tanggal tidak valid: ${value}`);
  const [year, month, day] = value.split('-').map(Number);
  return { year, month, day };
}

/** 0 = Minggu, 6 = Sabtu. */
export function dayOfWeekFromDateKey(value: string): number {
  const { year, month, day } = parseDateKey(value);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function addDaysToDateKey(value: string, days: number): string {
  const { year, month, day } = parseDateKey(value);
  const next = new Date(Date.UTC(year, month - 1, day + days));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(
    next.getUTCDate(),
  )}`;
}

/**
 * Konversi tanggal + menit lokal menjadi instant UTC.
 * Dua lintasan untuk mengantisipasi DST (Jakarta tidak memakai DST).
 */
export function zonedDateTimeToUtc(
  dateKey: string,
  minutesFromMidnight: number,
  timeZone: string = DEFAULT_TIME_ZONE,
): Date {
  const { year, month, day } = parseDateKey(dateKey);
  const hour = Math.floor(minutesFromMidnight / 60);
  const minute = minutesFromMidnight % 60;
  const guess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);

  const firstOffset = getTimeZoneOffsetMs(new Date(guess), timeZone);
  let timestamp = guess - firstOffset;

  const secondOffset = getTimeZoneOffsetMs(new Date(timestamp), timeZone);
  if (secondOffset !== firstOffset) {
    timestamp = guess - secondOffset;
  }

  return new Date(timestamp);
}

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function formatDateKeyId(value: string, withDay = true): string {
  const { year, month, day } = parseDateKey(value);
  const label = `${day} ${MONTHS_ID[month - 1]} ${year}`;
  if (!withDay) return label;
  return `${DAYS_ID[dayOfWeekFromDateKey(value)]}, ${label}`;
}
