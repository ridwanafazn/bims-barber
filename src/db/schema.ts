import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/* ------------------------------------------------------------------ */
/* Enums                                                               */
/* ------------------------------------------------------------------ */

export const customerStatusEnum = pgEnum('customer_status', [
  'active',
  'blocked',
  'deleted',
]);

export const bookingStatusEnum = pgEnum('booking_status', [
  'pending',
  'confirmed',
  'completed',
  'cancelled',
  'no_show',
]);

export const bookingSourceEnum = pgEnum('booking_source', [
  'whatsapp',
  'web',
  'walkin',
  'admin',
]);

export const conversationStatusEnum = pgEnum('conversation_status', [
  'bot',
  'human',
  'closed',
]);

export const messageDirectionEnum = pgEnum('message_direction', ['in', 'out']);

export const messageStatusEnum = pgEnum('message_status', [
  'queued',
  'sent',
  'delivered',
  'read',
  'failed',
]);

export const reminderKindEnum = pgEnum('reminder_kind', [
  'h_minus_1',
  'post_visit',
  'winback',
  'waitlist',
]);

export const reminderStatusEnum = pgEnum('reminder_status', [
  'scheduled',
  'sent',
  'skipped',
  'failed',
  'cancelled',
]);

export const paymentMethodEnum = pgEnum('payment_method', ['cash', 'qris']);

export const paymentStatusEnum = pgEnum('payment_status', [
  'paid',
  'refunded',
]);

export const waitlistStatusEnum = pgEnum('waitlist_status', [
  'waiting',
  'offered',
  'converted',
  'expired',
  'cancelled',
]);

export const adminRoleEnum = pgEnum('admin_role', [
  'owner',
  'cashier',
  'barber',
  'admin',
]);

export const jobStatusEnum = pgEnum('job_status', [
  'queued',
  'running',
  'done',
  'dead',
]);

/* ------------------------------------------------------------------ */
/* Operational master data (mirror of Google Sheets)                   */
/* ------------------------------------------------------------------ */

export const barbers = pgTable(
  'barber',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    externalId: text('external_id').notNull(),
    name: text('name').notNull(),
    photoUrl: text('photo_url'),
    active: boolean('active').notNull().default(true),
    commissionType: text('commission_type'),
    commissionValue: integer('commission_value'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('barber_external_id_key').on(t.externalId),
    index('barber_active_idx').on(t.active),
  ],
);

export const barberSchedules = pgTable(
  'barber_schedule',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    barberId: uuid('barber_id')
      .notNull()
      .references(() => barbers.id, { onDelete: 'cascade' }),
    dayOfWeek: smallint('day_of_week').notNull(),
    isOff: boolean('is_off').notNull().default(false),
    startTime: time('start_time'),
    endTime: time('end_time'),
  },
  (t) => [
    uniqueIndex('barber_schedule_day_key').on(t.barberId, t.dayOfWeek),
    index('barber_schedule_barber_idx').on(t.barberId),
  ],
);

export const shopHours = pgTable('shop_hours', {
  dayOfWeek: smallint('day_of_week').primaryKey(),
  isClosed: boolean('is_closed').notNull().default(false),
  openTime: time('open_time'),
  closeTime: time('close_time'),
});

export const services = pgTable(
  'service',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    externalId: text('external_id').notNull(),
    name: text('name').notNull(),
    durationMin: integer('duration_min').notNull(),
    price: integer('price').notNull(),
    promoPrice: integer('promo_price'),
    promoDays: integer('promo_days').array(),
    promoStartTime: time('promo_start_time'),
    promoEndTime: time('promo_end_time'),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('service_external_id_key').on(t.externalId),
    index('service_active_idx').on(t.active),
  ],
);

/* ------------------------------------------------------------------ */
/* Customers & conversations                                            */
/* ------------------------------------------------------------------ */

