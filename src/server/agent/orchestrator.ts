import { formatDateKeyId, timeStringToMinutes } from '@/lib/time';
import { effectivePrice, promoWindowLabel, servicePriceLabel } from '@/lib/pricing';
import { detectIntent, extractEntities, type Intent } from './intent';
import type {
  ActiveBookingView,
  AgentDeps,
  AgentTurn,
  BookingDraft,
  ConversationState,
  SlotOption,
} from './types';

const DAY_NAMES_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const BOOKING_STEPS = new Set([
  'choose_service',
  'choose_barber',
  'choose_date',
  'choose_time',
  'confirm_booking',
]);

export async function runAgentTurn(input: {
  text: string;
  state: ConversationState;
  deps: AgentDeps;
}): Promise<AgentTurn> {
  const { text, deps } = input;
  let state: ConversationState = {
    ...input.state,
    draft: input.state.draft ? { ...input.state.draft } : undefined,
    pendingAction: input.state.pendingAction
      ? { ...input.state.pendingAction }
      : undefined,
  };

  const entities = extractEntities(text, {
    catalog: deps.catalog,
    now: deps.now,
  });
  const intent = detectIntent(text, state, entities);

  if (intent !== 'unknown') {
    state.unknownCount = 0;
  }

  deps.onEvent?.('intent_detected', {
    intent,
    step: state.step,
  });

  if (intent === 'opt_out') {
    await deps.setMarketingOptIn(false);
    deps.onEvent?.('opt_out', { source: 'whatsapp' });
    return {
      reply:
        'Siap kak, saya berhenti kirim info promo. Untuk pengingat jadwal yang sudah dibooking tetap saya kirim ya.',
      state: { step: 'idle' },
    };
  }

  if (intent === 'opt_in') {
    await deps.setMarketingOptIn(true);
    deps.onEvent?.('opt_in', { source: 'whatsapp' });
    return {
      reply: 'Siap kak, nanti saya kabari kalau ada promo ya 👍',
      state: { ...state, step: state.step === 'awaiting_human' ? 'idle' : state.step },
    };
  }

  if (intent === 'human') {
    return handoff(deps, 'diminta_pelanggan', state);
  }

  if (state.step === 'reminder_confirm' && state.reminderBookingId) {
    const reminderTurn = await handleReminderReply(
      state.reminderBookingId,
      intent,
      deps,
    );

    if (reminderTurn) return reminderTurn;

    state = { ...state, step: 'idle', reminderBookingId: undefined };
  }

  const faq = answerFaq(intent, entities, deps);
  if (faq) {
    return { reply: faq, state };
  }

  if (state.step === 'confirm_booking' && state.draft) {
    return handleConfirmBooking(intent, state, deps);
  }

  if (state.step === 'confirm_cancel' && state.pendingAction) {
    return handleConfirmCancel(intent, state, deps);
  }

  if (state.step === 'confirm_reschedule' && state.pendingAction) {
    return handleConfirmReschedule(intent, state, deps);
  }

  if (state.step === 'reschedule_date' || state.step === 'reschedule_time') {
    return handleRescheduleStep(entities, state, deps);
  }

  if (intent === 'cancel') {
    return startCancel(entities, state, deps);
  }

  if (intent === 'reschedule') {
    return startReschedule(entities, state, deps);
  }

  if (intent === 'status') {
    const booking = deps.activeBookings[0];
    if (!booking) {
      return {
        reply: 'Belum ada booking aktif kak. Mau saya bantu booking?',
        state: { step: 'idle' },
      };
    }
    return {
      reply: `Booking aktif kamu:\n${bookingSummary(booking)}\n\nMau ubah atau batalkan?`,
      state,
    };
  }

  if (intent === 'book' || BOOKING_STEPS.has(state.step)) {
    return advanceBooking(entities, state, deps);
  }

  if (intent === 'greeting') {
    return {
      reply:
        state.step === 'choose_time'
          ? 'Halo kak 👋 Masih mau pilih jam berapa?'
          : 'Halo kak 👋 Mau booking cukur, atau ada yang mau ditanyakan?',
      state,
    };
  }

  if (intent === 'affirm' || intent === 'deny') {
    return {
      reply: 'Siap kak. Ada lagi yang bisa saya bantu?',
      state: { step: 'idle' },
    };
  }

  const unknownCount = (state.unknownCount ?? 0) + 1;
  if (unknownCount >= 2) {
    return handoff(deps, 'tidak_dipahami', state);
  }

  return {
    reply:
      'Maaf kak, saya belum paham. Saya bisa bantu:\n• Booking cukur\n• Harga & jam buka\n• Ubah / batalkan jadwal\n\nAtau balas ADMIN untuk bicara dengan orang.',
    state: { ...state, unknownCount },
  };
}

