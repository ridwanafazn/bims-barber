import { getSql } from '@/db/client';
import { waProvider } from '@/lib/wa/client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type CheckState = 'ok' | 'missing' | 'error' | 'not_configured';

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error('timeout')), ms),
    ),
  ]);
}

export async function GET(): Promise<Response> {
  const provider = waProvider();
  const waConfigured =
    provider === 'fonnte'
      ? Boolean(
          process.env.FONNTE_TOKEN && process.env.FONNTE_WEBHOOK_SECRET,
        )
      : Boolean(
          process.env.WA_ACCESS_TOKEN &&
            process.env.WA_PHONE_NUMBER_ID &&
            process.env.WA_VERIFY_TOKEN &&
            process.env.WA_APP_SECRET,
        );

  const env = {
    database: Boolean(process.env.DATABASE_URL),
    wa: waConfigured,
    cron: Boolean(process.env.CRON_SECRET),
    auth: Boolean(process.env.ADMIN_SESSION_SECRET),
    admin: Boolean(process.env.ADMIN_PASSWORD),
  };

  let database: CheckState = 'not_configured';
  if (env.database) {
    try {
      await withTimeout(getSql()`select 1 as ok`, 8000);
      database = 'ok';
    } catch {
      database = 'error';
    }
  }

  const checks = {
    database,
    whatsapp: (env.wa ? 'ok' : 'missing') as CheckState,
    cron: (env.cron ? 'ok' : 'missing') as CheckState,
    auth: (env.auth ? 'ok' : 'missing') as CheckState,
    admin: (env.admin ? 'ok' : 'missing') as CheckState,
  };

  const ok =
    checks.database === 'ok' &&
    checks.whatsapp === 'ok' &&
    checks.cron === 'ok' &&
    checks.auth === 'ok';

  return Response.json(
    {
      ok,
      phase: '4',
      service: 'bims-front-desk',
      whatsappProvider: provider,
      botMode: (process.env.AGENT_MODE ?? 'live').toLowerCase(),
      time: new Date().toISOString(),
      checks,
    },
    { status: ok ? 200 : 503 },
  );
}