export const customers = pgTable(
  'customer',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    waNumber: text('wa_number').notNull(),
    waProfileName: text('wa_profile_name'),
    displayName: text('display_name'),
    preferredBarberId: uuid('preferred_barber_id').references(() => barbers.id, {
      onDelete: 'set null',
    }),
    externalCustomerId: text('external_customer_id'),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    lastVisitAt: timestamp('last_visit_at', { withTimezone: true, mode: 'date' }),
    lastInboundAt: timestamp('last_inbound_at', {
      withTimezone: true,
      mode: 'date',
    }),
    marketingOptIn: boolean('marketing_opt_in').notNull().default(false),
    optedOutAt: timestamp('opted_out_at', { withTimezone: true, mode: 'date' }),
    passwordHash: text('password_hash'),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true, mode: 'date' }),
    notes: text('notes'),
    status: customerStatusEnum('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('customer_wa_number_key').on(t.waNumber),
    index('customer_last_visit_idx').on(t.lastVisitAt),
  ],
);

export const conversations = pgTable(
  'conversation',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    waThreadId: text('wa_thread_id').notNull(),
    status: conversationStatusEnum('status').notNull().default('bot'),
    state: jsonb('state')
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    assignedAdminId: uuid('assigned_admin_id'),
    lastMessageAt: timestamp('last_message_at', {
      withTimezone: true,
      mode: 'date',
    }),
    windowExpiresAt: timestamp('window_expires_at', {
      withTimezone: true,
      mode: 'date',
    }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('conversation_customer_idx').on(t.customerId),
    index('conversation_status_idx').on(t.status),
  ],
);

export const messages = pgTable(
  'message',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    waMessageId: text('wa_message_id'),
    direction: messageDirectionEnum('direction').notNull(),
    type: text('type').notNull().default('text'),
    body: text('body'),
    templateName: text('template_name'),
    status: messageStatusEnum('status').notNull().default('queued'),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('message_wa_id_key').on(t.waMessageId),
    index('message_conversation_idx').on(t.conversationId, t.createdAt),
  ],
);

/* ------------------------------------------------------------------ */
/* Bookings                                                             */
/* ------------------------------------------------------------------ */

export const bookings = pgTable(
  'booking',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    externalId: text('external_id'),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'restrict' }),
    barberId: uuid('barber_id')
      .notNull()
      .references(() => barbers.id, { onDelete: 'restrict' }),
    serviceId: uuid('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'restrict' }),
    startAt: timestamp('start_at', { withTimezone: true, mode: 'date' }).notNull(),
    endAt: timestamp('end_at', { withTimezone: true, mode: 'date' }).notNull(),
    blockedUntil: timestamp('blocked_until', {
      withTimezone: true,
      mode: 'date',
    }).notNull(),
    priceSnapshot: integer('price_snapshot').notNull().default(0),
    status: bookingStatusEnum('status').notNull().default('pending'),
    source: bookingSourceEnum('source').notNull().default('whatsapp'),
    note: text('note'),
    idempotencyKey: text('idempotency_key').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('booking_external_id_key').on(t.externalId),
    uniqueIndex('booking_idempotency_key').on(t.idempotencyKey),
    index('booking_barber_start_idx').on(t.barberId, t.startAt),
    index('booking_customer_start_idx').on(t.customerId, t.startAt),
    index('booking_status_start_idx').on(t.status, t.startAt),
  ],
);

export const bookingEvents = pgTable(
  'booking_event',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    actor: text('actor').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('booking_event_booking_idx').on(t.bookingId, t.createdAt)],
);

export const reminders = pgTable(
  'reminder',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    kind: reminderKindEnum('kind').notNull(),
    scheduledAt: timestamp('scheduled_at', {
      withTimezone: true,
      mode: 'date',
    }).notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true, mode: 'date' }),
    status: reminderStatusEnum('status').notNull().default('scheduled'),
    templateName: text('template_name'),
    dedupeKey: text('dedupe_key').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('reminder_dedupe_key').on(t.dedupeKey),
    index('reminder_due_idx').on(t.status, t.scheduledAt),
  ],
);

/* ------------------------------------------------------------------ */
/* Payments & cash close                                               */
/* ------------------------------------------------------------------ */

