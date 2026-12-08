'use client';

import { useEffect, useState, useTransition } from 'react';
import { updateBookingStatusAction } from '@/app/cashier/actions';
import type { BookingStatus } from '@/lib/booking-status';

const LABEL: Record<string, string> = {
  pending: 'Menunggu',
  confirmed: 'Terkonfirmasi',
  completed: 'Selesai',
  cancelled: 'Batal',
  no_show: 'Tidak hadir',
};

export function BookingStatusActions({
  bookingId,
  initialStatus,
  startAt,
}: {
  bookingId: string;
  initialStatus: BookingStatus;
  startAt: string;
}) {
  const [status, setStatus] = useState<BookingStatus>(initialStatus);
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    setStatus(initialStatus);
  }, [initialStatus]);

  function update(next: BookingStatus) {
    const previous = status;
    setStatus(next);
    startTransition(async () => {
      const result = await updateBookingStatusAction({
        bookingId,
        status: next,
      });
      if (!result.ok) {
        setStatus(previous);
        setToast(result.error ?? 'Gagal mengubah status.');
        return;
      }
      setToast(`Status: ${LABEL[next] ?? next}`);
    });
  }

  const canNoShow =
    new Date(startAt).getTime() <= Date.now() &&
    status !== 'completed' &&
    status !== 'cancelled' &&
    status !== 'no_show';

  const terminal =
    status === 'completed' || status === 'cancelled' || status === 'no_show';

  return (
    <div className="status-actions" data-status={status}>
      <span className={`status-pill is-${status}`}>
        {LABEL[status] ?? status}
      </span>

      {!terminal ? (
        <>
          {status === 'pending' ? (
            <button
              type="button"
              className="status-action is-confirm"
              onClick={() => update('confirmed')}
              disabled={pending}
            >
              Konfirmasi
            </button>
          ) : (
            <button
              type="button"
              className="status-action is-done"
              onClick={() => update('completed')}
              disabled={pending}
            >
              Selesai
            </button>
          )}

          <button
            type="button"
            className="status-action"
            onClick={() => update('no_show')}
            disabled={pending || !canNoShow}
            title={canNoShow ? undefined : 'Bisa setelah jam booking'}
          >
            Tidak hadir
          </button>

          <button
            type="button"
            className="status-action is-cancel"
            onClick={() => update('cancelled')}
            disabled={pending}
          >
            Batal
          </button>
        </>
      ) : null}

      {pending ? <span className="status-spinner" aria-hidden="true" /> : null}

      {toast ? (
        <div className="action-toast" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
