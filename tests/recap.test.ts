import { beforeEach, describe, expect, it, vi } from 'vitest';

const sendTextMessage = vi.fn();
const findBookingByCode = vi.fn();
const countRecentBookings = vi.fn();

vi.mock('@/lib/wa/client', () => ({ sendTextMessage }));
vi.mock('@/server/booking/service', () => ({
  findBookingByCode,
  countRecentBookings,
}));

const booking = {
  externalId: 'BK261211ABCD1234',
  customerId: 'c1',
  customerPhone: '6285156020535',
  customerName: 'Ridwan',
  serviceName: 'Cukur Saja',
  barberName: 'Krisman',
  startAt: new Date('2026-12-11T03:00:00.000Z'),
};

describe('rekap WhatsApp setelah aktivitas web', () => {
  beforeEach(() => {
    sendTextMessage.mockReset().mockResolvedValue({ messageId: 'x' });
    findBookingByCode.mockReset().mockResolvedValue(booking);
    countRecentBookings.mockReset().mockResolvedValue(1);
  });

  it('mengirim rekap booking dengan kode, jam WIB, layanan, dan barber', async () => {
    const { sendBookingRecap } = await import('@/server/booking/recap');
    await sendBookingRecap('created', booking.externalId);

    expect(sendTextMessage).toHaveBeenCalledOnce();
    const [to, text] = sendTextMessage.mock.calls[0];
    expect(to).toBe('6285156020535');
    expect(text).toContain('BK261211ABCD1234');
    expect(text).toContain('10.00');
    expect(text).toContain('Cukur Saja');
    expect(text).toContain('Krisman');
  });

  it('mengirim rekap pembatalan', async () => {
    const { sendBookingRecap } = await import('@/server/booking/recap');
    await sendBookingRecap('cancelled', booking.externalId);
    expect(sendTextMessage.mock.calls[0][1]).toContain('dibatalkan');
  });

  it('tidak melempar bila pengiriman gagal', async () => {
    sendTextMessage.mockRejectedValue(new Error('fonnte down'));
    const { sendBookingRecap } = await import('@/server/booking/recap');
    await expect(
      sendBookingRecap('created', booking.externalId),
    ).resolves.toBeUndefined();
  });

  it('melewati rekap "dibuat" bila nomor baru saja membuat booking lain', async () => {
    countRecentBookings.mockResolvedValue(2);
    const { sendBookingRecap } = await import('@/server/booking/recap');
    await sendBookingRecap('created', booking.externalId);
    expect(sendTextMessage).not.toHaveBeenCalled();
  });

  it('pembatalan tetap dikirim walau cooldown', async () => {
    countRecentBookings.mockResolvedValue(5);
    const { sendBookingRecap } = await import('@/server/booking/recap');
    await sendBookingRecap('cancelled', booking.externalId);
    expect(sendTextMessage).toHaveBeenCalledOnce();
  });

  it('diam bila booking tidak ditemukan', async () => {
    findBookingByCode.mockResolvedValue(null);
    const { sendBookingRecap } = await import('@/server/booking/recap');
    await sendBookingRecap('created', 'XXX');
    expect(sendTextMessage).not.toHaveBeenCalled();
  });
});
