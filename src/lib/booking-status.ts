export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'no_show';

/** Pelanggan hanya boleh batal / ganti jadwal paling lambat 1 jam sebelum mulai. */
export const CUSTOMER_CHANGE_CUTOFF_MIN = 60;

export function canCustomerChange(input: {
  status: BookingStatus;
  startAt: Date;
  now: Date;
}): { ok: true } | { ok: false; reason: string } {
  if (input.status !== 'pending' && input.status !== 'confirmed') {
    return { ok: false, reason: 'Booking ini sudah tidak aktif.' };
  }
  const limit =
    input.startAt.getTime() - CUSTOMER_CHANGE_CUTOFF_MIN * 60_000;
  if (input.now.getTime() > limit) {
    return {
      ok: false,
      reason:
        'Perubahan hanya bisa sampai 1 jam sebelum jadwal. Hubungi kasir BIMS.',
    };
  }
  return { ok: true };
}

const TERMINAL = new Set<BookingStatus>(['completed', 'cancelled', 'no_show']);

export function canTransitionBookingStatus(input: {
  from: BookingStatus;
  to: BookingStatus;
  startAt: Date;
  now: Date;
}): { ok: true } | { ok: false; reason: string } {
  const { from, to, startAt, now } = input;

  if (from === to) return { ok: false, reason: 'Status sudah sama.' };
  if (TERMINAL.has(from)) {
    return { ok: false, reason: 'Booking yang sudah selesai tidak bisa diubah.' };
  }

  if (to === 'confirmed') {
    return from === 'pending'
      ? { ok: true }
      : { ok: false, reason: 'Hanya booking pending yang bisa dikonfirmasi.' };
  }

  if (to === 'completed') {
    return from === 'pending' || from === 'confirmed'
      ? { ok: true }
      : { ok: false, reason: 'Status ini tidak bisa diselesaikan.' };
  }

  if (to === 'cancelled') {
    return { ok: true };
  }

  if (to === 'no_show') {
    if (now.getTime() < startAt.getTime()) {
      return {
        ok: false,
        reason: 'Tidak hadir hanya bisa ditandai setelah jam booking.',
      };
    }
    return { ok: true };
  }

  return { ok: false, reason: 'Transisi status tidak valid.' };
}