export const payments = pgTable(
  'payment',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id, { onDelete: 'cascade' }),
    amount: integer('amount').notNull(),
    method: paymentMethodEnum('method').notNull(),
    status: paymentStatusEnum('status').notNull().default('paid'),
    commissionAmount: integer('commission_amount').notNull().default(0),
    refundedAmount: integer('refunded_amount').notNull().default(0),
    note: text('note'),
    recordedBy: uuid('recorded_by').references(() => adminUsers.id, {
      onDelete: 'set null',
    }),
    paidAt: timestamp('paid_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('payment_booking_key').on(t.bookingId),
    index('payment_paid_at_idx').on(t.paidAt),
    index('payment_method_idx').on(t.method, t.paidAt),
  ],
);

export const cashCloses = pgTable(
  'cash_close',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    businessDate: date('business_date', { mode: 'string' }).notNull(),
    expectedCash: integer('expected_cash').notNull(),
    countedCash: integer('counted_cash').notNull(),
    variance: integer('variance').notNull(),
    note: text('note'),
    closedBy: uuid('closed_by').references(() => adminUsers.id, {
      onDelete: 'set null',
    }),
    closedAt: timestamp('closed_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('cash_close_date_key').on(t.businessDate),
    index('cash_close_closed_at_idx').on(t.closedAt),
  ],
);

/* ------------------------------------------------------------------ */
/* Waitlist & campaigns                                                 */
/* ------------------------------------------------------------------ */

export const scheduleBlocks = pgTable(
  'schedule_block',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    barberId: uuid('barber_id').references(() => barbers.id, {
      onDelete: 'cascade',
    }),
    startAt: timestamp('start_at', { withTimezone: true, mode: 'date' })
      .notNull(),
    endAt: timestamp('end_at', { withTimezone: true, mode: 'date' }).notNull(),
    reason: text('reason'),
    createdBy: uuid('created_by').references(() => adminUsers.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('schedule_block_range_idx').on(t.startAt, t.endAt),
    index('schedule_block_barber_idx').on(t.barberId, t.startAt),
  ],
);

export const waitlistEntries = pgTable(
  'waitlist_entry',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    barberId: uuid('barber_id').references(() => barbers.id, {
      onDelete: 'set null',
    }),
    serviceId: uuid('service_id').references(() => services.id, {
      onDelete: 'set null',
    }),
    desiredDate: date('desired_date', { mode: 'string' }),
    windowFrom: time('window_from'),
    windowTo: time('window_to'),
    status: waitlistStatusEnum('status').notNull().default('waiting'),
    offeredAt: timestamp('offered_at', { withTimezone: true, mode: 'date' }),
    expiresAt: timestamp('expires_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('waitlist_status_idx').on(t.status, t.createdAt),
    index('waitlist_customer_idx').on(t.customerId),
  ],
);

export const campaigns = pgTable('campaign', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  templateName: text('template_name').notNull(),
  segment: jsonb('segment').$type<Record<string, unknown>>(),
  scheduledAt: timestamp('scheduled_at', { withTimezone: true, mode: 'date' }),
  status: text('status').notNull().default('draft'),
  createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow(),
});

export const campaignRecipients = pgTable(
  'campaign_recipient',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => campaigns.id, { onDelete: 'cascade' }),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('queued'),
    sentAt: timestamp('sent_at', { withTimezone: true, mode: 'date' }),
  },
  (t) => [index('campaign_recipient_campaign_idx').on(t.campaignId, t.status)],
);

/* ------------------------------------------------------------------ */
/* Consent, analytics & audit                                           */
/* ------------------------------------------------------------------ */

export const consentLogs = pgTable(
  'consent_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'cascade' }),
    kind: text('kind').notNull(),
    granted: boolean('granted').notNull(),
    source: text('source').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('consent_customer_idx').on(t.customerId, t.createdAt)],
);

export const analyticsEvents = pgTable(
  'analytics_event',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    customerId: uuid('customer_id').references(() => customers.id, {
      onDelete: 'set null',
    }),
    bookingId: uuid('booking_id').references(() => bookings.id, {
      onDelete: 'set null',
    }),
    props: jsonb('props').$type<Record<string, unknown>>(),
    occurredAt: timestamp('occurred_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('analytics_event_name_time_idx').on(t.name, t.occurredAt)],
);

export const adminUsers = pgTable(
  'admin_user',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: text('email'),
    username: text('username'),
    name: text('name'),
    phone: text('phone'),
    barberId: uuid('barber_id').references(() => barbers.id, {
      onDelete: 'set null',
    }),
    role: adminRoleEnum('role').notNull().default('admin'),
    active: boolean('active').notNull().default(true),
    passwordHash: text('password_hash'),
    totpSecret: text('totp_secret'),
    totpEnabled: boolean('totp_enabled').notNull().default(false),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('admin_user_email_key').on(t.email),
    uniqueIndex('admin_user_username_key').on(t.username),
    uniqueIndex('admin_user_phone_key').on(t.phone),
    index('admin_user_barber_idx').on(t.barberId),
    index('admin_user_role_idx').on(t.role, t.active),
  ],
);

