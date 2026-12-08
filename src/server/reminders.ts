import { and, eq, gte, inArray, lt } from 'drizzle-orm';
import { getDb } from '@/db/client';
import {
  analyticsEvents,
  barbers,
  bookings,
  conversations,
  customers,
  messages,
  reminders,
  services,
} from '@/db/schema';
import { logger } from '@/lib/logger';
import {
  addDaysToDateKey,
  formatDateKeyId,
  getZonedParts,
  toDateKey,
  zonedDateTimeToUtc,
} from '@/lib/time';
import {
  sendTemplateMessage,
  sendTextMessage,
  waProvider,
} from '@/lib/wa/client';
import { enqueueJob } from './jobs/queue';
import { getOrCreateOpenConversation } from './conversations';

export const REMINDER_KIND = 'h_minus_1';

export function buildReminderText(input: {
  time: string;
  barberName: string;
}): string {
  return `Halo kak, besok jam ${input.time} kamu ada jadwal di BIMS sama ${input.barberName}.\n\nMasih jadi? Balas YA / UBAH / BATAL.`;
}

export function buildReminderTemplateParams(input: {
  name: string;
  dateLabel: string;
  time: string;
  barberName: string;
}): string[] {
  return [input.name, input.dateLabel, input.time, input.barberName];
}

export function isWindowOpen(
  now: Date,
  windowExpiresAt: Date | null,
): boolean {
  return Boolean(windowExpiresAt && windowExpiresAt.getTime() > now.getTime());
}

function reminderHour(): number {
  const parsed = Number.parseInt(process.env.REMINDER_HOUR ?? '10', 10);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 23 ? parsed : 10;
}

/**
 * Membuat reminder H-1 untuk booking besok. Idempoten berkat dedupe_key.
 * Dijalankan setiap tick cron.
 */
export async function scheduleH1Reminders(now = new Date()): Promise<{
  candidates: number;
  created: number;
}> {
  const db = getDb();
  const today = toDateKey(now);
  const targetDate = addDaysToDateKey(today, 1);
  const dayStart = zonedDateTimeToUtc(targetDate, 0);
  const dayEnd = zonedDateTimeToUtc(addDaysToDateKey(targetDate, 1), 0);

  const candidates = await db
    .select({
      bookingId: bookings.id,
      customerId: bookings.customerId,
      externalId: bookings.externalId,
    })
    .from(bookings)
    .where(
      and(
        inArray(bookings.status, ['pending', 'confirmed']),
        gte(bookings.startAt, dayStart),
        lt(bookings.startAt, dayEnd),
      ),
    )
    .limit(200);

  let scheduledAt = zonedDateTimeToUtc(today, reminderHour() * 60);
  if (scheduledAt.getTime() < now.getTime()) scheduledAt = now;

  const templateName = process.env.WA_REMINDER_TEMPLATE ?? null;
  let created = 0;

  for (const booking of candidates) {
    if (!booking.externalId) continue;

    const dedupeKey = `h1:${booking.bookingId}`;

    const inserted = await db
      .insert(reminders)
      .values({
        bookingId: booking.bookingId,
        customerId: booking.customerId,
        kind: 'h_minus_1',
        scheduledAt,
        status: 'scheduled',
        templateName,
        dedupeKey,
      })
      .onConflictDoNothing({ target: reminders.dedupeKey })
      .returning({ id: reminders.id });

    let reminderId = inserted[0]?.id;

    // Jika reminder sudah ada tetapi job-nya hilang (mis. enqueue gagal),
    // pastikan job tetap dibuat pada tick berikutnya.
    if (!reminderId) {
      const [existing] = await db
        .select({ id: reminders.id })
        .from(reminders)
        .where(eq(reminders.dedupeKey, dedupeKey))
        .limit(1);
      reminderId = existing?.id;
    }

    if (!reminderId) continue;
    if (inserted.length > 0) created += 1;

    await enqueueJob({
      type: 'reminder.send',
      payload: { reminderId },
      runAt: scheduledAt,
      dedupeKey: `reminder:${reminderId}`,
      maxAttempts: 4,
    });
  }

  return { candidates: candidates.length, created };
}

