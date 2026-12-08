import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL belum diset. Jalankan dengan --env-file=.env.local.');
  process.exit(1);
}

const sql = postgres(url, { prepare: false, max: 3 });

const services = [
  { externalId: 'konsultasi', name: 'Konsultasi', durationMin: 60, price: 0 },
  { externalId: 'cukur-saja', name: 'Cukur Saja', durationMin: 60, price: 0 },
  { externalId: 'cukur-cuci', name: 'Cukur + Cuci', durationMin: 60, price: 0 },
];

const barbers = [
  { externalId: 'alin', name: 'Alin', offDays: [4] },
  { externalId: 'krisman', name: 'Krisman', offDays: [] },
];

const shopHours = [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
  dayOfWeek,
  isClosed: false,
  openTime: '09:00',
  closeTime: '19:00',
}));

try {
  await sql.begin(async (tx) => {
    for (const hour of shopHours) {
      await tx`
        insert into shop_hours (day_of_week, is_closed, open_time, close_time)
        values (${hour.dayOfWeek}, ${hour.isClosed}, ${hour.openTime}, ${hour.closeTime})
        on conflict (day_of_week) do update
          set is_closed = excluded.is_closed,
              open_time = excluded.open_time,
              close_time = excluded.close_time
      `;
    }

    for (const service of services) {
      await tx`
        insert into service (external_id, name, duration_min, price, promo_price, active)
        values (${service.externalId}, ${service.name}, ${service.durationMin}, ${service.price}, null, true)
        on conflict (external_id) do update
          set name = excluded.name,
              duration_min = excluded.duration_min,
              price = excluded.price,
              active = true,
              updated_at = now()
      `;
    }

    for (const barber of barbers) {
      await tx`
        insert into barber (external_id, name, photo_url, active)
        values (${barber.externalId}, ${barber.name}, null, true)
        on conflict (external_id) do update
          set name = excluded.name, active = true, updated_at = now()
      `;

      const [row] = await tx`
        select id from barber where external_id = ${barber.externalId} limit 1
      `;
      if (!row) throw new Error(`Barber ${barber.name} gagal dibuat`);

      for (const dayOfWeek of [0, 1, 2, 3, 4, 5, 6]) {
        await tx`
          insert into barber_schedule (barber_id, day_of_week, is_off, start_time, end_time)
          values (${row.id}, ${dayOfWeek}, ${barber.offDays.includes(dayOfWeek)}, '09:00', '19:00')
          on conflict (barber_id, day_of_week) do update
            set is_off = excluded.is_off,
                start_time = excluded.start_time,
                end_time = excluded.end_time
        `;
      }
    }
  });

  const [counts] = await sql`
    select
      (select count(*)::int from service) as services,
      (select count(*)::int from barber) as barbers,
      (select count(*)::int from barber_schedule) as schedules,
      (select count(*)::int from shop_hours) as hours
  `;

  console.log(
    `Seed selesai: ${counts.services} layanan, ${counts.barbers} barber, ${counts.schedules} jadwal, ${counts.hours} jam toko.`,
  );
  console.log('Harga masih 0 (dikonfirmasi saat booking). Ganti lewat admin/SQL saat harga asli tersedia.');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await sql.end();
}
