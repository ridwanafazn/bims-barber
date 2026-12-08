import { describe, expect, it } from 'vitest';
import { maskPhone, normalizePhone } from '@/lib/phone';

describe('normalizePhone', () => {
  it('mengubah awalan 0 menjadi 62', () => {
    expect(normalizePhone('0812-3456-7890')).toBe('6281234567890');
  });

  it('mempertahankan nomor yang sudah memakai 62', () => {
    expect(normalizePhone('+62 812 3456 7890')).toBe('6281234567890');
  });

  it('menambahkan 62 untuk awalan 8', () => {
    expect(normalizePhone('81234567890')).toBe('6281234567890');
  });

  it('membuang karakter non-digit', () => {
    expect(normalizePhone('whatsapp:+62 (812) 3456 7890')).toBe('6281234567890');
  });

  it('menolak nomor kosong atau terlalu pendek', () => {
    expect(() => normalizePhone('')).toThrow();
    expect(() => normalizePhone('123')).toThrow();
  });

  it('menyamarkan nomor untuk log', () => {
    expect(maskPhone('6281234567890')).toBe('6281****890');
  });

  it('menangani variasi ketikan pelanggan', () => {
    expect(normalizePhone('0812 3456 7890')).toBe('6281234567890');
    expect(normalizePhone('+62-812-3456-7890')).toBe('6281234567890');
    expect(normalizePhone('  6281234567890  ')).toBe('6281234567890');
  });

  it('nomor yang sama dari format berbeda menjadi satu pelanggan', () => {
    expect(normalizePhone('085156020535')).toBe(normalizePhone('+62 851-5602-0535'));
  });
});
