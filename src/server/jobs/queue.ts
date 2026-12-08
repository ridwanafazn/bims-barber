import { getSql } from '@/db/client';
import { logger } from '@/lib/logger';

export type JobType = 'inbound.process' | 'reminder.send';

export type JobRow = {
  id: string;
  type: string;
  payload: Record<string, unknown>;
  attempts: number;
  max_attempts: number;
};

export type QueueStats = Record<string, number>;

/**
 * Backoff dalam detik. `attempts` sudah termasuk percobaan yang baru gagal.
 */
export function retryDelaySeconds(attempts: number): number {
  const schedule = [60, 300, 900, 3600];
  const index = Math.min(Math.max(attempts - 1, 0), schedule.length - 1);
  return schedule[index];
}

export async function enqueueJob(input: {
  type: JobType;
  payload: Record<string, unknown>;
  runAt?: Date;
  dedupeKey?: string;
  maxAttempts?: number;
}): Promise<void> {
  const sql = getSql();

  const runAt = input.runAt ? input.runAt.toISOString() : null;

  await sql`
    INSERT INTO job (type, payload, run_at, max_attempts, dedupe_key)
    VALUES (
      ${input.type},
      CAST(${JSON.stringify(input.payload)} AS jsonb),
      COALESCE(${runAt}::timestamptz, now()),
      ${input.maxAttempts ?? 5},
      ${input.dedupeKey ?? null}
    )
    ON CONFLICT (dedupe_key) DO NOTHING
  `;
}

export async function claimJobs(
  limit: number,
  workerId: string,
): Promise<JobRow[]> {
  const sql = getSql();

  const rows = await sql<JobRow[]>`
    UPDATE job
    SET status = 'running',
        locked_at = now(),
        locked_by = ${workerId},
        attempts = attempts + 1,
        updated_at = now()
    WHERE id IN (
      SELECT id
      FROM job
      WHERE status = 'queued' AND run_at <= now()
      ORDER BY run_at ASC
      FOR UPDATE SKIP LOCKED
      LIMIT ${limit}
    )
    RETURNING id, type, payload, attempts, max_attempts
  `;

  return Array.from(rows);
}

export async function completeJob(jobId: string): Promise<void> {
  const sql = getSql();
  await sql`
    UPDATE job
    SET status = 'done', locked_at = NULL, locked_by = NULL, updated_at = now()
    WHERE id = ${jobId}
  `;
}

export async function failJob(
  job: JobRow,
  error: string,
): Promise<{ dead: boolean }> {
  const sql = getSql();
  const message = error.slice(0, 1000);

  if (job.attempts >= job.max_attempts) {
    await sql`
      UPDATE job
      SET status = 'dead', last_error = ${message}, locked_at = NULL,
          locked_by = NULL, updated_at = now()
      WHERE id = ${job.id}
    `;
    return { dead: true };
  }

  const delay = retryDelaySeconds(job.attempts);
  await sql`
    UPDATE job
    SET status = 'queued',
        last_error = ${message},
        run_at = now() + make_interval(secs => ${delay}),
        locked_at = NULL,
        locked_by = NULL,
        updated_at = now()
    WHERE id = ${job.id}
  `;

  return { dead: false };
}

/**
 * Job yang tertahan di `running` karena proses mati dikembalikan ke antrean.
 */
export async function reclaimStaleJobs(): Promise<void> {
  const sql = getSql();
  const result = await sql`
    UPDATE job
    SET status = 'queued', locked_at = NULL, locked_by = NULL, updated_at = now()
    WHERE status = 'running'
      AND locked_at < now() - interval '5 minutes'
  `;

  if (result.count > 0) {
    logger.warn('queue.reclaimed_stale', { count: result.count });
  }
}

export async function queueStats(): Promise<QueueStats> {
  const sql = getSql();
  const rows = await sql<{ status: string; count: string }[]>`
    SELECT status, count(*)::text AS count
    FROM job
    GROUP BY status
  `;

  const stats: QueueStats = { queued: 0, running: 0, done: 0, dead: 0 };
  for (const row of rows) {
    stats[row.status] = Number(row.count);
  }
  return stats;
}
