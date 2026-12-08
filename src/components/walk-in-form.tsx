'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { UserIcon } from '@/components/icons';
import {
  effectivePrice,
  promoWindowLabel,
  rupiah,
} from '@/lib/pricing';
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

type Barber = { externalId: string; name: string };
type Slot = {
  startAt: string;
  label: string;
  localDate: string;
  available: boolean;
  reason: 'past' | 'booked' | 'blocked' | null;
};
type Catalog = { services: Service[]; barbers: Barber[] };
type Result = { externalId: string; startAt: string };

function todayKey(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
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

function priceLabel(service: Service | undefined, slot?: Slot): string {
  if (!service) return '—';
  const price = slot
    ? effectivePrice(service, slot.localDate, timeStringToMinutes(slot.label))
    : service.price;
  return price > 0 ? rupiah(price) : 'Dikonfirmasi saat bayar';
}

export function WalkInForm() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [serviceId, setServiceId] = useState('');
  const [barberId, setBarberId] = useState('');
  const [date, setDate] = useState(todayKey);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [time, setTime] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Result | null>(null);
  const [refresh, setRefresh] = useState(0);
  const idempotencyKey = useRef<string | null>(null);

  useEffect(() => {
    fetch('/api/booking/catalog', { cache: 'no-store' })
      .then((response) => response.json())
      .then((data: Catalog & { error?: string }) => {
        if (data.error) {
          setError(data.error);
          return;
        }
        setCatalog(data);
      })
      .catch(() => setError('Gagal memuat katalog.'));
  }, []);

  useEffect(() => {
    if (!serviceId || !barberId || !date) {
      setSlots([]);
      return;
    }

    const controller = new AbortController();
    setSlotsLoading(true);
    setTime('');

    fetch(
      `/api/booking/availability?service=${encodeURIComponent(
        serviceId,
      )}&barber=${encodeURIComponent(barberId)}&date=${encodeURIComponent(
        date,
      )}`,
      { cache: 'no-store', signal: controller.signal },
    )
      .then((response) => response.json())
      .then((data: { slots?: Slot[]; error?: string }) => {
        if (controller.signal.aborted) return;
        if (data.error) {
          setSlots([]);
          setError(data.error);
          return;
        }
        setSlots(data.slots ?? []);
        setError('');
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Gagal memuat slot.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setSlotsLoading(false);
      });

    return () => controller.abort();
  }, [serviceId, barberId, date, refresh]);

  const service = catalog?.services.find((s) => s.externalId === serviceId);
  const barber = catalog?.barbers.find((b) => b.externalId === barberId);
  const selectedSlot = slots.find((s) => s.startAt === time);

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

      const response = await fetch('/api/staff/bookings', {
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
        booking?: Result;
        error?: string;
      };

      if (!response.ok || !data.booking) {
        idempotencyKey.current = null;
        setError(data.error ?? 'Walk-in gagal disimpan.');
        if (response.status === 409) {
          setTime('');
          setRefresh((v) => v + 1);
        }
        return;
      }

      setResult(data.booking);
    } catch {
      idempotencyKey.current = null;
      setError('Tidak bisa menghubungi server.');
    } finally {
      setLoading(false);
    }
  }

  if (result) {
    return (
      <div className="app-panel fade-in">
        <div className="walkin-success">
          <span className="walkin-success-mark" aria-hidden="true">
            ✓
          </span>
          <div>
            <h2>Walk-in masuk.</h2>
            <p>
              {name} · {service?.name ?? '—'} · {barber?.name ?? '—'}
            </p>
          </div>
        </div>

        <div className="walkin-code">{result.externalId}</div>
        <p className="app-note">
          {dateTimeLabel(result.startAt)} · {priceLabel(service, selectedSlot)}
        </p>

        <div className="app-form-actions">
          <Link className="btn btn-primary" href="/cashier">
            Lihat hari ini
          </Link>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => {
              setResult(null);
              setTime('');
              setNote('');
              setName('');
              setPhone('');
              idempotencyKey.current = null;
              setRefresh((v) => v + 1);
            }}
          >
            Walk-in lagi
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className="app-panel" onSubmit={submit}>
      <div className="app-panel-head">
        <div>
          <span className="app-panel-icon">
            <UserIcon size={18} />
          </span>
          <div>
            <h2>Detail kunjungan</h2>
            <p>Pilih layanan, barber, dan jam, lalu isi data pelanggan.</p>
          </div>
        </div>
      </div>

      <div className="walkin-grid">
        <label>
          Layanan
          <select
            value={serviceId}
            onChange={(event) => setServiceId(event.target.value)}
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
            <span className="walkin-hint">
              {priceLabel(service)}
              {promoWindowLabel(service)
                ? ` · ${promoWindowLabel(service)}`
                : ''}
            </span>
          ) : null}
        </label>

        <label>
          Barber
          <select
            value={barberId}
            onChange={(event) => setBarberId(event.target.value)}
            required
          >
            <option value="">Pilih barber</option>
            {catalog?.barbers.map((item) => (
              <option key={item.externalId} value={item.externalId}>
                {item.name}
              </option>
            ))}
          </select>
        </label>

        <label>
          Tanggal
          <input
            type="date"
            value={date}
            min={todayKey()}
            onChange={(event) => setDate(event.target.value)}
            required
          />
        </label>
      </div>

      <fieldset className="walkin-slots">
        <legend>Jam</legend>
        {slotsLoading ? (
          <p className="walkin-hint">Memuat slot…</p>
        ) : slots.length === 0 ? (
          <p className="walkin-hint">Pilih layanan, barber, dan tanggal.</p>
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
                  disabled={!slot.available}
                  onClick={() => setTime(slot.startAt)}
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
      </fieldset>

      <div className="walkin-grid">
        <label>
          Nama pelanggan
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Nama"
            required
          />
        </label>
        <label>
          Nomor WhatsApp
          <input
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="08xxxxxxxxxx"
            inputMode="tel"
            required
          />
        </label>
        <label>
          Catatan (opsional)
          <input
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Model / permintaan"
          />
        </label>
      </div>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="walkin-summary">
        <span>
          {service?.name ?? '—'} · {barber?.name ?? '—'} ·{' '}
          {selectedSlot?.label ?? '—'}
        </span>
        <strong>{priceLabel(service, selectedSlot)}</strong>
      </div>

      <button className="btn btn-primary" type="submit" disabled={loading}>
        {loading ? 'Menyimpan…' : 'Simpan walk-in'}
      </button>
    </form>
  );
}
