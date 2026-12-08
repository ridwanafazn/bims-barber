import { describe, expect, it } from 'vitest';
import type { Catalog } from '@/server/catalog';
import { zonedDateTimeToUtc } from '@/lib/time';
import type {
  ActiveBookingView,
  AgentDeps,
  ConversationState,
} from '@/server/agent/types';
import { runAgentTurn } from '@/server/agent/orchestrator';

const catalog: Catalog = {
  services: [
    {
      id: 's1',
      externalId: 's1',
      name: 'Cukur Saja',
      durationMin: 30,
      price: 30000,
      promoPrice: null,
      promoDays: null,
      promoStartTime: null,
      promoEndTime: null,
      active: true,
    },
    {
      id: 's2',
      externalId: 's2',
      name: 'Cukur + Cuci',
      durationMin: 45,
      price: 45000,
      promoPrice: null,
      promoDays: null,
      promoStartTime: null,
      promoEndTime: null,
      active: true,
    },
  ],
  barbers: [
    {
      id: 'b1',
      externalId: 'b1',
      name: 'Alin',
      photoUrl: null,
      active: true,
      schedules: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        dayOfWeek,
        isOff: dayOfWeek === 4,
        startTime: '09:00',
        endTime: '19:00',
      })),
    },
    {
      id: 'b2',
      externalId: 'b2',
      name: 'Rian',
      photoUrl: null,
      active: true,
      schedules: Array.from({ length: 7 }, (_, dayOfWeek) => ({
        dayOfWeek,
        isOff: false,
        startTime: '09:00',
        endTime: '19:00',
      })),
    },
  ],
  shopHours: Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    isClosed: false,
    openTime: '09:00',
    closeTime: '19:00',
  })),
  holidays: [],
};

const now = new Date('2026-11-20T02:00:00Z'); // Jumat 09:00 WIB

function slot(dateKey: string, label: string, barber = 'b1') {
  return {
    barberExternalId: barber,
    localDate: dateKey,
    label,
    startAt: zonedDateTimeToUtc(dateKey, Number(label.slice(0, 2)) * 60 + Number(label.slice(3))).toISOString(),
    available: true,
  };
}

const activeBooking: ActiveBookingView = {
  externalId: 'BK1',
  startAt: slot('2026-11-21', '16:00').startAt,
  localDate: '2026-11-21',
  time: '16:00',
  serviceExternalId: 's1',
  serviceName: 'Cukur Saja',
  barberExternalId: 'b1',
  barberName: 'Alin',
  status: 'pending',
};

type Calls = {
  create: Parameters<AgentDeps['createBooking']>[0][];
  cancel: string[];
  confirm: string[];
  reschedule: { externalId: string; startAt: string }[];
  handoff: string[];
  optIn: boolean[];
};

function buildDeps(overrides: Partial<AgentDeps> = {}): {
  deps: AgentDeps;
  calls: Calls;
} {
  const calls: Calls = {
    create: [],
    cancel: [],
    confirm: [],
    reschedule: [],
    handoff: [],
    optIn: [],
  };

  const deps: AgentDeps = {
    catalog,
    now,
    customer: {
      id: 'c1',
      waNumber: '628111222333',
      name: 'Rian',
      preferredBarberExternalId: null,
      marketingOptIn: false,
    },
    activeBookings: [],
    newIdempotencyKey: () => 'idem-1',
    availability: async ({ dateFrom, barberExternalId }) =>
      dateFrom === '2026-11-21'
        ? ['09:00', '10:00', '16:00', '17:00'].map((label) =>
            slot(dateFrom, label, barberExternalId),
          )
        : [],
    createBooking: async (input) => {
      calls.create.push(input);
      return { externalId: 'BK-TEST-1', startAt: input.startAt };
    },
    cancelBooking: async (externalId) => {
      calls.cancel.push(externalId);
    },
    confirmBooking: async (externalId) => {
      calls.confirm.push(externalId);
    },
    rescheduleBooking: async (externalId, startAt) => {
      calls.reschedule.push({ externalId, startAt });
      return { externalId, startAt };
    },
    handoff: async (reason) => {
      calls.handoff.push(reason);
    },
    setMarketingOptIn: async (granted) => {
      calls.optIn.push(granted);
    },
    onEvent: () => {},
    ...overrides,
  };

  return { deps, calls };
}

const idle: ConversationState = { step: 'idle' };