export const auditLogs = pgTable(
  'audit_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    adminUserId: uuid('admin_user_id').references(() => adminUsers.id, {
      onDelete: 'set null',
    }),
    actorRole: text('actor_role'),
    actorLabel: text('actor_label'),
    action: text('action').notNull(),
    entity: text('entity').notNull(),
    entityId: text('entity_id'),
    diff: jsonb('diff').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('audit_log_created_idx').on(t.createdAt)],
);

export const inboundEvents = pgTable(
  'inbound_event',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    waMessageId: text('wa_message_id').notNull(),
    payload: jsonb('payload')
      .$type<{ raw: unknown; normalized: unknown }>()
      .notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    processedAt: timestamp('processed_at', {
      withTimezone: true,
      mode: 'date',
    }),
  },
  (t) => [
    uniqueIndex('inbound_event_wa_id_key').on(t.waMessageId),
    index('inbound_event_received_idx').on(t.receivedAt),
  ],
);

/**
 * Antrean job persisten. Diproses worker dengan FOR UPDATE SKIP LOCKED.
 * Menggantikan `after()` sebagai jalur utama (ADR-014).
 */
export const jobs = pgTable(
  'job',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    type: text('type').notNull(),
    payload: jsonb('payload')
      .$type<Record<string, unknown>>()
      .notNull()
      .default(sql`'{}'::jsonb`),
    status: jobStatusEnum('status').notNull().default('queued'),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(5),
    runAt: timestamp('run_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    lockedAt: timestamp('locked_at', { withTimezone: true, mode: 'date' }),
    lockedBy: text('locked_by'),
    lastError: text('last_error'),
    dedupeKey: text('dedupe_key'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('job_dedupe_key').on(t.dedupeKey),
    index('job_due_idx').on(t.status, t.runAt),
    index('job_type_idx').on(t.type),
  ],
);

/* ------------------------------------------------------------------ */
/* Relations (optional, untuk query bertipe)                            */
/* ------------------------------------------------------------------ */

export const customerRelations = relations(customers, ({ many, one }) => ({
  conversations: many(conversations),
  bookings: many(bookings),
  preferredBarber: one(barbers, {
    fields: [customers.preferredBarberId],
    references: [barbers.id],
  }),
}));

export const bookingRelations = relations(bookings, ({ one, many }) => ({
  customer: one(customers, {
    fields: [bookings.customerId],
    references: [customers.id],
  }),
  barber: one(barbers, {
    fields: [bookings.barberId],
    references: [barbers.id],
  }),
  service: one(services, {
    fields: [bookings.serviceId],
    references: [services.id],
  }),
  events: many(bookingEvents),
  reminders: many(reminders),
}));

export const conversationRelations = relations(conversations, ({ one, many }) => ({
  customer: one(customers, {
    fields: [conversations.customerId],
    references: [customers.id],
  }),
  messages: many(messages),
}));

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type Customer = typeof customers.$inferSelect;
export type NewCustomer = typeof customers.$inferInsert;
export type Booking = typeof bookings.$inferSelect;
export type Conversation = typeof conversations.$inferSelect;
export type Message = typeof messages.$inferSelect;
export type Service = typeof services.$inferSelect;
export type Barber = typeof barbers.$inferSelect;
export type AdminUser = typeof adminUsers.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
export type ScheduleBlock = typeof scheduleBlocks.$inferSelect;
export type Payment = typeof payments.$inferSelect;
export type CashClose = typeof cashCloses.$inferSelect;
export type InboundEvent = typeof inboundEvents.$inferSelect;
