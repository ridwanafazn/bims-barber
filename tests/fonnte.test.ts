import { describe, expect, it } from 'vitest';
import { extractFonnteMessages } from '@/lib/wa/fonnte';

describe('Fonnte webhook', () => {
  it('menormalkan pesan teks', () => {
    const result = extractFonnteMessages({
      sender: '628123456789',
      message: 'Halo, mau booking',
      name: 'Ridwan',
      id: 'abc-1',
      device: '628111',
    });

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]).toMatchObject({
      waMessageId: 'abc-1',
      from: '628123456789',
      text: 'Halo, mau booking',
      profileName: 'Ridwan',
      phoneNumberId: '628111',
      type: 'text',
    });
  });

  it('mendukung payload yang dibungkus data', () => {
    const result = extractFonnteMessages({
      data: {
        sender: '628123456789',
        message: 'tes',
        name: 'Ridwan',
      },
    });
    expect(result.messages).toHaveLength(1);
    expect(result.messages[0].text).toBe('tes');
  });

  it('mengabaikan pesan grup dan status', () => {
    expect(
      extractFonnteMessages({
        sender: '1203630@g.us',
        message: 'grup',
      }).messages,
    ).toHaveLength(0);

    expect(
      extractFonnteMessages({ sender: '6281', status: 'sent' }).statusCount,
    ).toBe(1);
  });
});