export async function sendReminder(reminderId: string): Promise<void> {
  const db = getDb();

  const [row] = await db
    .select({
      reminder: reminders,
      booking: bookings,
      customer: customers,
      serviceName: services.name,
      barberName: barbers.name,
    })
    .from(reminders)
    .innerJoin(bookings, eq(bookings.id, reminders.bookingId))
    .innerJoin(customers, eq(customers.id, reminders.customerId))
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .where(eq(reminders.id, reminderId))
    .limit(1);

  if (!row) return;
  if (row.reminder.status !== 'scheduled') return;

  if (
    row.booking.status !== 'pending' &&
    row.booking.status !== 'confirmed'
  ) {
    await markSkipped(reminderId, 'BOOKING_NOT_ACTIVE');
    return;
  }

  const { conversation } = await getOrCreateOpenConversation(
    row.customer.id,
    row.customer.waNumber,
  );

  const now = new Date();
  const parts = getZonedParts(row.booking.startAt);
  const time = `${String(parts.hour).padStart(2, '0')}:${String(
    parts.minute,
  ).padStart(2, '0')}`;
  const dateLabel = formatDateKeyId(toDateKey(row.booking.startAt));
  const name =
    row.customer.displayName ?? row.customer.waProfileName ?? 'kak';
  const text = buildReminderText({ time, barberName: row.barberName });

  const templateName = process.env.WA_REMINDER_TEMPLATE;
  const windowOpen = isWindowOpen(now, conversation.windowExpiresAt);
  const provider = waProvider();
  const useText = provider === 'fonnte' || windowOpen;

  let sent: { messageId: string | null };

  if (useText) {
    sent = await sendTextMessage(row.customer.waNumber, text);
  } else if (templateName) {
    sent = await sendTemplateMessage(
      row.customer.waNumber,
      templateName,
      process.env.WA_REMINDER_LANG ?? 'id',
      buildReminderTemplateParams({
        name,
        dateLabel,
        time,
        barberName: row.barberName,
      }),
    );
  } else {
    await markSkipped(reminderId, 'TEMPLATE_REQUIRED');
    logger.warn('reminder.template_missing', {
      reminderId,
      customerId: row.customer.id,
    });
    return;
  }

  await db
    .update(reminders)
    .set({ status: 'sent', sentAt: new Date() })
    .where(eq(reminders.id, reminderId));

  await db.insert(messages).values({
    conversationId: conversation.id,
    waMessageId: sent.messageId,
    direction: 'out',
    type: !useText && templateName ? 'template' : 'text',
    body: text,
    templateName: templateName ?? null,
    status: 'sent',
  });

  const currentState = (conversation.state ?? { step: 'idle' }) as Record<
    string,
    unknown
  >;

  const canChangeState =
    conversation.status === 'bot' &&
    (currentState.step === 'idle' || currentState.step === 'reminder_confirm');

  await db
    .update(conversations)
    .set({
      lastMessageAt: new Date(),
      ...(canChangeState
        ? {
            state: {
              ...currentState,
              step: 'reminder_confirm',
              reminderBookingId: row.booking.externalId,
              draft: undefined,
              pendingAction: undefined,
            },
          }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(conversations.id, conversation.id));

  await db.insert(analyticsEvents).values({
    name: 'reminder_sent',
    customerId: row.customer.id,
    bookingId: row.booking.id,
    props: {
      kind: REMINDER_KIND,
      channel: useText ? 'text' : 'template',
    },
  });
}

export async function markReminderFailed(
  reminderId: string,
  error: string,
): Promise<void> {
  try {
    const db = getDb();
    const updated = await db
      .update(reminders)
      .set({ status: 'failed' })
      .where(
        and(
          eq(reminders.id, reminderId),
          eq(reminders.status, 'scheduled'),
        ),
      )
      .returning({ id: reminders.id });

    if (updated.length === 0) return;

    await db.insert(analyticsEvents).values({
      name: 'reminder_failed',
      props: { reminderId, error: error.slice(0, 300) },
    });
  } catch (cause) {
    logger.warn('reminder.mark_failed_error', {
      reminderId,
      error: cause instanceof Error ? cause.message : String(cause),
    });
  }
}

async function markSkipped(reminderId: string, reason: string): Promise<void> {
  const db = getDb();
  await db
    .update(reminders)
    .set({ status: 'skipped' })
    .where(eq(reminders.id, reminderId));

  logger.info('reminder.skipped', { reminderId, reason });
}