/* ------------------------------------------------------------------ */
/* Booking flow                                                         */
/* ------------------------------------------------------------------ */

async function advanceBooking(
  entities: ReturnType<typeof extractEntities>,
  state: ConversationState,
  deps: AgentDeps,
): Promise<AgentTurn> {
  const draft: BookingDraft = { ...(state.draft ?? {}) };
  const services = deps.catalog.services.filter((service) => service.active);
  const barbers = deps.catalog.barbers.filter((barber) => barber.active);

  if (entities.localDate && entities.localDate !== draft.localDate) {
    draft.localDate = entities.localDate;
    draft.startAt = undefined;
    draft.time = undefined;
  }

  if (
    entities.serviceExternalId &&
    entities.serviceExternalId !== draft.serviceExternalId
  ) {
    draft.serviceExternalId = entities.serviceExternalId;
    draft.serviceName = entities.serviceName;
    draft.startAt = undefined;
    draft.time = undefined;
  }

  if (
    entities.barberExternalId &&
    entities.barberExternalId !== draft.barberExternalId
  ) {
    draft.barberExternalId = entities.barberExternalId;
    draft.barberName = entities.barberName;
    draft.startAt = undefined;
    draft.time = undefined;
  }

  if (!draft.serviceExternalId) {
    const chosen =
      (entities.serviceExternalId
        ? services.find((item) => item.externalId === entities.serviceExternalId)
        : undefined) ?? (services.length === 1 ? services[0] : undefined);

    if (!chosen) {
      return {
        reply: `Mau cukur apa kak?\n${serviceList(services)}\n\nPilih salah satu ya.`,
        state: { ...state, step: 'choose_service', draft },
      };
    }

    draft.serviceExternalId = chosen.externalId;
    draft.serviceName = chosen.name;
    draft.price = chosen.price;
  }

  if (!draft.barberExternalId) {
    const preferred = deps.customer.preferredBarberExternalId;
    const chosen =
      (entities.barberExternalId
        ? barbers.find((item) => item.externalId === entities.barberExternalId)
        : undefined) ??
      (preferred
        ? barbers.find((item) => item.externalId === preferred)
        : undefined) ??
      (barbers.length === 1 ? barbers[0] : undefined);

    if (!chosen) {
      return {
        reply: `Mau sama barber siapa kak?\n${barbers
          .map((barber) => `• ${barber.name}`)
          .join('\n')}`,
        state: { ...state, step: 'choose_barber', draft },
      };
    }

    draft.barberExternalId = chosen.externalId;
    draft.barberName = chosen.name;
  }

  if (!draft.localDate) {
    return {
      reply:
        'Mau hari apa kak? Bisa bilang "besok", "Jumat", atau "21 Nov".',
      state: { ...state, step: 'choose_date', draft },
    };
  }

  const slots = await safeAvailability(draft, deps);
  if (!slots) {
    return handoff(deps, 'sistem_jadwal_gangguan', state);
  }

  if (slots.length === 0) {
    return offerNextDate(draft, state, deps);
  }

  if (!draft.startAt) {
    if (!entities.time) {
      return {
        reply: `Jam berapa kak? Yang kosong:\n${slotList(slots)}\n\nSebut jamnya ya.`,
        state: { ...state, step: 'choose_time', draft, offeredSlots: slots.slice(0, 8) },
      };
    }

    const match = findSlot(slots, entities.time);
    if (!match) {
      return {
        reply: `Jam ${entities.time} tidak tersedia kak. Yang kosong:\n${slotList(slots)}\n\nPilih jam lain ya.`,
        state: {
          ...state,
          step: 'choose_time',
          draft: { ...draft, time: undefined, startAt: undefined },
          offeredSlots: slots.slice(0, 8),
        },
      };
    }

    draft.startAt = match.startAt;
    draft.time = match.label;
    draft.localDate = match.localDate;
    const chosenService = deps.catalog.services.find(
      (service) => service.externalId === draft.serviceExternalId,
    );
    if (chosenService) {
      draft.price = effectivePrice(
        chosenService,
        match.localDate,
        timeStringToMinutes(match.label),
      );
    }
  }

  draft.idempotencyKey = draft.idempotencyKey ?? deps.newIdempotencyKey();

  return {
    reply: confirmationText(draft),
    state: { ...state, step: 'confirm_booking', draft, offeredSlots: undefined },
  };
}

