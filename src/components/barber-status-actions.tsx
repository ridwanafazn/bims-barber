'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateBookingStatusAction } from '@/app/cashier/actions';

export function BarberStatusActions({
  bookingId,
  startAt,
}: {
  bookingId: string;
  startAt: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function mark(status: 'completed' | 'no_show') {
    startTransition(async () => {
      const result = await updateBookingStatusAction({ bookingId, status });
      if (!result.ok) {
        setToast(result.error ?? 'Gagal mengubah status.');
        return;
      }
      setToast(status === 'completed' ? 'Ditandai selesai.' : 'Ditandai tidak hadir.');
      router.refresh();
    });
  }

  const started = new Date(startAt).getTime() <= Date.now();

  return (
    <div className="status-actions">
      <button
        type="button"
        className="status-action is-done"
        onClick={() => mark('completed')}
        disabled={pending}
      >
        Selesai
      </button>
      {started ? (
        <button
          type="button"
          className="status-action"
          onClick={() => mark('no_show')}
          disabled={pending}
        >
          Tidak hadir
        </button>
      ) : null}
      {toast ? (
        <div className="action-toast" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
