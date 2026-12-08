import { bookingConfig } from '@/lib/config';
import { logger } from '@/lib/logger';
import { sendTextMessage } from '@/lib/wa/client';
import { formatDateKeyId, getZonedParts, toDateKey } from '@/lib/time';
import { countRecentBookings, findBookingByCode } from './service';

type RecapKind = 'created' | 'cancelled' | 'rescheduled';

/**
 * Rekap WhatsApp setelah aktivitas di web. Best-effort: kegagalan kirim
 * tidak boleh menggagalkan booking.
 */
export async function sendBookingRecap(
  kind: RecapKind,
  code: string,
): Promise<void> {
  try {
    const booking = await findBookingByCode(code);
    if (!booking) return;

    // Batasi rekap "dibuat": nomor sembarang tidak boleh dibanjiri pesan.
    if (kind === 'created') {
      const recent = await countRecentBookings(booking.customerId);
      if (recent > 1) {
        logger.warn('booking.recap_skipped_cooldown', { code });
        return;
      }
    }

    const parts = getZonedParts(booking.startAt, bookingConfig.timeZone);
    const time = `${String(parts.hour).padStart(2, '0')}.${String(
      parts.minute,
    ).padStart(2, '0')}`;
    const date = formatDateKeyId(
      toDateKey(booking.startAt, bookingConfig.timeZone),
    );
    const name = booking.customerName ?? 'kak';
    const site = process.env.NEXT_PUBLIC_SITE_URL ?? '';
    // Tautan langsung: kode dan nomor sudah terisi, halaman kelola langsung mencari.
    const manageUrl = `${site}/booking/manage?code=${encodeURIComponent(
      booking.externalId ?? code,
    )}&phone=${encodeURIComponent(booking.customerPhone)}`;
    const detail = `• ${date} · ${time}\n• ${booking.serviceName} sama ${booking.barberName}\n• Kode: ${booking.externalId}`;

    const text =
      kind === 'created'
        ? `Halo ${name}, booking BIMS kamu tercatat ✅\n${detail}\n\nBayar di tempat. Mau batal atau cek lagi: ${manageUrl}`
        : kind === 'rescheduled'
          ? `Halo ${name}, jadwal BIMS kamu sudah diganti ✅\n${detail}\n\nBayar di tempat. Cek lagi: ${manageUrl}`
          : `Halo ${name}, booking BIMS kamu sudah dibatalkan.\n${detail}\n\nMau booking lagi: ${site}/booking`;

    await sendTextMessage(booking.customerPhone, text);
  } catch (error) {
    logger.error('booking.recap_failed', {
      code,
      kind,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