async function offerNextDate(
  draft: BookingDraft,
  state: ConversationState,
  deps: AgentDeps,
): Promise<AgentTurn> {
  const baseDate = draft.localDate;
  if (!baseDate) {
    return { reply: 'Maaf, tanggalnya belum kebaca. Coba sebut lagi ya.', state };
  }

  let cursor = baseDate;
  for (let index = 1; index <= 7; index += 1) {
    cursor = addOneDay(cursor);
    const slots = await safeAvailability({ ...draft, localDate: cursor }, deps);
    if (slots && slots.length > 0) {
      return {
        reply: `Hari itu penuh kak. Yang kosong ${formatDateKeyId(cursor)}:\n${slotList(
          slots,
        )}\n\nMau jam berapa?`,
        state: {
          ...state,
          step: 'choose_time',
          draft: {
            ...draft,
            localDate: cursor,
            time: undefined,
            startAt: undefined,
          },
          offeredSlots: slots.slice(0, 8),
        },
      };
    }
  }

  return {
    reply:
      'Maaf kak, 7 hari ke depan belum ada slot kosong. Saya sambungkan ke admin ya.',
    state: { ...state, step: 'awaiting_human' },
  };
}

async function handleConfirmBooking(
  intent: Intent,
  state: ConversationState,
  deps: AgentDeps,
): Promise<AgentTurn> {
  if (intent === 'deny') {
    return {
      reply: 'Siap kak, booking belum saya buat. Mau pilih jadwal lain?',
      state: { step: 'idle' },
    };
  }

  if (intent !== 'affirm') {
    return {
      reply: 'Kalau sudah betul, balas YA ya kak.',
      state,
    };
  }

  const draft = state.draft;
  if (
    !draft?.serviceExternalId ||
    !draft.barberExternalId ||
    !draft.startAt ||
    !draft.localDate
  ) {
    return {
      reply: 'Maaf kak, data booking belum lengkap. Boleh ulang dari awal?',
      state: { step: 'idle' },
    };
  }

  deps.onEvent?.('booking_started', {
    service: draft.serviceExternalId,
    barber: draft.barberExternalId,
  });

  try {
    const result = await deps.createBooking({
      serviceExternalId: draft.serviceExternalId,
      barberExternalId: draft.barberExternalId,
      startAt: draft.startAt,
      idempotencyKey:
        draft.idempotencyKey ?? deps.newIdempotencyKey(),
    });

    deps.onEvent?.('booking_created', {
      externalId: result.externalId,
      startAt: result.startAt,
      source: 'whatsapp',
    });

    return {
      reply: `Booking masuk ✅\nKode: ${result.externalId}\n${formatDateKeyId(
        draft.localDate,
      )} · ${draft.time ?? ''} sama ${draft.barberName ?? ''}.\n\nSaya ingatkan H-1 ya kak.`,
      state: { step: 'idle' },
    };
  } catch (error) {
    if (isSlotTaken(error)) {
      const slots = await safeAvailability(draft, deps);
      deps.onEvent?.('booking_failed', { reason: 'SLOT_TAKEN' });

      return {
        reply: `Maaf kak, slot itu baru saja diambil.\n${
          slots && slots.length
            ? `Yang masih kosong:\n${slotList(slots)}\n\nPilih jam lain ya.`
            : 'Coba pilih jam lain ya.'
        }`,
        state: {
          step: 'choose_time',
          draft: { ...draft, startAt: undefined, time: undefined },
          offeredSlots: slots?.slice(0, 8),
        },
      };
    }

    deps.onEvent?.('booking_failed', {
      reason: error instanceof Error ? error.message : 'UNKNOWN',
    });

    return {
      reply:
        'Maaf kak, sistem booking sedang gangguan. Coba lagi sebentar, atau balas ADMIN biar dibantu langsung.',
      state,
    };
  }
}

