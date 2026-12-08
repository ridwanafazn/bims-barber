import { and, asc, eq, gte, inArray } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { getDb } from '@/db/client';
import {
  analyticsEvents,
  barbers,
  bookings,
  consentLogs,
  conversations,
  customers,
  services,
} from '@/db/schema';
import type { Customer, Conversation } from '@/db/schema';
import { logger } from '@/lib/logger';
import { toDateKey, getZonedParts } from '@/lib/time';
import { sendTextMessage } from '@/lib/wa/client';
import { getCatalog } from '../catalog';
import {
  cancelBooking,
  confirmBooking as confirmBookingRecord,
  createBooking,
  getSlots,
  rescheduleBooking,
} from '../booking/service';
import { runAgentTurn } from './orchestrator';
import type {
  ActiveBookingView,
  AgentDeps,
  ConversationState,
} from './types';

const FALLBACK_REPLY =
  'Halo kak, pesanmu sudah masuk. Admin kami akan balas sebentar lagi ya 🙏';

type AgentMode = 'off' | 'shadow' | 'live';

export function agentMode(): AgentMode {
  const value = (process.env.AGENT_MODE ?? 'live').toLowerCase();
  if (value === 'off' || value === 'shadow') return value;
  return 'live';
}

export async function runConversationTurn(input: {
  customer: Customer;
  conversation: Conversation;
  text: string;
  now: Date;
}): Promise<{ reply: string; mode: AgentMode; state: ConversationState }> {
  const mode = agentMode();
  const currentState = (input.conversation.state ?? { step: 'idle' }) as ConversationState;

  if (mode === 'off' || !input.text.trim()) {
    return {
      reply: FALLBACK_REPLY,
      mode,
      state: currentState,
    };
  }

  const dryRun = mode === 'shadow';
  const db = getDb();
  const now = input.now;

  let catalog;
  try {
    catalog = await getCatalog();
  } catch (error) {
    logger.error('agent.catalog_unavailable', {
      error: error instanceof Error ? error.message : String(error),
    });
    await markHuman(input.conversation.id);
    await notifyAdmin(input.customer, 'sistem_jadwal_gangguan');
    return {
      reply:
        'Mohon maaf kak, sistem jadwal kami sedang gangguan. Saya sambungkan ke admin dulu ya 🙏',
      mode,
      state: { step: 'awaiting_human' },
    };
  }

  const preferredBarberExternalId = await resolvePreferredBarber(
    input.customer.preferredBarberId,
  );
  const activeBookings = await loadActiveBookings(input.customer.id, now);

  const eventQueue: { name: string; props?: Record<string, unknown> }[] = [];

  const deps: AgentDeps = {
    catalog,
    now,
    customer: {
      id: input.customer.id,
      waNumber: input.customer.waNumber,
      name: input.customer.displayName ?? input.customer.waProfileName,
      preferredBarberExternalId,
      marketingOptIn: input.customer.marketingOptIn,
    },
    activeBookings,
    newIdempotencyKey: () => randomUUID(),
    availability: (args) => getSlots(args),
    createBooking: async (args) => {
      if (dryRun) {
        return {
          externalId: `BK-SHADOW-${Date.now()}`,
          startAt: args.startAt,
        };
      }
      return createBooking({
        customerId: input.customer.id,
        serviceExternalId: args.serviceExternalId,
        barberExternalId: args.barberExternalId,
        startAt: args.startAt,
        note: args.note,
        idempotencyKey: args.idempotencyKey,
        source: 'whatsapp',
      });
    },
    cancelBooking: async (externalId) => {
      if (dryRun) return;
      await cancelBooking(externalId);
    },
    confirmBooking: async (externalId) => {
      if (dryRun) return;
      await confirmBookingRecord(externalId);
    },
    rescheduleBooking: async (externalId, startAt) => {
      if (dryRun) return { externalId, startAt };
      return rescheduleBooking(externalId, startAt);
    },
    handoff: async (reason) => {
      if (dryRun) return;
      await markHuman(input.conversation.id);
      await notifyAdmin(input.customer, reason);
    },
    setMarketingOptIn: async (granted) => {
      if (dryRun) return;
      await db
        .update(customers)
        .set({
          marketingOptIn: granted,
          optedOutAt: granted ? null : new Date(),
          updatedAt: new Date(),
        })
        .where(eq(customers.id, input.customer.id));

      await db.insert(consentLogs).values({
        customerId: input.customer.id,
        kind: 'marketing',
        granted,
        source: 'whatsapp',
      });
    },
    onEvent: (name, props) => {
      eventQueue.push({ name, props });
    },
  };

  let result;
  try {
    result = await runAgentTurn({
      text: input.text,
      state: currentState,
      deps,
    });
  } catch (error) {
    logger.error('agent.turn_failed', {
      error: error instanceof Error ? error.message : String(error),
      conversationId: input.conversation.id,
    });
    await markHuman(input.conversation.id);
    await notifyAdmin(input.customer, 'agent_error');
    return {
      reply:
        'Mohon maaf kak, saya sambungkan ke admin dulu ya biar dibantu langsung 🙏',
      mode,
      state: { step: 'awaiting_human' },
    };
  }

  try {
    await db
      .update(conversations)
      .set({
        state: result.state as unknown as Record<string, unknown>,
        updatedAt: new Date(),
      })
      .where(eq(conversations.id, input.conversation.id));
  } catch (error) {
    logger.warn('agent.state_persist_failed', {
      error: error instanceof Error ? error.message : String(error),
    });
  }

  if (dryRun) {
    eventQueue.push({
      name: 'agent_suggestion',
      props: { text: result.reply, step: result.state.step },
    });
  }

  await persistEvents(input.customer.id, eventQueue, dryRun);

  return {
    reply: dryRun ? FALLBACK_REPLY : result.reply,
    mode,
    state: result.state,
  };
}

