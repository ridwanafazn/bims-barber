import { describe, expect, it } from 'vitest';
import { csvEscape, toCsv } from '@/lib/csv';

describe('csv', () => {
  it('meng-escape koma, kutip, dan baris baru', () => {
    expect(csvEscape('biasa')).toBe('biasa');
    expect(csvEscape('a,b')).toBe('"a,b"');
    expect(csvEscape('a"b')).toBe('"a""b"');
    expect(csvEscape('a\nb')).toBe('"a\nb"');
  });

  it('menulis header dan baris', () => {
    const csv = toCsv(['nama', 'catatan'], [['Ridwan', 'fade, rapi']]);
    expect(csv).toContain('nama,catatan');
    expect(csv).toContain('Ridwan,"fade, rapi"');
  });
});
