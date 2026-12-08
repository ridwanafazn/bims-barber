import { randomBytes, scryptSync } from 'node:crypto';
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
const password = process.env.ADMIN_PASSWORD;

if (!url) {
  console.error('DATABASE_URL belum diset.');
  process.exit(1);
}
if (!password) {
  console.error('ADMIN_PASSWORD belum diset.');
  process.exit(1);
}

function hashPassword(value) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(value, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 128 * 1024 * 1024,
  }).toString('hex');
  return `scrypt$16384$8$1$${salt}$${hash}`;
}

const sql = postgres(url, { prepare: false, max: 3 });

try {
  const [existing] = await sql`
    select id, username, password_hash
    from admin_user
    where username = 'owner' or role = 'owner'
    order by created_at
    limit 1
  `;

  if (existing) {
    if (!existing.password_hash) {
      await sql`
        update admin_user
        set username = coalesce(username, 'owner'),
            name = coalesce(name, 'Owner BIMS'),
            password_hash = ${hashPassword(password)},
            active = true,
            updated_at = now()
        where id = ${existing.id}
      `;
      console.log('Owner bootstrap: password diisi untuk akun owner yang ada.');
    } else {
      console.log('Owner sudah ada. Password tidak diubah.');
    }
  } else {
    await sql`
      insert into admin_user (username, name, role, active, password_hash)
      values ('owner', 'Owner BIMS', 'owner', true, ${hashPassword(password)})
    `;
    console.log('Owner bootstrap dibuat: username "owner".');
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await sql.end();
}
