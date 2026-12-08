import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import {
  analyticsEvents,
  conversations,
  inboundEvents,
  messages,
} from '@/db/schema';
import { logger } from '@/lib/logger';
import { normalizePhone } from '@/lib/phone';
import { markMessageRead, sendTextMessage } from '@/lib/wa/client';
import type { NormalizedInboundMessage } from '@/lib/wa/types';
import { runConversationTurn } from './agent/run';
import { getOrCreateOpenConversation, upsertCustomer } from './conversations';

const WINDOW_MS = 24 * 60 * 60 * 1000;

type StoredPayload = { normalized: NormalizedInboundMessage };

function storedMessage(payload: unknown): NormalizedInboundMessage | null {
  if (!payload || typeof payload !== 'object') return null;
  const normalized = (payload as StoredPayload).normalized;
  if (!normalized || typeof normalized !== 'object') return null;
  if (!normalized.waMessageId || !normalized.from) return null;
  return normalized;
}

export async function handleInbound(inboundEventId: string): Promise<void> {
  const db = getDb();

  const [event] = await db
    .select()
    .from(inboundEvents)
    .where(eq(inboundEvents.id, inboundEventId))
    .limit(1);

  if (!event) {
    logger.warn('inbound.event_missing', { inboundEventId });
    return;
  }
  if (event.processedAt) {
    logger.debug('inbound.already_processed', { inboundEventId });
    return;
  }

  const message = storedMessage(event.payload);
  if (!message) {
    logger.warn('inbound.payload_invalid', { inboundEventId });
    await markProcessed(inboundEventId);
    return;
  }

  let phone: string;
  try {
    phone = normalizePhone(message.from);
  } catch {
    logger.warn('inbound.invalid_phone', { inboundEventId });
    await markProcessed(inboundEventId);
    return;
  }

  const receivedAt = new Date(message.timestamp);
  const customer = await upsertCustomer(phone, message.profileName, receivedAt);
  const { conversation, created } = await getOrCreateOpenConversation(
    customer.id,
    phone,
  );

  await db
    .insert(messages)
    .values({
      conversationId: conversation.id,
      waMessageId: message.waMessageId,
      direction: 'in',
      type: message.type,
      body: message.text,
      status: 'read',
      createdAt: receivedAt,
    })
    .onConflictDoNothing({ target: messages.waMessageId });

  await db
    .update(conversations)
    .set({
      lastMessageAt: receivedAt,
      windowExpiresAt: new Date(receivedAt.getTime() + WINDOW_MS),
      updatedAt: new Date(),
    })
    .where(eq(conversations.id, conversation.id));

  if (created) {
    await db.insert(analyticsEvents).values({
      name: 'conversation_started',
      customerId: customer.id,
      props: { channel: 'whatsapp', is_new_customer: true },
    });
  }

  if (conversation.status === 'human') {
    logger.info('inbound.human_mode', {
      inboundEventId,
      conversationId: conversation.id,
    });
    await markProcessed(inboundEventId);
    return;
  }

  // Tandai sudah dibaca (best effort, tidak boleh menggagalkan balasan).
  try {
    await markMessageRead(message.waMessageId);
  } catch (error) {
    logger.warn('inbound.mark_read_failed', {
      error: error instanceof Error ? error.message : String(error),
    });
  }

  const reply = message.text
    ? (
        await runConversationTurn({
          customer,
          conversation,
          text: message.text,
          now: receivedAt,
        })
      ).reply
    : 'Untuk sementara saya bisa bantu lewat teks ya kak 🙏';

  if (!reply) {
    await markProcessed(inboundEventId);
    return;
  }

  try {
    const sent = await sendTextMessage(phone, reply);

    await db.insert(messages).values({
      conversationId: conversation.id,
      waMessageId: sent.messageId,
      direction: 'out',
      type: 'text',
      body: reply,
      status: 'sent',
    });

    logger.info('inbound.replied', {
      inboundEventId,
      conversationId: conversation.id,
      chunks: sent.chunks,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);

    await db.insert(messages).values({
      conversationId: conversation.id,
      direction: 'out',
      type: 'text',
      body: reply,
      status: 'failed',
      error: errorMessage.slice(0, 500),
    });

    logger.error('inbound.reply_failed', {
      inboundEventId,
      conversationId: conversation.id,
      error: errorMessage,
    });
  }

  await markProcessed(inboundEventId);
}

async function markProcessed(inboundEventId: string): Promise<void> {
  const db = getDb();
  await db
    .update(inboundEvents)
    .set({ processedAt: new Date() })
    .where(eq(inboundEvents.id, inboundEventId));
}
