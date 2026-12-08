import { after } from 'next/server';
import { getDb } from '@/db/client';
import { inboundEvents } from '@/db/schema';
import { logger } from '@/lib/logger';
import { verifyMetaSignature } from '@/lib/signature';
import { waProvider } from '@/lib/wa/client';
import { extractFonnteMessages } from '@/lib/wa/fonnte';
import { extractInboundMessages } from '@/lib/wa/normalize';
import type { NormalizedInboundMessage } from '@/lib/wa/types';
import { enqueueJob } from '@/server/jobs/queue';
import { processJobs } from '@/server/jobs/worker';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/** Verifikasi webhook Meta. Untuk Fonnte, endpoint cukup hidup. */
export async function GET(request: Request): Promise<Response> {
  if (waProvider() === 'fonnte') {
    return new Response('Fonnte webhook OK', { status: 200 });
  }

  const url = new URL(request.url);
  const mode = url.searchParams.get('hub.mode');
  const token = url.searchParams.get('hub.verify_token');
  const challenge = url.searchParams.get('hub.challenge');

  if (
    mode === 'subscribe' &&
    token &&
    process.env.WA_VERIFY_TOKEN &&
    token === process.env.WA_VERIFY_TOKEN
  ) {
    return new Response(challenge ?? '', {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  return new Response('Forbidden', { status: 403 });
}

function parseWebhookBody(raw: string, contentType: string): unknown {
  if (contentType.includes('application/json') || raw.trim().startsWith('{')) {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  try {
    return Object.fromEntries(new URLSearchParams(raw));
  } catch {
    return null;
  }
}

async function storeAndEnqueue(
  messages: NormalizedInboundMessage[],
  rawPayload: unknown,
): Promise<Response> {
  if (messages.length === 0) {
    return Response.json({ received: true });
  }

  // WhatsApp hanya untuk rekap setelah aktivitas di web. Pesan masuk
  // diabaikan (tanpa balasan bot, tanpa disimpan) kecuali WA_INBOUND_REPLY=on.
  if (process.env.WA_INBOUND_REPLY !== 'on') {
    logger.info('webhook.inbound_ignored', { messages: messages.length });
    return Response.json({ received: true });
  }

  const db = getDb();
  const queued: string[] = [];

  for (const message of messages) {
    try {
      const [event] = await db
        .insert(inboundEvents)
        .values({
          waMessageId: message.waMessageId,
          payload: { raw: rawPayload, normalized: message },
        })
        .onConflictDoUpdate({
          target: inboundEvents.waMessageId,
          set: { waMessageId: inboundEvents.waMessageId },
        })
        .returning({ id: inboundEvents.id });

      if (event) queued.push(event.id);
    } catch (error) {
      logger.error('webhook.persist_failed', {
        error: error instanceof Error ? error.message : String(error),
      });
      return Response.json({ received: false }, { status: 503 });
    }
  }

  for (const id of queued) {
    try {
      await enqueueJob({
        type: 'inbound.process',
        payload: { inboundEventId: id },
        dedupeKey: `inbound:${id}`,
        maxAttempts: 5,
      });
    } catch (error) {
      logger.error('webhook.enqueue_failed', {
        inboundEventId: id,
        error: error instanceof Error ? error.message : String(error),
      });
      return Response.json({ received: false }, { status: 503 });
    }
  }

  if (queued.length > 0) {
    after(async () => {
      try {
        await processJobs(Math.min(queued.length, 5));
      } catch (error) {
        logger.error('webhook.process_failed', {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    });
  }

  return Response.json({ received: true });
}

export async function POST(request: Request): Promise<Response> {
  const provider = waProvider();
  const rawBody = await request.text();

  if (provider === 'fonnte') {
    const secret = process.env.FONNTE_WEBHOOK_SECRET;
    const url = new URL(request.url);
    const provided =
      request.headers.get('x-fonnte-secret') ??
      url.searchParams.get('secret');

    if (!secret) {
      if (process.env.NODE_ENV === 'production') {
        logger.error('webhook.fonnte_secret_missing');
        return Response.json({ received: false }, { status: 500 });
      }
      logger.warn('webhook.fonnte_secret_missing_dev');
    } else if (provided !== secret) {
      logger.warn('webhook.fonnte_invalid_secret');
      return Response.json({ received: false }, { status: 403 });
    }

    const payload = parseWebhookBody(
      rawBody,
      request.headers.get('content-type') ?? '',
    );
    if (!payload) {
      logger.warn('webhook.invalid_payload');
      return Response.json({ received: false }, { status: 400 });
    }

    const { messages, statusCount } = extractFonnteMessages(payload);
    logger.info('webhook.received', {
      provider,
      messages: messages.length,
      statuses: statusCount,
    });

    return storeAndEnqueue(messages, payload);
  }

  const signature = request.headers.get('x-hub-signature-256');
  const appSecret = process.env.WA_APP_SECRET;

  if (!appSecret) {
    logger.error('webhook.missing_app_secret');
    return Response.json({ received: false }, { status: 500 });
  }

  if (!verifyMetaSignature(rawBody, signature, appSecret)) {
    logger.warn('webhook.invalid_signature');
    return Response.json({ received: false }, { status: 403 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    logger.warn('webhook.invalid_json');
    return Response.json({ received: false }, { status: 400 });
  }

  const { messages, statusCount } = extractInboundMessages(payload);

  logger.info('webhook.received', {
    provider,
    messages: messages.length,
    statuses: statusCount,
  });

  return storeAndEnqueue(messages, payload);
}
