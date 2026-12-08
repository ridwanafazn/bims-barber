import type { Catalog } from '@/server/catalog';
import {
  addDaysToDateKey,
  dayOfWeekFromDateKey,
  isValidDateKey,
  toDateKey,
} from '@/lib/time';
import type {
  AgentEntities,
  ConversationState,
} from './types';

export type Intent =
  | 'greeting'
  | 'book'
  | 'cancel'
  | 'reschedule'
  | 'status'
  | 'faq_price'
  | 'faq_hours'
  | 'faq_location'
  | 'faq_barber_off'
  | 'affirm'
  | 'deny'
  | 'human'
  | 'opt_out'
  | 'opt_in'
  | 'unknown';

const DAY_NAMES = [
  'minggu',
  'senin',
  'selasa',
  'rabu',
  'kamis',
  'jumat',
  'sabtu',
];

const MONTH_NAMES = [
  'januari',
  'februari',
  'maret',
  'april',
  'mei',
  'juni',
  'juli',
  'agustus',
  'september',
  'oktober',
  'november',
  'desember',
];

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s:./-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectIntent(
  text: string,
  state: ConversationState,
  entities: AgentEntities,
): Intent {
  const value = normalizeText(text);

  if (/\b(stop|berhenti|unsubscribe|jangan (kirim|chat|spam))\b/.test(value)) {
    return 'opt_out';
  }

  if (/\b(admin|manusia|orang|cs|komplain|keluhan|komplen)\b/.test(value)) {
    return 'human';
  }

  if (
    state.step === 'confirm_booking' ||
    state.step === 'confirm_cancel' ||
    state.step === 'confirm_reschedule'
  ) {
    if (isAffirm(value)) return 'affirm';
    if (isDeny(value)) return 'deny';
  }

  if (/\b(batal|batalkan|cancel)\b/.test(value)) return 'cancel';
  if (/\b(reschedule|ubah|pindah|ganti jadwal|geser|majukan|mundurkan)\b/.test(value)) {
    return 'reschedule';
  }
  if (/\b(jadwal saya|booking saya|status booking|kapan saya|cicil)\b/.test(value)) {
    return 'status';
  }

  if (/\b(jam buka|jam tutup|buka jam|tutup jam|jam operasional|sampai jam|buka sampai)\b/.test(value)) {
    return 'faq_hours';
  }
  if (/\b(harga|tarif|biaya|berapa|price)\b/.test(value)) {
    return 'faq_price';
  }
  if (/\b(lokasi|alamat|dimana|di mana|maps|arah|tempatnya)\b/.test(value)) {
    return 'faq_location';
  }
  if (/\b(libur|off)\b/.test(value) || (entities.barberExternalId && /\btutup\b/.test(value))) {
    return 'faq_barber_off';
  }

  if (/\b(booking|book|reservasi|mau cukur|mau potong|cukur|potong|slot)\b/.test(value)) {
    return 'book';
  }
  if (/\b(promo|diskon|info promo|mau promo|kirim promo)\b/.test(value)) {
    return 'opt_in';
  }
  if (isAffirm(value)) return 'affirm';
  if (isDeny(value)) return 'deny';
  if (/^(halo|hai|hi|hey|assalamualaikum|punten|mangga|selamat)\b/.test(value)) {
    return 'greeting';
  }

  return 'unknown';
}

function isAffirm(value: string): boolean {
  return /^(ya|iya|y|yes|ok|oke|boleh|siap|betul|benar|muhun|lanjut|gas)\b/.test(
    value,
  );
}

function isDeny(value: string): boolean {
  return /^(tidak|tdk|gak|nggak|engga|no|jangan|belum|batal|batalkan|cancel)\b/.test(
    value,
  );
}

/* ------------------------------------------------------------------ */
/* Entity extraction                                                    */
/* ------------------------------------------------------------------ */

export function extractEntities(
  text: string,
  options: { catalog: Catalog; now: Date; timeZone?: string },
): AgentEntities {
  const value = normalizeText(text);
  const timeZone = options.timeZone ?? 'Asia/Jakarta';
  const today = toDateKey(options.now, timeZone);

  const service = matchService(value, options.catalog);
  const barber = matchBarber(value, options.catalog);

  return {
    serviceExternalId: service?.externalId,
    serviceName: service?.name,
    barberExternalId: barber?.externalId,
    barberName: barber?.name,
    localDate: parseLocalDate(value, today),
    time: parseTime(value),
    bookingCode: parseBookingCode(text),
  };
}