/* ------------------------------------------------------------------ */
/* Cancel                                                               */
/* ------------------------------------------------------------------ */

function startCancel(
  entities: ReturnType<typeof extractEntities>,
  state: ConversationState,
  deps: AgentDeps,
): AgentTurn {
  const booking = findBooking(entities.bookingCode, deps);
  if (!booking) {
    return {
      reply: 'Tidak ada booking aktif yang bisa dibatalkan kak.',
      state: { step: 'idle' },
    };
  }

  return {
    reply: `Booking ini mau dibatalkan?\n${bookingSummary(
      booking,
    )}\n\nBalas YA untuk membatalkan.`,
    state: {
      step: 'confirm_cancel',
      pendingAction: {
        type: 'cancel',
        bookingExternalId: booking.externalId,
        summary: bookingSummary(booking),
      },
    },
  };
}

async function handleConfirmCancel(
  intent: Intent,
  state: ConversationState,
  deps: AgentDeps,
): Promise<AgentTurn> {
  if (!state.pendingAction) {
    return { reply: 'Siap kak.', state: { step: 'idle' } };
  }

  if (intent === 'deny') {
    return {
      reply: 'Siap, booking kamu tetap aman ya kak.',
      state: { step: 'idle' },
    };
  }

  if (intent !== 'affirm') {
    return { reply: 'Balas YA kalau mau dibatalkan ya kak.', state };
  }

  try {
    await deps.cancelBooking(state.pendingAction.bookingExternalId);
    deps.onEvent?.('booking_cancelled', {
      externalId: state.pendingAction.bookingExternalId,
      source: 'whatsapp',
    });

    return {
      reply: 'Sudah dibatalkan kak. Kalau mau, saya bantu cari jadwal lain.',
      state: { step: 'idle' },
    };
  } catch {
    return handoff(deps, 'gagal_membatalkan', state);
  }
}

/* ------------------------------------------------------------------ */
/* Reschedule                                                           */
/* ------------------------------------------------------------------ */

function startReschedule(
  entities: ReturnType<typeof extractEntities>,
  state: ConversationState,
  deps: AgentDeps,
): AgentTurn {
  const booking = findBooking(entities.bookingCode, deps);
  if (!booking) {
    return {
      reply: 'Belum ada booking aktif yang bisa dipindah kak.',
      state: { step: 'idle' },
    };
  }

  return beginReschedule(booking);
}

function beginReschedule(booking: ActiveBookingView): AgentTurn {
  return {
    reply: `Mau pindahkan booking ini ke kapan?\n${bookingSummary(
      booking,
    )}\n\nSebut tanggal dan jamnya, misal "Jumat jam 4".`,
    state: {
      step: 'reschedule_date',
      pendingAction: {
        type: 'reschedule',
        bookingExternalId: booking.externalId,
        summary: bookingSummary(booking),
      },
    },
  };
}

