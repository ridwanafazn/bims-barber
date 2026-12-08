const baseUrl = process.env.SMOKE_BASE_URL ?? 'http://localhost:3000';
const phone = process.env.SMOKE_PHONE ?? '6285111199999';

function localDateKey(date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

async function json(path, init) {
  const response = await fetch(`${baseUrl}${path}`, init);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      `${init?.method ?? 'GET'} ${path} → ${response.status}: ${
        body.error ?? response.statusText
      }`,
    );
  }
  return body;
}

const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
const date = localDateKey(tomorrow);

console.log(`Target: ${baseUrl}`);
console.log(`Tanggal uji: ${date}`);

const catalog = await json('/api/booking/catalog');
console.log(
  `Katalog: ${catalog.services.length} layanan, ${catalog.barbers.length} barber`,
);
if (!catalog.services.length || !catalog.barbers.length) {
  throw new Error('Katalog kosong.');
}

const service = catalog.services.find((item) => item.externalId === 'cukur-saja')
  ?? catalog.services[0];
const barber = catalog.barbers[0];

const availability = await json(
  `/api/booking/availability?service=${encodeURIComponent(
    service.externalId,
  )}&barber=${encodeURIComponent(barber.externalId)}&date=${date}`,
);
console.log(`Slot tersedia: ${availability.slots.length}`);
if (!availability.slots.length) {
  throw new Error('Tidak ada slot untuk tanggal uji.');
}

const created = await json('/api/booking', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    service: service.externalId,
    barber: barber.externalId,
    startAt: availability.slots[0].startAt,
    name: 'Smoke Test',
    phone,
    note: 'smoke test otomatis',
    idempotencyKey: crypto.randomUUID(),
  }),
});
const code = created.booking.externalId;
console.log(`Dibuat: ${code}`);

const managed = await json(
  `/api/booking/manage?code=${encodeURIComponent(code)}&phone=${encodeURIComponent(
    phone,
  )}`,
);
console.log(
  `Ditemukan: ${managed.booking.status} · ${managed.booking.serviceName} · ${managed.booking.barberName}`,
);

await json('/api/booking/cancel', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ code, phone }),
});

const after = await json(
  `/api/booking/manage?code=${encodeURIComponent(code)}&phone=${encodeURIComponent(
    phone,
  )}`,
);
console.log(`Setelah batal: ${after.booking.status}`);
if (after.booking.status !== 'cancelled') {
  throw new Error('Status akhir bukan cancelled.');
}

console.log('Smoke web booking lulus.');