async function resolvePreferredBarber(
  barberId: string | null,
): Promise<string | null> {
  if (!barberId) return null;
  try {
    const db = getDb();
    const [row] = await db
      .select({ externalId: barbers.externalId })
      .from(barbers)
      .where(eq(barbers.id, barberId))
      .limit(1);
    return row?.externalId ?? null;
  } catch {
    return null;
  }
}

async function loadActiveBookings(
  customerId: string,
  now: Date,
): Promise<ActiveBookingView[]> {
  const db = getDb();

  const rows = await db
    .select({
      externalId: bookings.externalId,
      startAt: bookings.startAt,
      status: bookings.status,
      serviceExternalId: services.externalId,
      serviceName: services.name,
      barberExternalId: barbers.externalId,
      barberName: barbers.name,
    })
    .from(bookings)
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .where(
      and(
        eq(bookings.customerId, customerId),
        inArray(bookings.status, ['pending', 'confirmed']),
        gte(bookings.startAt, new Date(now.getTime() - 60 * 60 * 1000)),
      ),
    )
    .orderBy(asc(bookings.startAt))
    .limit(5);

  return rows
    .filter((row) => Boolean(row.externalId))
    .map((row) => {
      const parts = getZonedParts(row.startAt);
      return {
        externalId: row.externalId as string,
        startAt: row.startAt.toISOString(),
        localDate: toDateKey(row.startAt),
        time: `${String(parts.hour).padStart(2, '0')}:${String(
          parts.minute,
        ).padStart(2, '0')}`,
        serviceExternalId: row.serviceExternalId,
        serviceName: row.serviceName,
        barberExternalId: row.barberExternalId,
        barberName: row.barberName,
        status: row.status,
      };
    });
}

async function persistEvents(
  customerId: string,
  events: { name: string; props?: Record<string, unknown> }[],
  shadow: boolean,
): Promise<void> {
  if (events.length === 0) return;

  try {
    const db = getDb();
    await db.insert(analyticsEvents).values(
      events.map((event) => ({
        name: event.name,
        customerId,
        props: shadow ? { ...event.props, shadow: true } : event.props,
      })),
    );
  } catch (error) {
    logger.warn('agent.analytics_failed', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

async function markHuman(conversationId: string): Promise<void> {
  try {
    const db = getDb();
    await db
      .update(conversations)
      .set({ status: 'human', updatedAt: new Date() })
      .where(eq(conversations.id, conversationId));
  } catch (error) {
    logger.warn('agent.mark_human_failed', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

async function notifyAdmin(
  customer: Customer,
  reason: string,
): Promise<void> {
  const adminNumber = process.env.ADMIN_WA_NUMBER;
  if (!adminNumber) return;

  try {
    await sendTextMessage(
      adminNumber,
      `🔔 Butuh admin\n${
        customer.displayName ?? customer.waProfileName ?? 'Pelanggan'
      } · ${customer.waNumber}\nAlasan: ${reason}`,
    );
  } catch (error) {
    logger.warn('agent.admin_notify_failed', {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
