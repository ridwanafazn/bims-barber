import type { Catalog } from '@/server/catalog';
import type { SlotReason } from '@/lib/availability';

export type SlotOption = {
  barberExternalId: string;
  startAt: string;
  localDate: string;
  label: string;
  available: boolean;
  reason?: SlotReason;
};

export type CustomerContext = {
  id: string;
  waNumber: string;
  name: string | null;
  preferredBarberExternalId: string | null;
  marketingOptIn: boolean;
};

export type ActiveBookingView = {
  externalId: string;
  startAt: string;
  localDate: string;
  time: string;
  serviceExternalId: string;
  serviceName: string;
  barberExternalId: string;
  barberName: string;
  status: string;
};

export type ConversationStep =
  | 'idle'
  | 'choose_service'
  | 'choose_barber'
  | 'choose_date'
  | 'choose_time'
  | 'confirm_booking'
  | 'confirm_cancel'
  | 'reschedule_date'
  | 'reschedule_time'
  | 'confirm_reschedule'
  | 'reminder_confirm'
  | 'awaiting_human';

export type BookingDraft = {
  serviceExternalId?: string;
  serviceName?: string;
  barberExternalId?: string;
  barberName?: string;
  localDate?: string;
  time?: string;
  startAt?: string;
  note?: string;
  idempotencyKey?: string;
  price?: number;
};

export type PendingAction = {
  type: 'cancel' | 'reschedule';
  bookingExternalId: string;
  summary: string;
  targetDate?: string;
  targetStartAt?: string;
  targetLabel?: string;
};

export type ConversationState = {
  step: ConversationStep;
  draft?: BookingDraft;
  pendingAction?: PendingAction;
  offeredSlots?: SlotOption[];
  reminderBookingId?: string;
  unknownCount?: number;
};

export type AgentEntities = {
  serviceExternalId?: string;
  serviceName?: string;
  barberExternalId?: string;
  barberName?: string;
  localDate?: string;
  time?: string;
  bookingCode?: string;
};

export type AgentDeps = {
  catalog: Catalog;
  now: Date;
  customer: CustomerContext;
  activeBookings: ActiveBookingView[];
  availability: (input: {
    serviceExternalId: string;
    barberExternalId: string;
    dateFrom: string;
    dateTo: string;
  }) => Promise<SlotOption[]>;
  createBooking: (input: {
    serviceExternalId: string;
    barberExternalId: string;
    startAt: string;
    note?: string;
    idempotencyKey: string;
  }) => Promise<{ externalId: string; startAt: string }>;
  cancelBooking: (externalId: string) => Promise<void>;
  confirmBooking?: (externalId: string) => Promise<void>;
  rescheduleBooking: (
    externalId: string,
    startAt: string,
  ) => Promise<{ externalId: string; startAt: string }>;
  handoff: (reason: string) => Promise<void>;
  setMarketingOptIn: (granted: boolean) => Promise<void>;
  newIdempotencyKey: () => string;
  onEvent?: (name: string, props?: Record<string, unknown>) => void;
};

export type AgentTurn = {
  reply: string;
  state: ConversationState;
};
