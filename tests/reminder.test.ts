import { describe, expect, it } from 'vitest';
import {
  buildReminderTemplateParams,
  buildReminderText,
  isWindowOpen,
} from '@/server/reminders';

describe('reminder', () => {
  it('menyusun teks reminder dengan pilihan jawaban', () => {
    const text = buildReminderText({ time: '16:00', barberName: 'Alin' });

    expect(text).toContain('besok jam 16:00');
    expect(text).toContain('Alin');
    expect(text).toContain('YA / UBAH / BATAL');
  });

  it('menyusun parameter template sesuai urutan', () => {
    expect(
      buildReminderTemplateParams({
        name: 'Rian',
        dateLabel: 'Sabtu, 21 November 2026',
        time: '16:00',
        barberName: 'Alin',
      }),
    ).toEqual(['Rian', 'Sabtu, 21 November 2026', '16:00', 'Alin']);
  });

  it('menentukan window 24 jam', () => {
    const now = new Date('2026-11-20T10:00:00Z');

    expect(isWindowOpen(now, new Date('2026-11-20T12:00:00Z'))).toBe(true);
    expect(isWindowOpen(now, new Date('2026-11-20T09:00:00Z'))).toBe(false);
    expect(isWindowOpen(now, null)).toBe(false);
  });
});
