import { timingSafeEqual } from 'node:crypto';
import { queueStats } from '@/server/jobs/queue';
import { processJobs } from '@/server/jobs/worker';
import { scheduleH1Reminders } from '@/server/reminders';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const expected = `Bearer ${secret}`;
  const header = request.headers.get('authorization') ?? '';
  if (header.length !== expected.length) return false;

  return timingSafeEqual(
    Buffer.from(header, 'utf8'),
    Buffer.from(expected, 'utf8'),
  );
}

/**
 * Tick cron: reclaim job macet, buat reminder H-1, proses antrean.
 * Dipanggil Vercel Cron setiap 5 menit.
 */
export async function GET(request: Request): Promise<Response> {
  if (!process.env.CRON_SECRET) {
    return Response.json(
      { ok: false, error: 'CRON_SECRET belum diset' },
      { status: 500 },
    );
  }

  if (!authorized(request)) {
    return new Response('Unauthorized', { status: 401 });
  }

  const startedAt = Date.now();

  try {
    const now = new Date();
    const reminders = await scheduleH1Reminders(now);
    const processed = await processJobs(20);
    const queue = await queueStats();

    return Response.json({
      ok: true,
      time: now.toISOString(),
      durationMs: Date.now() - startedAt,
      reminders,
      processed,
      queue,
    });
  } catch (error) {
    return Response.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 },
    );
  }
}
