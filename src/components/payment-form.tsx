'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { voidPaymentAction } from '@/app/cashier/actions';
import { rupiah } from '@/lib/pricing';

type Paid = { amount: number; method: string } | null;

export function PaymentForm({
  bookingId,
  defaultAmount,
  payment,
  status,
}: {
  bookingId: string;
  defaultAmount: number;
  payment: Paid;
  status: string;
}) {
  const router = useRouter();
  const [paid, setPaid] = useState<Paid>(payment);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(
    defaultAmount > 0 ? String(defaultAmount) : '',
  );
  const [method, setMethod] = useState<'cash' | 'qris'>('cash');
  const [toast, setToast] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setPaid(payment);
  }, [payment]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (status === 'cancelled' || status === 'no_show') return null;

  function voidPayment() {
    const reason = window.prompt(
      'Batalkan pembayaran ini? Tulis alasannya (mis. salah nominal):',
    );
    if (reason === null) return;
    startTransition(async () => {
      const result = await voidPaymentAction({ bookingId, reason });
      if (!result.ok) {
        setToast(result.error ?? 'Gagal membatalkan pembayaran.');
        return;
      }
      setPaid(null);
      setToast('Pembayaran dibatalkan. Bisa dibayar ulang.');
      router.refresh();
    });
  }

  if (paid) {
    return (
      <div className="payment-badge">
        <span>Lunas</span>
        <strong>{rupiah(paid.amount)}</strong>
        <small>{paid.method === 'cash' ? 'Cash' : 'QRIS'}</small>
        <button
          type="button"
          className="status-action"
          onClick={voidPayment}
          disabled={pending}
        >
          Batalkan bayar
        </button>
        {toast ? (
          <div className="action-toast" role="status" aria-live="polite">
            {toast}
          </div>
        ) : null}
      </div>
    );
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nominal = Number(amount);
    if (!Number.isInteger(nominal) || nominal <= 0) {
      setToast('Nominal harus lebih dari 0.');
      return;
    }

    startTransition(async () => {
      const response = await fetch('/api/staff/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bookingId, amount: nominal, method }),
      });
      const data = (await response.json()) as {
        error?: string;
        payment?: { amount: number; method: string };
      };

      if (!response.ok || !data.payment) {
        setToast(data.error ?? 'Pembayaran gagal.');
        return;
      }

      setPaid({
        amount: data.payment.amount,
        method: data.payment.method,
      });
      setOpen(false);
      setToast('Pembayaran tercatat.');
      router.refresh();
    });
  }

  return (
    <div className="payment-action">
      {!open ? (
        <button
          type="button"
          className="status-action is-pay"
          onClick={() => setOpen(true)}
        >
          Bayar
        </button>
      ) : (
        <form className="payment-form" onSubmit={submit}>
          <input
            type="number"
            min={1}
            inputMode="numeric"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            placeholder="Nominal"
            aria-label="Nominal pembayaran"
            required
          />
          <select
            value={method}
            onChange={(event) =>
              setMethod(event.target.value === 'qris' ? 'qris' : 'cash')
            }
            aria-label="Metode pembayaran"
          >
            <option value="cash">Cash</option>
            <option value="qris">QRIS</option>
          </select>
          <button
            className="status-action is-done"
            type="submit"
            disabled={pending}
          >
            {pending ? 'Menyimpan…' : 'Simpan'}
          </button>
          <button
            className="status-action"
            type="button"
            onClick={() => setOpen(false)}
            disabled={pending}
          >
            Tutup
          </button>
        </form>
      )}

      {toast ? (
        <div className="action-toast" role="status" aria-live="polite">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