async function handleReminderReply(
  bookingExternalId: string,
  intent: Intent,
  deps: AgentDeps,
): Promise<AgentTurn | null> {
  const booking = deps.activeBookings.find(
    (item) => item.externalId === bookingExternalId,
  );

  if (!booking) {
    return {
      reply: 'Booking itu sudah tidak aktif kak. Mau saya bantu booking baru?',
      state: { step: 'idle' },
    };
  }

  if (intent === 'affirm') {
    await deps.confirmBooking?.(booking.externalId);
    deps.onEvent?.('reminder_confirmed', {
      externalId: booking.externalId,
    });
    return {
      reply: 'Siap kak, ditunggu besok ya 👋',
      state: { step: 'idle' },
    };
  }

  if (intent === 'cancel') {
    await deps.cancelBooking(booking.externalId);
    deps.onEvent?.('booking_cancelled', {
      externalId: booking.externalId,
      source: 'reminder',
    });
    return {
      reply: 'Sudah dibatalkan kak. Kalau mau, saya bantu cari jadwal lain.',
      state: { step: 'idle' },
    };
  }

  if (intent === 'reschedule') {
    return beginReschedule(booking);
  }

  return null;
}

async function handleRescheduleStep(
  entities: ReturnType<typeof extractEntities>,
  state: ConversationState,
  deps: AgentDeps,
): Promise<AgentTurn> {
  const pending = state.pendingAction;
  if (!pending) return { reply: 'Siap kak.', state: { step: 'idle' } };

  const booking = deps.activeBookings.find(
    (item) => item.externalId === pending.bookingExternalId,
  );
  if (!booking) {
    return {
      reply: 'Booking itu sudah tidak aktif kak.',
      state: { step: 'idle' },
    };
  }

  const targetDate = entities.localDate ?? pending.targetDate;
  if (!targetDate) {
    return {
      reply: 'Mau pindah ke tanggal berapa kak?',
      state: { ...state, step: 'reschedule_date', pendingAction: pending },
    };
  }

  const slots = await safeAvailability(
    {
      serviceExternalId: booking.serviceExternalId,
      barberExternalId: booking.barberExternalId,
      localDate: targetDate,
    },
    deps,
  );

  if (!slots) return handoff(deps, 'sistem_jadwal_gangguan', state);

  if (slots.length === 0) {
    return {
      reply: `Tanggal ${formatDateKeyId(
        targetDate,
      )} penuh kak. Coba tanggal lain ya.`,
      state: { ...state, step: 'reschedule_date', pendingAction: pending },
    };
  }

  if (!entities.time) {
    return {
      reply: `Jam berapa kak? Yang kosong ${formatDateKeyId(
        targetDate,
      )}:\n${slotList(slots)}`,
      state: {
        ...state,
        step: 'reschedule_time',
        pendingAction: { ...pending, targetDate },
        offeredSlots: slots.slice(0, 8),
      },
    };
  }

  const match = findSlot(slots, entities.time);
  if (!match) {
    return {
      reply: `Jam ${entities.time} tidak tersedia kak. Yang kosong:\n${slotList(
        slots,
      )}`,
      state: {
        ...state,
        step: 'reschedule_time',
        pendingAction: { ...pending, targetDate },
        offeredSlots: slots.slice(0, 8),
      },
    };
  }

  return {
    reply: `Pindah booking ke ${formatDateKeyId(match.localDate)} · ${
      match.label
    } sama ${booking.barberName}?\n\nBalas YA kalau sudah betul.`,
    state: {
      ...state,
      step: 'confirm_reschedule',
      pendingAction: {
        ...pending,
        targetDate,
        targetStartAt: match.startAt,
        targetLabel: match.label,
      },
    },
  };
}

