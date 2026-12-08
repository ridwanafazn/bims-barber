'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getDb } from '@/db/client';
import {
  auditLogs,
  conversations,
  customers,
  messages,
} from '@/db/schema';
import { logger } from '@/lib/logger';
import { sendTextMessage } from '@/lib/wa/client';
import { requireAdmin, signOut } from '@/server/admin-auth';

export async function logoutAction(): Promise<void> {
  await signOut();
  redirect('/login');
}

export async function returnToBotAction(formData: FormData): Promise<void> {
  const session = await requireAdmin();
  const conversationId = String(formData.get('conversationId') ?? '');
  if (!conversationId) return;

  const db = getDb();
  await db
    .update(conversations)
    .set({
      status: 'bot',
      state: { step: 'idle' },
      updatedAt: new Date(),
    })
    .where(eq(conversations.id, conversationId));

  await db.insert(auditLogs).values({
    adminUserId: session.user.id,
    actorRole: session.role,
    actorLabel: session.user.username ?? session.user.phone ?? null,
    action: 'admin.return_to_bot',
    entity: 'conversation',
    entityId: conversationId,
  });

  revalidatePath('/admin');
}

export async function replyAction(formData: FormData): Promise<void> {
  const session = await requireAdmin();

  const conversationId = String(formData.get('conversationId') ?? '');
  const text = String(formData.get('text') ?? '').trim();

  if (!conversationId || !text) {
    redirect('/admin?error=empty');
  }

  const db = getDb();
  const [row] = await db
    .select({
      conversationId: conversations.id,
      waNumber: customers.waNumber,
    })
    .from(conversations)
    .innerJoin(customers, eq(customers.id, conversations.customerId))
    .where(eq(conversations.id, conversationId))
    .limit(1);

  if (!row) {
    redirect('/admin?error=notfound');
  }

  try {
    const sent = await sendTextMessage(row.waNumber, text);

    await db.insert(messages).values({
      conversationId,
      waMessageId: sent.messageId,
      direction: 'out',
      type: 'text',
      body: text,
      status: 'sent',
    });

    await db
      .update(conversations)
      .set({
        status: 'human',
        lastMessageAt: new Date(),
        windowExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        updatedAt: new Date(),
      })
      .where(eq(conversations.id, conversationId));

    await db.insert(auditLogs).values({
      adminUserId: session.user.id,
      actorRole: session.role,
      actorLabel: session.user.username ?? session.user.phone ?? null,
      action: 'admin.reply',
      entity: 'conversation',
      entityId: conversationId,
      diff: { length: text.length },
    });
  } catch (error) {
    logger.error('admin.reply_failed', {
      conversationId,
      error: error instanceof Error ? error.message : String(error),
    });
    redirect('/admin?error=send');
  }

  revalidatePath('/admin');
}
