import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres, { type Sql } from 'postgres';
import * as schema from './schema';

let sqlClient: Sql | null = null;
let database: PostgresJsDatabase<typeof schema> | null = null;

function databaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL belum diset. Salin .env.example ke .env.local dan isi koneksi Postgres.',
    );
  }
  return url;
}

/** Lazy singleton — aman dipanggil saat build tanpa koneksi. */
export function getDb(): PostgresJsDatabase<typeof schema> {
  if (!database) {
    sqlClient = postgres(databaseUrl(), {
      max: 5,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
    });
    database = drizzle(sqlClient, { schema });
  }
  return database;
}

/** Untuk health check & query mentah. */
export function getSql(): Sql {
  if (!sqlClient) getDb();
  return sqlClient as Sql;
}

export async function closeDb(): Promise<void> {
  if (sqlClient) {
    await sqlClient.end({ timeout: 5 });
    sqlClient = null;
    database = null;
  }
}
