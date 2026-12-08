import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('DATABASE_URL belum diset.');
  process.exit(1);
}

const phone = process.env.CLEANUP_PHONE ?? '6285111199999';
const sql = postgres(url, { prepare: false, max: 3 });

try {
  const deletedBookings = await sql`
    delete from booking
    where customer_id in (select id from customer where wa_number = ${phone})
    returning external_id
  `;
  const deletedCustomers = await sql`
    delete from customer where wa_number = ${phone} returning id
  `;

  console.log(
    `Hapus data uji ${phone}: ${deletedBookings.length} booking, ${deletedCustomers.length} pelanggan.`,
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await sql.end();
}
