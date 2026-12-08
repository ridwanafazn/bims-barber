'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

import { effectivePrice, promoWindowLabel } from '@/lib/pricing';
import { timeStringToMinutes } from '@/lib/time';

type Service = {
  externalId: string;
  name: string;
  durationMin: number;
  price: number;
  promoPrice: number | null;
  promoDays: number[] | null;
  promoStartTime: string | null;
  promoEndTime: string | null;
};

type Barber = {
  externalId: string;
  name: string;
};

type Slot = {
  startAt: string;
  label: string;
  localDate: string;
  available: boolean;
  reason: 'past' | 'booked' | 'blocked' | null;
};

type Catalog = {
  services: Service[];
  barbers: Barber[];
};

type BookingResult = {
  externalId: string;
  startAt: string;
};

function localDateKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function rupiah(value: number): string {
  return `Rp ${value.toLocaleString('id-ID')}`;
}

function priceLabel(service: Service | undefined, slot?: Slot): string {
  if (!service) return '—';
  const value = slot
    ? effectivePrice(service, slot.localDate, timeStringToMinutes(slot.label))
    : service.price;
  return value > 0 ? rupiah(value) : 'Dikonfirmasi saat booking';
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

export function BookingForm() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [serviceId, setServiceId] = useState('');
  const [barberId, setBarberId] = useState('');
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState<Slot[]>([]);
  const [time, setTime] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [error, setError] = useState('');
  const [slotError, setSlotError] = useState('');
  const [result, setResult] = useState<BookingResult | null>(null);
  const [slotRefresh, setSlotRefresh] = useState(0);
  const idempotencyKey = useRef<string | null>(null);

  useEffect(() => {
    setDate(localDateKey(new Date()));
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetch('/api/booking/catalog', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data: Catalog & { error?: string }) => {
        if (cancelled) return;
        if (data.error) {
          setError(data.error);
          return;
        }
        setCatalog(data);
        if (data.services.length === 1)
          setServiceId(data.services[0].externalId);
        if (data.barbers.length === 1) setBarberId(data.barbers[0].externalId);
      })
      .catch(() => {
        if (!cancelled) setError('Gagal memuat katalog. Coba refresh.');
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!serviceId || !barberId || !date) {
      setSlots([]);
      return;
    }

    const controller = new AbortController();
    setSlotsLoading(true);
    setSlotError('');
    setTime('');

    fetch(
      `/api/booking/availability?service=${encodeURIComponent(
        serviceId,
      )}&barber=${encodeURIComponent(barberId)}&date=${encodeURIComponent(date)}`,
      { cache: 'no-store', signal: controller.signal },
    )
      .then((response) => response.json())
      .then((data: { slots?: Slot[]; error?: string }) => {
        if (controller.signal.aborted) return;
        if (data.error) {
          setSlots([]);
          setSlotError(data.error);
          return;
        }
        setSlots(data.slots ?? []);
        if ((data.slots ?? []).length === 0) {
          setSlotError('Tidak ada jadwal buka di tanggal ini.');
        }
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        setSlots([]);
        setSlotError('Gagal memuat slot. Coba lagi.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setSlotsLoading(false);
      });

    return () => controller.abort();
  }, [serviceId, barberId, date, slotRefresh]);

  const service = catalog?.services.find(
    (item) => item.externalId === serviceId,
  );
  const barber = catalog?.barbers.find((item) => item.externalId === barberId);
  const selectedSlot = slots.find((slot) => slot.startAt === time);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (!selectedSlot) {
      setError('Pilih jam terlebih dahulu.');
      return;
    }
    if (name.trim().length < 2) {
      setError('Nama minimal 2 karakter.');
      return;
    }
    if (phone.trim().length < 8) {
      setError('Nomor WhatsApp belum valid.');
      return;
    }

    setLoading(true);

    try {
      const key =
        idempotencyKey.current ??
        (typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

      idempotencyKey.current = key;

      const response = await fetch('/api/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service: serviceId,
          barber: barberId,
          startAt: selectedSlot.startAt,
          name: name.trim(),
          phone: phone.trim(),
          note: note.trim() || undefined,
          idempotencyKey: key,
        }),
      });

      const data = (await response.json()) as {
        booking?: BookingResult;
        error?: string;
      };

      if (!response.ok || !data.booking) {
        idempotencyKey.current = null;
        setError(data.error ?? 'Booking gagal. Coba lagi.');
        if (response.status === 409) {
          setTime('');
          setSlotRefresh((value) => value + 1);
        }
        return;
      }

      setResult(data.booking);
    } catch {
      idempotencyKey.current = null;
      setError('Tidak bisa menghubungi server. Coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <div className="booking-card booking-success">
        <span className="booking-success-mark" aria-hidden="true">
          ✓
        </span>
        <h2>Booking masuk.</h2>
        <p>
          Sampai ketemu di BIMS. Simpan kode ini untuk melihat atau membatalkan
          booking.
        </p>

        <div className="booking-code">{result.externalId}</div>

        <dl className="booking-summary">
          <div>
            <dt>Layanan</dt>
            <dd>{service?.name ?? '—'}</dd>
          </div>
          <div>
            <dt>Barber</dt>
            <dd>{barber?.name ?? '—'}</dd>
          </div>
          <div>
            <dt>Waktu</dt>
            <dd>{dateTimeLabel(result.startAt)}</dd>
          </div>
          <div>
            <dt>Harga</dt>
            <dd>{priceLabel(service, selectedSlot)}</dd>
          </div>
        </dl>

        <div className="booking-actions">
          <Link className="btn btn-primary" href="/booking/manage">
            Kelola booking
          </Link>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              setResult(null);
              setTime('');
              setNote('');
              idempotencyKey.current = null;
              setSlotRefresh((value) => value + 1);
            }}
          >
            Booking lagi
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className="booking-card" onSubmit={submit}>
      <div className="booking-field">
        <label htmlFor="booking-service">Layanan</label>
        <select
          id="booking-service"
          value={serviceId}
          onChange={(event) => setServiceId(event.target.value)}
          disabled={!catalog}
          required
        >
          <option value="">Pilih layanan</option>
          {catalog?.services.map((item) => (
            <option key={item.externalId} value={item.externalId}>
              {item.name} · {item.durationMin} menit
            </option>
          ))}
        </select>
        {service ? (
          <p className="booking-hint">
            {priceLabel(service)} · {service.durationMin} menit
            {promoWindowLabel(service) ? ` · ${promoWindowLabel(service)}` : ''}
          </p>
        ) : null}
      </div>

      <div className="booking-field">
        <label htmlFor="booking-barber">Barber</label>
        <select
          id="booking-barber"
          value={barberId}
          onChange={(event) => setBarberId(event.target.value)}
          disabled={!catalog}
          required
        >
          <option value="">Pilih barber</option>
          {catalog?.barbers.map((item) => (
            <option key={item.externalId} value={item.externalId}>
              {item.name}
            </option>
          ))}
        </select>
      </div>

      <div className="booking-field">
        <label htmlFor="booking-date">Tanggal</label>
        <input
          id="booking-date"
          type="date"
          value={date}
          min={localDateKey(new Date())}
          max={localDateKey(addDays(new Date(), 30))}
          onChange={(event) => setDate(event.target.value)}
          required
        />
      </div>

      <fieldset className="booking-field booking-slots">
        <legend>Jam</legend>
        {slotsLoading ? (
          <p className="booking-hint">Memuat slot…</p>
        ) : slots.length === 0 ? (
          <p className="booking-hint">
            {slotError || 'Pilih layanan, barber, dan tanggal.'}
          </p>
        ) : (
          <div className="slot-grid">
            {slots.map((slot) => {
              const note =
                slot.reason === 'past'
                  ? 'Lewat'
                  : slot.reason === 'booked' || slot.reason === 'blocked'
                    ? 'Penuh'
                    : 'Tidak tersedia';

              return (
                <button
                  type="button"
                  key={slot.startAt}
                  className={`slot ${
                    time === slot.startAt ? 'is-selected' : ''
                  } ${slot.available ? '' : 'is-unavailable'} ${
                    slot.reason === 'booked' || slot.reason === 'blocked'
                      ? 'is-full'
                      : ''
                  }`}
                  onClick={() => setTime(slot.startAt)}
                  aria-pressed={time === slot.startAt}
                  aria-label={
                    slot.available ? slot.label : `${slot.label}, ${note}`
                  }
                  disabled={!slot.available}
                >
                  <span className="slot-time">{slot.label}</span>
                  {slot.available ? null : (
                    <span className="slot-note">{note}</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
        {!slotsLoading &&
        slots.length > 0 &&
        slots.every((slot) => !slot.available) ? (
          <p className="booking-hint">
            Semua jam di tanggal ini sudah lewat atau penuh. Pilih tanggal lain.
          </p>
        ) : null}
      </fieldset>

      <div className="booking-field">
        <label htmlFor="booking-name">Nama</label>
        <input
          id="booking-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Nama kamu"
          autoComplete="name"
          required
        />
      </div>

      <div className="booking-field">
        <label htmlFor="booking-phone">Nomor WhatsApp</label>
        <input
          id="booking-phone"
          type="tel"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          placeholder="08xxxxxxxxxx"
          autoComplete="tel"
          inputMode="tel"
          required
        />
        <p className="booking-hint">
          Dipakai untuk mengelola booking dan pengingat.
        </p>
      </div>

      <div className="booking-field">
        <label htmlFor="booking-note">Catatan (opsional)</label>
        <textarea
          id="booking-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          rows={2}
          placeholder="Contoh: mau model fade"
        />
      </div>

      <div className="booking-checkout">
        <dl className="booking-summary">
          <div>
            <dt>Layanan</dt>
            <dd>{service?.name ?? '—'}</dd>
          </div>
          <div>
            <dt>Barber</dt>
            <dd>{barber?.name ?? '—'}</dd>
          </div>
          <div>
            <dt>Waktu</dt>
            <dd>{selectedSlot ? selectedSlot.label : '—'}</dd>
          </div>
          <div>
            <dt>Harga</dt>
            <dd>{priceLabel(service, selectedSlot)}</dd>
          </div>
        </dl>

        {error ? (
          <p className="booking-error" role="alert">
            {error}
          </p>
        ) : null}

        <button
          className="btn btn-primary btn-block"
          type="submit"
          disabled={loading}
        >
          {loading ? 'Memproses…' : 'Konfirmasi booking'}
        </button>
      </div>
    </form>
  );
}
