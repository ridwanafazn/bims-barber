import { randomUUID } from 'node:crypto';
import { logger } from '@/lib/logger';
import { handleInbound } from '../handle-inbound';
import { markReminderFailed, sendReminder } from '../reminders';
import {
  claimJobs,
  completeJob,
  failJob,
  reclaimStaleJobs,
  type JobRow,
} from './queue';

const WORKER_ID = `worker-${process.pid}-${randomUUID().slice(0, 8)}`;

async function dispatch(job: JobRow): Promise<void> {
  if (job.type === 'inbound.process') {
    const inboundEventId = job.payload.inboundEventId;
    if (typeof inboundEventId !== 'string') {
      throw new Error('payload.inboundEventId tidak valid');
    }
    await handleInbound(inboundEventId);
    return;
  }

  if (job.type === 'reminder.send') {
    const reminderId = job.payload.reminderId;
    if (typeof reminderId !== 'string') {
      throw new Error('payload.reminderId tidak valid');
    }
    await sendReminder(reminderId);
    return;
  }

  throw new Error(`Tipe job tidak dikenal: ${job.type}`);
}

export async function processJobs(limit = 10): Promise<{
  claimed: number;
  done: number;
  failed: number;
}> {
  await reclaimStaleJobs().catch((error) => {
    logger.warn('queue.reclaim_failed', {
      error: error instanceof Error ? error.message : String(error),
    });
  });

  const jobs = await claimJobs(limit, WORKER_ID);
  let done = 0;
  let failed = 0;

  for (const job of jobs) {
    try {
      await dispatch(job);
      await completeJob(job.id);
      done += 1;
    } catch (error) {
      failed += 1;
      const message = error instanceof Error ? error.message : String(error);
      const { dead } = await failJob(job, message);

      if (dead && job.type === 'reminder.send') {
        const reminderId = job.payload.reminderId;
        if (typeof reminderId === 'string') {
          await markReminderFailed(reminderId, message);
        }
      }

      logger.error('queue.job_failed', {
        jobId: job.id,
        type: job.type,
        attempts: job.attempts,
        dead,
        error: message,
      });
    }
  }

  return { claimed: jobs.length, done, failed };
}