async function handleConfirmReschedule(
  intent: Intent,
  state: ConversationState,
  deps: AgentDeps,
): Promise<AgentTurn> {
  const pending = state.pendingAction;
  if (!pending?.targetStartAt) {
    return { reply: 'Siap kak.', state: { step: 'idle' } };
  }

  if (intent === 'deny') {
    return {
      reply: 'Siap, jadwal lama tetap dipakai ya kak.',
      state: { step: 'idle' },
    };
  }

  if (intent !== 'affirm') {
    return { reply: 'Balas YA kalau mau dipindah ya kak.', state };
  }

  try {
    const result = await deps.rescheduleBooking(
      pending.bookingExternalId,
      pending.targetStartAt,
    );

    deps.onEvent?.('booking_rescheduled', {
      externalId: result.externalId,
      startAt: result.startAt,
    });

    return {
      reply: `Sudah dipindah ke ${pending.targetLabel ?? ''} kak. Sampai ketemu ya 👋`,
      state: { step: 'idle' },
    };
  } catch (error) {
    if (isSlotTaken(error)) {
      return {
        reply: 'Maaf kak, slot itu baru saja diambil. Mau pilih jam lain?',
        state: {
          step: 'reschedule_date',
          pendingAction: { ...pending, targetStartAt: undefined, targetLabel: undefined },
        },
      };
    }
    return handoff(deps, 'gagal_reschedule', state);
  }
}

/* ------------------------------------------------------------------ */
/* FAQ                                                                  */
/* ------------------------------------------------------------------ */

function answerFaq(
  intent: Intent,
  entities: ReturnType<typeof extractEntities>,
  deps: AgentDeps,
): string | null {
  if (intent === 'faq_price') {
    const services = deps.catalog.services.filter((service) => service.active);
    if (!services.length) return null;

    return `Harga layanan kami:\n${services
      .slice(0, 8)
      .map(
        (service) =>
          `• ${service.name} — ${servicePriceLabel(
            service,
          )}${promoWindowLabel(service) ? ` (${promoWindowLabel(service)})` : ''} (${service.durationMin} menit)`,
      )
      .join('\n')}\n\nBayar di tempat ya kak.`;
  }

  if (intent === 'faq_hours') {
    return shopHoursLabel(deps) ?? 'Jam buka belum diatur di sistem kak.';
  }

  if (intent === 'faq_location') {
    const address = process.env.SHOP_ADDRESS ?? 'Kasomalang, Subang Selatan';
    const maps = process.env.SHOP_MAPS_URL;
    return `Kami di ${address} kak.${maps ? `\nIni lokasinya: ${maps}` : ''}`;
  }

  if (intent === 'faq_barber_off') {
    const barbers = deps.catalog.barbers.filter((barber) => barber.active);
    const chosen = entities.barberExternalId
      ? barbers.find((barber) => barber.externalId === entities.barberExternalId)
      : undefined;

    if (chosen) {
      const days = offDays(chosen);
      return days.length
        ? `${chosen.name} libur tiap ${days.join(' & ')} kak.`
        : `${chosen.name} tidak punya hari libur tetap kak.`;
    }

    return `Jadwal libur barber:\n${barbers
      .slice(0, 4)
      .map((barber) => {
        const days = offDays(barber);
        return `• ${barber.name}: ${days.length ? days.join(', ') : 'tidak ada'}`;
      })
      .join('\n')}`;
  }

  return null;
}

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

async function safeAvailability(
  draft: Pick<BookingDraft, 'serviceExternalId' | 'barberExternalId' | 'localDate'>,
  deps: AgentDeps,
): Promise<SlotOption[] | null> {
  if (!draft.serviceExternalId || !draft.barberExternalId || !draft.localDate) {
    return [];
  }

  try {
    return await deps.availability({
      serviceExternalId: draft.serviceExternalId,
      barberExternalId: draft.barberExternalId,
      dateFrom: draft.localDate,
      dateTo: draft.localDate,
    });
  } catch {
    return null;
  }
}

