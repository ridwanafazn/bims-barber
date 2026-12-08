import { describe, expect, it } from 'vitest';
import type { Catalog } from '@/server/catalog';
import {
  detectIntent,
  extractEntities,
  parseLocalDate,
  parseTime,
} from '@/server/agent/intent';

const catalog: Catalog = {
  services: [
    {
      id: 's1',
      externalId: 's1',
      name: 'Cukur Saja',
      durationMin: 30,
      price: 30000,
      promoPrice: null,
      promoDays: null,
      promoStartTime: null,
      promoEndTime: null,
      active: true,
    },
    {
      id: 's2',
      externalId: 's2',
      name: 'Cukur + Cuci',
      durationMin: 45,
      price: 45000,
      promoPrice: null,
      promoDays: null,
      promoStartTime: null,
      promoEndTime: null,
      active: true,
    },
  ],
  barbers: [
    {
      id: 'b1',
      externalId: 'b1',
      name: 'Alin',
      photoUrl: null,
      active: true,
      schedules: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        dayOfWeek,
        isOff: dayOfWeek === 4,
        startTime: '09:00',
        endTime: '19:00',
      })),
    },
    {
      id: 'b2',
      externalId: 'b2',
      name: 'Rian',
      photoUrl: null,
      active: true,
      schedules: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        dayOfWeek,
        isOff: false,
        startTime: '09:00',
        endTime: '19:00',
      })),
    },
  ],
  shopHours: Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    isClosed: false,
    openTime: '09:00',
    closeTime: '19:00',
  })),
  holidays: [],
};

const now = new Date('2026-11-20T02:00:00Z'); // Jumat, 09:00 WIB
const idle = { step: 'idle' as const };

describe('detectIntent', () => {
  it('mendeteksi pertanyaan libur barber', () => {
    const entities = extractEntities('punten a alin libur leres?', {
      catalog,
      now,
    });
    expect(detectIntent('punten a alin libur leres?', idle, entities)).toBe(
      'faq_barber_off',
    );
    expect(entities.barberExternalId).toBe('b1');
  });

  it('mendahulukan harga daripada booking', () => {
    expect(detectIntent('berapa harga cukur?', idle, {})).toBe('faq_price');
  });

  it('mendeteksi jam buka', () => {
    expect(detectIntent('buka jam berapa?', idle, {})).toBe('faq_hours');
  });

  it('mendeteksi niat booking', () => {
    expect(detectIntent('mau booking besok', idle, {})).toBe('book');
  });

  it('membedakan batal saat konfirmasi', () => {
    expect(detectIntent('batal', idle, {})).toBe('cancel');
    expect(
      detectIntent('batal', { step: 'confirm_booking' }, {}),
    ).toBe('deny');
  });

  it('mendeteksi opt-out, human, dan afirmasi', () => {
    expect(detectIntent('stop', idle, {})).toBe('opt_out');
    expect(detectIntent('mau chat admin', idle, {})).toBe('human');
    expect(detectIntent('ya kak', { step: 'confirm_cancel' }, {})).toBe(
      'affirm',
    );
  });
});

describe('extractEntities', () => {
  it('mengambil tanggal relatif, jam, dan barber', () => {
    const entities = extractEntities('besok jam 4 sama alin', {
      catalog,
      now,
    });

    expect(entities.localDate).toBe('2026-11-21');
    expect(entities.time).toBe('16:00');
    expect(entities.barberExternalId).toBe('b1');
  });

  it('mencocokkan nama layanan lengkap', () => {
    expect(
      extractEntities('cukur + cuci ya', { catalog, now }).serviceExternalId,
    ).toBe('s2');
  });

  it('tidak menebak jika layanan ambigu', () => {
    expect(extractEntities('cukur', { catalog, now }).serviceExternalId).toBe(
      undefined,
    );
  });

  it('mendeteksi kode booking', () => {
    expect(
      extractEntities('cek BK261121001', { catalog, now }).bookingCode,
    ).toBe('BK261121001');
  });
});

describe('parseLocalDate', () => {
  it('mengerti hari ini, besok, dan lusa', () => {
    expect(parseLocalDate('hari ini', '2026-11-20')).toBe('2026-11-20');
    expect(parseLocalDate('besok', '2026-11-20')).toBe('2026-11-21');
    expect(parseLocalDate('lusa', '2026-11-20')).toBe('2026-11-22');
  });

  it('mengerti nama hari', () => {
    expect(parseLocalDate('jumat', '2026-11-20')).toBe('2026-11-20');
    expect(parseLocalDate('senin', '2026-11-20')).toBe('2026-11-23');
  });

  it('mengerti format 21/11 dan 21 november', () => {
    expect(parseLocalDate('21/11', '2026-11-20')).toBe('2026-11-21');
    expect(parseLocalDate('21 november', '2026-11-20')).toBe('2026-11-21');
  });

  it('menggulung tanggal lampau ke tahun depan', () => {
    expect(parseLocalDate('21/11', '2026-12-01')).toBe('2027-11-21');
  });
});

describe('parseTime', () => {
  it('mengerti format 24 jam', () => {
    expect(parseTime('jam 16:30')).toBe('16:30');
    expect(parseTime('16.00')).toBe('16:00');
  });

  it('mengubah jam 1-7 menjadi sore', () => {
    expect(parseTime('jam 4')).toBe('16:00');
  });

  it('mengerti bagian hari', () => {
    expect(parseTime('besok sore')).toBe('16:00');
    expect(parseTime('pagi')).toBe('09:00');
  });

  it('mengembalikan undefined jika tidak ada jam', () => {
    expect(parseTime('besok ya')).toBeUndefined();
  });
});