function matchService(
  text: string,
  catalog: Catalog,
): { externalId: string; name: string } | undefined {
  const scored = catalog.services
    .filter((service) => service.active)
    .map((service) => {
      const name = service.name.toLowerCase();
      if (text.includes(name)) {
        return { service, score: 1000 + name.length };
      }

      const tokens = name
        .split(/[^a-z0-9]+/)
        .filter((token) => token.length >= 3 && token !== 'dan' && token !== 'plus');
      const matched = tokens.filter((token) => text.includes(token)).length;

      return { service, score: matched };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) return undefined;
  if (scored.length > 1 && scored[0].score === scored[1].score) return undefined;

  return {
    externalId: scored[0].service.externalId,
    name: scored[0].service.name,
  };
}

function matchBarber(
  text: string,
  catalog: Catalog,
): { externalId: string; name: string } | undefined {
  const matches = catalog.barbers
    .filter((barber) => barber.active)
    .filter((barber) => text.includes(barber.name.toLowerCase()))
    .sort((a, b) => b.name.length - a.name.length);

  if (matches.length === 0) return undefined;

  return { externalId: matches[0].externalId, name: matches[0].name };
}

function parseBookingCode(text: string): string | undefined {
  const match = text.match(/\b(BK\d{5,})\b/i);
  return match ? match[1].toUpperCase() : undefined;
}

export function parseLocalDate(value: string, today: string): string | undefined {
  if (/\bhari ini\b/.test(value)) return today;
  if (/\bbesok\b/.test(value)) return addDaysToDateKey(today, 1);
  if (/\blusa\b/.test(value)) return addDaysToDateKey(today, 2);

  for (let index = 0; index < 7; index += 1) {
    const dateKey = addDaysToDateKey(today, index);
    const dayIndex = dayOfWeekFromDateKey(dateKey);
    if (new RegExp(`\\b${DAY_NAMES[dayIndex]}\\b`).test(value)) {
      return dateKey;
    }
  }

  const iso = value.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (iso) {
    const candidate = `${iso[1]}-${iso[2]}-${iso[3]}`;
    return isValidDateKey(candidate) ? candidate : undefined;
  }

  const named = value.match(
    /\b(\d{1,2})\s+(januari|februari|maret|april|mei|juni|juli|agustus|september|oktober|november|desember)(?:\s+(\d{4}))?\b/,
  );
  if (named) {
    const day = Number(named[1]);
    const month = MONTH_NAMES.indexOf(named[2]) + 1;
    const year = named[3] ? Number(named[3]) : Number(today.slice(0, 4));
    return buildDate(year, month, day, today, Boolean(named[3]));
  }

  const dmy = value.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    let year = dmy[3]
      ? Number(dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3])
      : Number(today.slice(0, 4));

    if (!dmy[3]) {
      const candidate = buildDate(year, month, day, today, true);
      if (!candidate) return undefined;
      if (candidate < today) year += 1;
    }

    return buildDate(year, month, day, today, true);
  }

  const dayOnly = value.match(/\b(?:tanggal|tgl)\s+(\d{1,2})\b/);
  if (dayOnly) {
    const day = Number(dayOnly[1]);
    let year = Number(today.slice(0, 4));
    let month = Number(today.slice(5, 7));
    let candidate = buildDate(year, month, day, today, false);
    if (!candidate || candidate < today) {
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
      candidate = buildDate(year, month, day, today, false);
    }
    return candidate;
  }

  return undefined;
}

function buildDate(
  year: number,
  month: number,
  day: number,
  today: string,
  explicitYear: boolean,
): string | undefined {
  if (month < 1 || month > 12 || day < 1 || day > 31) return undefined;
  const candidate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  if (!isValidDateKey(candidate)) return undefined;
  if (!explicitYear && candidate < today) return undefined;
  return candidate;
}

export function parseTime(value: string): string | undefined {
  const explicit = value.match(/\b(\d{1,2})[:.](\d{2})\b/);
  if (explicit) {
    const hour = Number(explicit[1]);
    const minute = Number(explicit[2]);
    if (hour <= 23 && minute <= 59) return formatTime(hour, minute);
  }

  const jam = value.match(/\bjam\s*(\d{1,2})(?:\s*[:.]\s*(\d{2}))?\b/);
  if (jam) {
    let hour = Number(jam[1]);
    const minute = jam[2] ? Number(jam[2]) : 0;
    if (minute > 59) return undefined;
    if (hour <= 7) hour += 12;
    if (hour <= 23) return formatTime(hour, minute);
  }

  if (/\bpagi\b/.test(value)) return '09:00';
  if (/\bsiang\b/.test(value)) return '12:00';
  if (/\bsore\b/.test(value)) return '16:00';
  if (/\bmalam\b/.test(value)) return '19:00';

  return undefined;
}

function formatTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}