async function handoff(
  deps: AgentDeps,
  reason: string,
  state: ConversationState,
): Promise<AgentTurn> {
  try {
    await deps.handoff(reason);
  } catch {
    // Jangan gagalkan balasan hanya karena notifikasi admin gagal.
  }

  deps.onEvent?.('handoff_triggered', { reason });

  return {
    reply:
      'Biar dibantu langsung sama admin ya kak, saya sambungkan dulu. Mohon ditunggu 🙏',
    state: { ...state, step: 'awaiting_human' },
  };
}

function findSlot(slots: SlotOption[], time: string): SlotOption | undefined {
  const exact = slots.find((slot) => slot.label === time);
  if (exact) return exact;

  return slots.find((slot) => slot.label > time);
}

function findBooking(
  code: string | undefined,
  deps: AgentDeps,
): ActiveBookingView | undefined {
  if (code) {
    return deps.activeBookings.find(
      (booking) => booking.externalId.toUpperCase() === code.toUpperCase(),
    );
  }
  return deps.activeBookings[0];
}

function isSlotTaken(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: string }).code === 'SLOT_TAKEN'
  );
}

function addOneDay(dateKey: string): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function serviceList(services: AgentDeps['catalog']['services']): string {
  return services
    .slice(0, 6)
    .map(
      (service) =>
        `• ${service.name} — ${servicePriceLabel(service)}${
          promoWindowLabel(service)
            ? ` (${promoWindowLabel(service)})`
            : ''
        }`,
    )
    .join('\n');
}

function slotList(slots: SlotOption[]): string {
  return slots
    .slice(0, 6)
    .map((slot) => `• ${slot.label}`)
    .join('\n');
}

function confirmationText(draft: BookingDraft): string {
  const dateLabel = draft.localDate ? formatDateKeyId(draft.localDate) : '-';
  return `Ini ringkasannya:\n• ${draft.serviceName ?? '-'} (${formatRupiah(
    draft.price ?? 0,
  )})\n• ${draft.barberName ?? '-'}\n• ${dateLabel} · ${
    draft.time ?? ''
  }\n\nBalas YA kalau sudah betul.`;
}

function bookingSummary(booking: ActiveBookingView): string {
  return `• ${formatDateKeyId(booking.localDate)} · ${booking.time}\n• ${
    booking.serviceName
  } sama ${booking.barberName}\n• Kode: ${booking.externalId}`;
}

function offDays(barber: AgentDeps['catalog']['barbers'][number]): string[] {
  return barber.schedules
    .filter((schedule) => schedule.isOff)
    .map((schedule) => DAY_NAMES_ID[schedule.dayOfWeek]);
}

function shopHoursLabel(deps: AgentDeps): string | null {
  const rows = deps.catalog.shopHours.filter((row) => !row.isClosed);
  if (rows.length === 0) return null;

  const unique = new Set(
    rows.map((row) => `${row.openTime ?? '09:00'}-${row.closeTime ?? '19:00'}`),
  );

  if (rows.length === 7 && unique.size === 1) {
    const [range] = [...unique];
    return `Kami buka setiap hari ${range.replace('-', '–')} kak.`;
  }

  return `Jam buka kami:\n${deps.catalog.shopHours
    .map((row) =>
      row.isClosed
        ? `• ${DAY_NAMES_ID[row.dayOfWeek]}: tutup`
        : `• ${DAY_NAMES_ID[row.dayOfWeek]}: ${row.openTime ?? '-'}–${
            row.closeTime ?? '-'
          }`,
    )
    .join('\n')}`;
}

function formatRupiah(value: number): string {
  if (!Number.isFinite(value) || value <= 0) {
    return 'Harga dikonfirmasi saat booking';
  }
  return `Rp ${new Intl.NumberFormat('id-ID').format(value)}`;
}