describe('runAgentTurn', () => {
  it('menyelesaikan booking dalam satu pesan + konfirmasi', async () => {
    const { deps, calls } = buildDeps();

    const first = await runAgentTurn({
      text: 'mau cukur saja besok jam 4 sama alin',
      state: idle,
      deps,
    });

    expect(first.state.step).toBe('confirm_booking');
    expect(first.reply).toContain('Ini ringkasannya');
    expect(first.reply).toContain('16:00');
    expect(first.reply).toContain('Cukur Saja');

    const second = await runAgentTurn({
      text: 'ya',
      state: first.state,
      deps,
    });

    expect(calls.create).toHaveLength(1);
    expect(calls.create[0].startAt).toBe(slot('2026-11-21', '16:00').startAt);
    expect(second.reply).toContain('BK-TEST-1');
    expect(second.state.step).toBe('idle');
  });

  it('menuntun slot filling langkah demi langkah', async () => {
    const { deps } = buildDeps();

    const step1 = await runAgentTurn({
      text: 'mau booking',
      state: idle,
      deps,
    });
    expect(step1.state.step).toBe('choose_service');
    expect(step1.reply).toContain('Mau cukur apa');

    const step2 = await runAgentTurn({
      text: 'cukur saja',
      state: step1.state,
      deps,
    });
    expect(step2.state.step).toBe('choose_barber');
    expect(step2.reply).toContain('Alin');

    const step3 = await runAgentTurn({
      text: 'alin',
      state: step2.state,
      deps,
    });
    expect(step3.state.step).toBe('choose_date');

    const step4 = await runAgentTurn({
      text: 'besok',
      state: step3.state,
      deps,
    });
    expect(step4.state.step).toBe('choose_time');
    expect(step4.reply).toContain('16:00');

    const step5 = await runAgentTurn({
      text: 'jam 4',
      state: step4.state,
      deps,
    });
    expect(step5.state.step).toBe('confirm_booking');
  });

  it('menawarkan slot lain jika slot baru diambil', async () => {
    const { deps } = buildDeps({
      createBooking: async () => {
        throw Object.assign(new Error('slot taken'), { code: 'SLOT_TAKEN' });
      },
    });

    const state: ConversationState = {
      step: 'confirm_booking',
      draft: {
        serviceExternalId: 's1',
        serviceName: 'Cukur Saja',
        price: 30000,
        barberExternalId: 'b1',
        barberName: 'Alin',
        localDate: '2026-11-21',
        time: '16:00',
        startAt: slot('2026-11-21', '16:00').startAt,
        idempotencyKey: 'idem-1',
      },
    };

    const result = await runAgentTurn({ text: 'ya', state, deps });

    expect(result.reply).toContain('baru saja diambil');
    expect(result.state.step).toBe('choose_time');
  });

  it('membatalkan booking setelah konfirmasi', async () => {
    const { deps, calls } = buildDeps({ activeBookings: [activeBooking] });

    const ask = await runAgentTurn({ text: 'batal', state: idle, deps });
    expect(ask.state.step).toBe('confirm_cancel');
    expect(ask.reply).toContain('mau dibatalkan');

    const done = await runAgentTurn({ text: 'ya', state: ask.state, deps });
    expect(calls.cancel).toEqual(['BK1']);
    expect(done.reply).toContain('Sudah dibatalkan');
  });

  it('memindahkan booking setelah konfirmasi', async () => {
    const { deps, calls } = buildDeps({ activeBookings: [activeBooking] });

    const ask = await runAgentTurn({
      text: 'reschedule',
      state: idle,
      deps,
    });
    expect(ask.state.step).toBe('reschedule_date');

    const pick = await runAgentTurn({
      text: 'besok jam 4',
      state: ask.state,
      deps,
    });
    expect(pick.state.step).toBe('confirm_reschedule');

    const done = await runAgentTurn({ text: 'ya', state: pick.state, deps });
    expect(calls.reschedule).toHaveLength(1);
    expect(calls.reschedule[0].externalId).toBe('BK1');
    expect(done.reply).toContain('Sudah dipindah');
  });

  it('menyerahkan ke manusia setelah dua kali tidak paham', async () => {
    const { deps, calls } = buildDeps();

    const first = await runAgentTurn({
      text: 'wkwkwk',
      state: idle,
      deps,
    });
    expect(first.state.step).toBe('idle');

    const second = await runAgentTurn({
      text: 'zzzz',
      state: first.state,
      deps,
    });

    expect(calls.handoff).toEqual(['tidak_dipahami']);
    expect(second.state.step).toBe('awaiting_human');
  });

  it('menjawab hari libur barber', async () => {
    const { deps } = buildDeps();
    const result = await runAgentTurn({
      text: 'alin libur kapan',
      state: idle,
      deps,
    });

    expect(result.reply).toContain('Alin libur tiap Kamis');
  });

  it('menghormati opt-out', async () => {
    const { deps, calls } = buildDeps();
    const result = await runAgentTurn({ text: 'stop', state: idle, deps });

    expect(calls.optIn).toEqual([false]);
    expect(result.reply).toContain('berhenti kirim info promo');
  });

  it('menampilkan booking aktif', async () => {
    const { deps } = buildDeps({ activeBookings: [activeBooking] });
    const result = await runAgentTurn({
      text: 'jadwal saya',
      state: idle,
      deps,
    });

    expect(result.reply).toContain('BK1');
    expect(result.reply).toContain('Cukur Saja');
  });

  it('menjawab daftar harga', async () => {
    const { deps } = buildDeps();
    const result = await runAgentTurn({
      text: 'berapa harga',
      state: idle,
      deps,
    });

    expect(result.reply).toContain('Rp 30.000');
    expect(result.reply).toContain('Cukur + Cuci');
  });

  describe('balasan reminder', () => {
    const reminderState: ConversationState = {
      step: 'reminder_confirm',
      reminderBookingId: 'BK1',
    };

    it('mengonfirmasi kehadiran', async () => {
      const { deps, calls } = buildDeps({ activeBookings: [activeBooking] });
      const result = await runAgentTurn({
        text: 'ya',
        state: reminderState,
        deps,
      });

      expect(calls.confirm).toEqual(['BK1']);
      expect(result.reply).toContain('ditunggu besok');
      expect(result.state.step).toBe('idle');
    });

    it('membatalkan tanpa konfirmasi ulang', async () => {
      const { deps, calls } = buildDeps({ activeBookings: [activeBooking] });
      const result = await runAgentTurn({
        text: 'batal',
        state: reminderState,
        deps,
      });

      expect(calls.cancel).toEqual(['BK1']);
      expect(result.reply).toContain('Sudah dibatalkan');
    });

    it('mengarahkan ke reschedule', async () => {
      const { deps } = buildDeps({ activeBookings: [activeBooking] });
      const result = await runAgentTurn({
        text: 'ubah',
        state: reminderState,
        deps,
      });

      expect(result.state.step).toBe('reschedule_date');
    });
  });
});
