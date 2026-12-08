'use client';

import { useState } from 'react';

type Booking = {
  externalId: string;
  status: string;
  startAt: string;
  serviceName: string;
  serviceExternalId: string;
  barberName: string;
  barberExternalId: string;
  customerName: string | null;
  note: string | null;
};

const STATUS_LABEL: Record<string, string> = {
  pending: 'Menunggu konfirmasi',
  confirmed: 'Terkonfirmasi',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
  no_show: 'Tidak hadir',
};

type Slot = { startAt: string; label: string; available: boolean };

const CHANGE_CUTOFF_MS = 60 * 60_000;

function todayKey(offsetDays = 0): string {
  const date = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(
    date,
  );
}

function dateTimeLabel(iso: string): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function ManageBookingForm() {
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState('');
  const [changing, setChanging] = useState(false);
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [chosen, setChosen] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  async function loadSlots(day: string) {
    if (!booking) return;
    setDate(day);
    setChosen('');
    setSlots([]);
    if (!day) return;
    setSlotsLoading(true);
    try {
      const response = await fetch(
        `/api/booking/availability?service=${encodeURIComponent(
          booking.serviceExternalId,
        )}&barber=${encodeURIComponent(
          booking.barberExternalId,
        )}&date=${day}`,
        { cache: 'no-store' },
      );
      const data = (await response.json()) as {
        slots?: Slot[];
        error?: string;
      };
      if (!response.ok) {
        setError(data.error ?? 'Gagal memuat jam.');
        return;
      }
      setSlots(data.slots ?? []);
    } catch {
      setError('Tidak bisa menghubungi server. Coba lagi.');
    } finally {
      setSlotsLoading(false);
    }
  }

  async function reschedule() {
    if (!booking || !chosen) return;
    setError('');
    setSaving(true);
    try {
      const response = await fetch('/api/booking/reschedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: booking.externalId,
          phone,
          startAt: chosen,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        booking?: { startAt: string };
      };
      if (!response.ok || !data.booking) {
        setError(data.error ?? 'Gagal mengganti jadwal.');
        return;
      }
      setBooking({ ...booking, startAt: data.booking.startAt });
      setChanging(false);
      setNotice('Jadwal diganti. Rekap dikirim ke WhatsApp.');
    } catch {
      setError('Tidak bisa menghubungi server. Coba lagi.');
    } finally {
      setSaving(false);
    }
  }

  async function lookup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    setChanging(false);
    setBooking(null);
    setLoading(true);

    try {
      const response = await fetch(
        `/api/booking/manage?code=${encodeURIComponent(
          code.trim(),
        )}&phone=${encodeURIComponent(phone.trim())}`,
        { cache: 'no-store' },
      );
      const data = (await response.json()) as {
        booking?: Booking;
        error?: string;
      };

      if (!response.ok || !data.booking) {
        setError(data.error ?? 'Booking tidak ditemukan.');
        return;
      }

      setBooking(data.booking);
    } catch {
      setError('Tidak bisa menghubungi server. Coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  async function cancel() {
    if (!booking) return;
    setError('');
    setCancelling(true);

    try {
      const response = await fetch('/api/booking/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: booking.externalId, phone }),
      });
      const data = (await response.json()) as { error?: string };

      if (!response.ok) {
        setError(data.error ?? 'Gagal membatalkan booking.');
        return;
      }

      setBooking({ ...booking, status: 'cancelled' });
    } catch {
      setError('Tidak bisa menghubungi server. Coba lagi.');
    } finally {
      setCancelling(false);
    }
  }

  if (booking) {
    const canCancel =
      (booking.status === 'pending' || booking.status === 'confirmed') &&
      new Date(booking.startAt).getTime() - CHANGE_CUTOFF_MS > Date.now();

    return (
      <div className="booking-card">
        <div className="booking-manage-head">
          <div>
            <span className={`booking-status is-${booking.status}`}>
              {STATUS_LABEL[booking.status] ?? booking.status}
            </span>
            <h2>{booking.externalId}</h2>
          </div>
          <button
            className="btn btn-ghost btn-sm"
            type="button"
            onClick={() => {
              setBooking(null);
              setCode('');
              setPhone('');
              setError('');
            }}
          >
            Cari lain
          </button>
        </div>

        <dl className="booking-summary">
          <div>
            <dt>Layanan</dt>
            <dd>{booking.serviceName}</dd>
          </div>
          <div>
            <dt>Barber</dt>
            <dd>{booking.barberName}</dd>
          </div>
          <div>
            <dt>Waktu</dt>
            <dd>{dateTimeLabel(booking.startAt)}</dd>
          </div>
          {booking.customerName ? (
            <div>
              <dt>Nama</dt>
              <dd>{booking.customerName}</dd>
            </div>
          ) : null}
          {booking.note ? (
            <div>
              <dt>Catatan</dt>
              <dd>{booking.note}</dd>
            </div>
          ) : null}
        </dl>

        {error ? (
          <p className="booking-error" role="alert">
            {error}
          </p>
        ) : null}

        {notice ? <p className="booking-hint">{notice}</p> : null}

        {canCancel && changing ? (
          <div className="booking-field">
            <label htmlFor="manage-date">Pilih tanggal baru</label>
            <input
              id="manage-date"
              type="date"
              min={todayKey()}
              max={todayKey(30)}
              value={date}
              onChange={(event) => loadSlots(event.target.value)}
            />
            {slotsLoading ? <p className="booking-hint">Memuat jam…</p> : null}
            {slots.length > 0 ? (
              <div className="slot-grid" role="group" aria-label="Jam tersedia">
                {slots.map((slot) => (
                  <button
                    key={slot.startAt}
                    type="button"
                    className={`slot ${chosen === slot.startAt ? 'is-selected' : ''} ${
                      slot.available ? '' : 'is-unavailable'
                    }`}
                    aria-pressed={chosen === slot.startAt}
                    disabled={!slot.available}
                    onClick={() => setChosen(slot.startAt)}
                  >
                    <span className="slot-time">{slot.label}</span>
                    {slot.available ? null : (
                      <span className="slot-note">Penuh</span>
                    )}
                  </button>
                ))}
              </div>
            ) : null}
            <button
              className="btn btn-primary btn-block"
              type="button"
              onClick={reschedule}
              disabled={!chosen || saving}
            >
              {saving ? 'Menyimpan…' : 'Simpan jadwal baru'}
            </button>
            <button
              className="btn btn-ghost btn-block"
              type="button"
              onClick={() => setChanging(false)}
              disabled={saving}
            >
              Tutup
            </button>
          </div>
        ) : canCancel ? (
          <>
            <button
              className="btn btn-primary btn-block"
              type="button"
              onClick={() => {
                setNotice('');
                setChanging(true);
              }}
            >
              Ganti jadwal
            </button>
            <button
              className="btn btn-ghost btn-block booking-danger"
              type="button"
              onClick={cancel}
              disabled={cancelling}
            >
              {cancelling ? 'Membatalkan…' : 'Batalkan booking'}
            </button>
          </>
        ) : (
          <p className="booking-hint">
            Perubahan hanya bisa sampai 1 jam sebelum jadwal. Hubungi kasir
            BIMS kalau perlu bantuan.
          </p>
        )}
      </div>
    );
  }

  return (
    <form className="booking-card" onSubmit={lookup}>
      <div className="booking-field">
        <label htmlFor="manage-code">Kode booking</label>
        <input
          id="manage-code"
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          placeholder="BK..."
          required
        />
      </div>

      <div className="booking-field">
        <label htmlFor="manage-phone">Nomor WhatsApp</label>
        <input
          id="manage-phone"
          type="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="08xxxxxxxxxx"
          inputMode="tel"
          required
        />
      </div>

      {error ? (
        <p className="booking-error" role="alert">
          {error}
        </p>
      ) : null}

      <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
        {loading ? 'Mencari…' : 'Cari booking'}
      </button>
    </form>
  );
}
