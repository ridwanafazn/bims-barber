import Link from 'next/link';
import { and, asc, desc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { Brand } from '@/components/brand';
import {
  ActivityIcon,
  ArrowUpRight,
  CalendarIcon,
  ChevronLeftIcon,
  InboxIcon,
  LogOutIcon,
  SendIcon,
  ShieldIcon,
  UserIcon,
} from '@/components/icons';
import { getDb } from '@/db/client';
import {
  barbers,
  bookings,
  conversations,
  customers,
  jobs,
  messages,
  reminders,
  services,
} from '@/db/schema';
import {
  addDaysToDateKey,
  formatDateKeyId,
  getZonedParts,
  toDateKey,
  zonedDateTimeToUtc,
} from '@/lib/time';
import { requireAdmin } from '@/server/admin-auth';
import { logoutAction, replyAction, returnToBotAction } from './actions';

export const dynamic = 'force-dynamic';

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Terkonfirmasi',
  completed: 'Selesai',
  cancelled: 'Batal',
  no_show: 'Tidak hadir',
};

type EnvCheck = { label: string; ok: boolean; hint: string };

type InboxRow = {
  id: string;
  status: string;
  lastMessageAt: Date | null;
  name: string | null;
  profileName: string | null;
  waNumber: string;
  optIn: boolean;
};

type ChatRow = {
  conversationId: string;
  direction: 'in' | 'out';
  body: string | null;
  createdAt: Date;
};

type BookingRow = {
  id: string;
  startAt: Date;
  status: string;
  externalId: string | null;
  customerName: string | null;
  customerProfile: string | null;
  serviceName: string;
  barberName: string;
};

function clock(date: Date): string {
  const parts = getZonedParts(date);
  return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(
    2,
    '0',
  )}`;
}

function initial(value: string): string {
  return value.trim().charAt(0).toUpperCase() || 'B';
}

function statusClass(status: string): string {
  if (status === 'completed') return 'is-completed';
  if (status === 'confirmed') return 'is-confirmed';
  if (status === 'pending') return 'is-pending';
  return 'is-cancelled';
}

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; c?: string; error?: string }>;
}) {
  const session = await requireAdmin();
  const params = await searchParams;

  const tab =
    params.tab === 'today' || params.tab === 'system' ? params.tab : 'inbox';
  const selectedParam =
    typeof params.c === 'string' && params.c.length > 0
      ? params.c
      : undefined;

  const todayKey = toDateKey(new Date());
  const todayLabel = formatDateKeyId(todayKey);
  const dayStart = zonedDateTimeToUtc(todayKey, 0);
  const dayEnd = zonedDateTimeToUtc(addDaysToDateKey(todayKey, 1), 0);

  let inbox: InboxRow[] = [];
  let chatRows: ChatRow[] = [];
  let todays: BookingRow[] = [];
  let queue: Record<string, number> = {};
  let reminderStats: Record<string, number> = {};
  let loadError: string | null = null;

  try {
    const db = getDb();

    inbox = await db
      .select({
        id: conversations.id,
        status: conversations.status,
        lastMessageAt: conversations.lastMessageAt,
        name: customers.displayName,
        profileName: customers.waProfileName,
        waNumber: customers.waNumber,
        optIn: customers.marketingOptIn,
      })
      .from(conversations)
      .innerJoin(customers, eq(customers.id, conversations.customerId))
      .where(eq(conversations.status, 'human'))
      .orderBy(desc(conversations.lastMessageAt))
      .limit(20);

    const conversationIds = inbox.map((item) => item.id);
    if (conversationIds.length > 0) {
      chatRows = await db
        .select({
          conversationId: messages.conversationId,
          direction: messages.direction,
          body: messages.body,
          createdAt: messages.createdAt,
        })
        .from(messages)
        .where(inArray(messages.conversationId, conversationIds))
        .orderBy(asc(messages.createdAt));
    }

    todays = await db
      .select({
        id: bookings.id,
        startAt: bookings.startAt,
        status: bookings.status,
        externalId: bookings.externalId,
        customerName: customers.displayName,
        customerProfile: customers.waProfileName,
        serviceName: services.name,
        barberName: barbers.name,
      })
      .from(bookings)
      .innerJoin(customers, eq(customers.id, bookings.customerId))
      .innerJoin(services, eq(services.id, bookings.serviceId))
      .innerJoin(barbers, eq(barbers.id, bookings.barberId))
      .where(
        and(gte(bookings.startAt, dayStart), lt(bookings.startAt, dayEnd)),
      )
      .orderBy(asc(bookings.startAt))
      .limit(50);

    const queueRows = await db
      .select({ status: jobs.status, count: sql<number>`count(*)::int` })
      .from(jobs)
      .groupBy(jobs.status);
    queue = Object.fromEntries(
      queueRows.map((row) => [row.status, Number(row.count)]),
    );

    const reminderRows = await db
      .select({
        status: reminders.status,
        count: sql<number>`count(*)::int`,
      })
      .from(reminders)
      .where(
        and(
          gte(reminders.scheduledAt, dayStart),
          lt(reminders.scheduledAt, dayEnd),
        ),
      )
      .groupBy(reminders.status);
    reminderStats = Object.fromEntries(
      reminderRows.map((row) => [row.status, Number(row.count)]),
    );
  } catch {
    loadError =
      'Database tidak bisa dihubungi. Periksa DATABASE_URL dan jalankan migrasi.';
  }

  const chats = new Map<string, ChatRow[]>();
  for (const row of chatRows) {
    const list = chats.get(row.conversationId) ?? [];
    list.push(row);
    chats.set(row.conversationId, list);
  }

  const selected =
    tab === 'inbox'
      ? (inbox.find((item) => item.id === selectedParam) ?? inbox[0])
      : undefined;
  const hasParam = Boolean(
    selectedParam && inbox.some((item) => item.id === selectedParam),
  );
  const thread = selected ? (chats.get(selected.id) ?? []).slice(-14) : [];
  const selectedName = selected
    ? (selected.name ?? selected.profileName ?? selected.waNumber)
    : '';
  const mode = (process.env.AGENT_MODE ?? 'live').toLowerCase();

  const envChecks: EnvCheck[] = [
    {
      label: 'DATABASE_URL',
      ok: !loadError && Boolean(process.env.DATABASE_URL),
      hint: loadError ? 'Terpasang, koneksi gagal' : 'Postgres / Neon',
    },
    {
      label: 'WhatsApp',
      ok: Boolean(
        process.env.WA_ACCESS_TOKEN &&
          process.env.WA_PHONE_NUMBER_ID &&
          process.env.WA_VERIFY_TOKEN &&
          process.env.WA_APP_SECRET,
      ),
      hint: 'Token, nomor, verify, app secret',
    },
    {
      label: 'CRON_SECRET',
      ok: Boolean(process.env.CRON_SECRET),
      hint: 'Reminder H-1',
    },
    {
      label: 'ADMIN_PASSWORD',
      ok: Boolean(process.env.ADMIN_PASSWORD),
      hint: 'Bootstrap owner',
    },
    {
      label: 'ADMIN_SESSION_SECRET',
      ok: Boolean(process.env.ADMIN_SESSION_SECRET),
      hint: 'Sesi login 8 jam',
    },
  ];

  const titles: Record<string, string> = {
    inbox: 'Inbox',
    today: 'Hari ini',
    system: 'Sistem',
  };

  return (
    <div className="admin-shell">
      <a className="skip-link" href="#admin-main">
        Lewati ke konten
      </a>

      <aside className="admin-sidebar">
        <div className="admin-sidebar-top">
          <Brand
            tone="light"
            href={session.role === 'owner' ? '/owner' : '/cashier'}
          />
          <p className="admin-sidebar-note">Front desk · Kasomalang</p>
        </div>

        <nav className="admin-nav" aria-label="Navigasi admin">
          <Link
            className="admin-nav-link"
            href={session.role === 'owner' ? '/owner' : '/cashier'}
          >
            <ChevronLeftIcon size={19} />
            <span>Dashboard</span>
          </Link>
          <Link
            href="/admin?tab=inbox"
            className={`admin-nav-link ${tab === 'inbox' ? 'is-active' : ''}`}
            aria-current={tab === 'inbox' ? 'page' : undefined}
          >
            <InboxIcon size={19} />
            <span>Inbox</span>
            <em>{inbox.length}</em>
          </Link>
          <Link
            href="/admin?tab=today"
            className={`admin-nav-link ${tab === 'today' ? 'is-active' : ''}`}
            aria-current={tab === 'today' ? 'page' : undefined}
          >
            <CalendarIcon size={19} />
            <span>Hari ini</span>
            <em>{todays.length}</em>
          </Link>
          <Link
            href="/admin?tab=system"
            className={`admin-nav-link ${tab === 'system' ? 'is-active' : ''}`}
            aria-current={tab === 'system' ? 'page' : undefined}
          >
            <ActivityIcon size={19} />
            <span>Sistem</span>
          </Link>
        </nav>

        <div className="admin-sidebar-foot">
          <span className={`agent-pill is-${mode}`}>
            <span className="status-dot" aria-hidden="true" />
            Bot {mode}
          </span>
          <div className="app-user">
            <strong>{session.user.name ?? session.user.username ?? 'Staf'}</strong>
            <span>@{session.user.username ?? 'staff'}</span>
          </div>
          <form action={logoutAction}>
            <button className="admin-logout" type="submit">
              <LogOutIcon size={17} />
              Keluar
            </button>
          </form>
        </div>
      </aside>

      <div className="admin-main" id="admin-main">
        <header className="admin-topbar">
          <div>
            <h1>{titles[tab]}</h1>
            <p>{todayLabel} · Asia/Jakarta</p>
          </div>
          <div className="admin-top-actions">
            <Link className="admin-top-link" href="/security">
              Keamanan
            </Link>
            <Link className="admin-top-link" href="/status">
              Status proyek
              <ArrowUpRight size={15} />
            </Link>
          </div>
        </header>

        {params.error ? (
          <p className="admin-alert">
            {params.error === 'send'
              ? 'Gagal mengirim pesan. Cek koneksi WhatsApp.'
              : params.error === 'notfound'
                ? 'Percakapan tidak ditemukan.'
                : 'Pesan tidak boleh kosong.'}
          </p>
        ) : null}

        {loadError ? (
          <SetupState checks={envChecks} message={loadError} />
        ) : tab === 'today' ? (
          <section className="admin-section">
            <div className="section-heading">
              <div>
                <h2>Jadwal hari ini</h2>
                <p>
                  {todays.length} booking · sumber mirror Postgres. Booking
                  dari panel lama belum tersinkron.
                </p>
              </div>
            </div>

            {todays.length === 0 ? (
              <div className="admin-empty">
                <span className="empty-icon">
                  <CalendarIcon size={24} />
                </span>
                <h3>Belum ada booking.</h3>
                <p>Booking dari WhatsApp akan muncul di sini.</p>
              </div>
            ) : (
              <div className="schedule">
                {todays.map((booking) => (
                  <div className="schedule-row" key={booking.id}>
                    <span className="schedule-time">
                      {clock(booking.startAt)}
                    </span>
                    <div className="schedule-main">
                      <strong>
                        {booking.customerName ??
                          booking.customerProfile ??
                          'Pelanggan'}
                      </strong>
                      <span>
                        {booking.serviceName} · {booking.barberName}
                      </span>
                    </div>
                    <span
                      className={`status-pill ${statusClass(booking.status)}`}
                    >
                      {STATUS_LABEL[booking.status] ?? booking.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : tab === 'system' ? (
          <SystemSection
            queue={queue}
            reminderStats={reminderStats}
            checks={envChecks}
          />
        ) : (
          <section className="inbox-wrap">
            <div
              className={`inbox ${hasParam ? 'has-param' : ''} ${
                selected ? 'has-selection' : ''
              }`}
            >
              <div className="inbox-list">
                <div className="inbox-list-head">
                  <h2>Butuh admin</h2>
                  <span>{inbox.length}</span>
                </div>

                {inbox.length === 0 ? (
                  <div className="inbox-empty">
                    <span className="empty-icon">
                      <InboxIcon size={22} />
                    </span>
                    <strong>Tidak ada antrean.</strong>
                    <p>Bot menangani semua percakapan saat ini.</p>
                  </div>
                ) : (
                  inbox.map((item) => {
                    const name =
                      item.name ?? item.profileName ?? item.waNumber;
                    const last = chats.get(item.id)?.at(-1);
                    return (
                      <Link
                        href={`/admin?tab=inbox&c=${item.id}`}
                        className={`inbox-item ${
                          item.id === selected?.id ? 'is-active' : ''
                        }`}
                        key={item.id}
                      >
                        <span className="inbox-avatar" aria-hidden="true">
                          {initial(name)}
                        </span>
                        <span className="inbox-copy">
                          <strong>{name}</strong>
                          <small>
                            {last?.body
                              ? last.body.slice(0, 72)
                              : 'Belum ada pesan'}
                          </small>
                        </span>
                        <span className="inbox-meta">
                          <time>
                            {item.lastMessageAt
                              ? clock(item.lastMessageAt)
                              : '—'}
                          </time>
                          <span className="status-dot is-live" />
                        </span>
                      </Link>
                    );
                  })
                )}
              </div>

              <div className="inbox-detail">
                {selected ? (
                  <>
                    <div className="thread-head">
                      <Link
                        href="/admin?tab=inbox"
                        className="thread-back"
                        aria-label="Kembali ke daftar percakapan"
                      >
                        <ChevronLeftIcon size={20} />
                      </Link>
                      <span className="thread-avatar" aria-hidden="true">
                        {initial(selectedName)}
                      </span>
                      <div className="thread-id">
                        <strong>{selectedName}</strong>
                        <small>{selected.waNumber}</small>
                      </div>
                      <span
                        className={`chip ${
                          selected.optIn ? 'chip-ok' : 'chip-muted'
                        }`}
                      >
                        {selected.optIn ? 'Promo aktif' : 'Tanpa promo'}
                      </span>
                    </div>

                    <div className="thread">
                      {thread.length === 0 ? (
                        <p className="thread-empty">
                          Belum ada pesan tersimpan.
                        </p>
                      ) : (
                        thread.map((message, index) => (
                          <div
                            className={`bubble ${
                              message.direction === 'in'
                                ? 'bubble-in'
                                : 'bubble-out'
                            }`}
                            key={`${selected.id}-${index}`}
                          >
                            <p>{message.body ?? '—'}</p>
                            <time>{clock(message.createdAt)}</time>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="thread-foot">
                      <span>Membalas sebagai admin BIMS.</span>
                      <form action={returnToBotAction}>
                        <input
                          type="hidden"
                          name="conversationId"
                          value={selected.id}
                        />
                        <button className="btn-text" type="submit">
                          Kembalikan ke bot
                        </button>
                      </form>
                    </div>

                    <form action={replyAction} className="composer">
                      <input
                        type="hidden"
                        name="conversationId"
                        value={selected.id}
                      />
                      <label className="sr-only" htmlFor="admin-reply">
                        Balas percakapan
                      </label>
                      <textarea
                        id="admin-reply"
                        name="text"
                        rows={2}
                        placeholder="Balas sebagai admin…"
                        required
                      />
                      <button className="btn btn-primary" type="submit">
                        <SendIcon size={17} />
                        Kirim
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="detail-empty">
                    <span className="empty-icon">
                      <UserIcon size={24} />
                    </span>
                    <h3>Pilih percakapan.</h3>
                    <p>
                      Percakapan yang diambil alih dari bot akan muncul di
                      sini.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function SystemSection({
  queue,
  reminderStats,
  checks,
}: {
  queue: Record<string, number>;
  reminderStats: Record<string, number>;
  checks: EnvCheck[];
}) {
  return (
    <section className="admin-section">
      <div className="section-heading">
        <div>
          <h2>Kesehatan sistem</h2>
          <p>
            Antrean, reminder, dan environment. Status runtime ada di{' '}
            <a href="/api/health">/api/health</a>.
          </p>
        </div>
      </div>

      <div className="metric-grid">
        <div className="metric-group">
          <h3>Antrean</h3>
          <dl>
            <div>
              <dt>Menunggu</dt>
              <dd>{queue.queued ?? 0}</dd>
            </div>
            <div>
              <dt>Diproses</dt>
              <dd>{queue.running ?? 0}</dd>
            </div>
            <div>
              <dt>Dead</dt>
              <dd className={(queue.dead ?? 0) > 0 ? 'is-warn' : ''}>
                {queue.dead ?? 0}
              </dd>
            </div>
          </dl>
        </div>

        <div className="metric-group">
          <h3>Reminder hari ini</h3>
          <dl>
            <div>
              <dt>Terkirim</dt>
              <dd>{reminderStats.sent ?? 0}</dd>
            </div>
            <div>
              <dt>Terjadwal</dt>
              <dd>{reminderStats.scheduled ?? 0}</dd>
            </div>
            <div>
              <dt>Gagal</dt>
              <dd className={(reminderStats.failed ?? 0) > 0 ? 'is-warn' : ''}>
                {reminderStats.failed ?? 0}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="readiness">
        <h3>Kesiapan environment</h3>
        {checks.map((check) => (
          <div className="readiness-row" key={check.label}>
            <span className={`readiness-dot ${check.ok ? 'is-ok' : ''}`} />
            <span className="readiness-name">{check.label}</span>
            <span className="readiness-hint">{check.hint}</span>
            <span className={`readiness-state ${check.ok ? 'is-ok' : ''}`}>
              {check.ok ? 'siap' : 'belum'}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function SetupState({
  checks,
  message,
}: {
  checks: EnvCheck[];
  message: string;
}) {
  return (
    <section className="setup">
      <div className="setup-head">
        <span className="empty-icon">
          <ShieldIcon size={24} />
        </span>
        <div>
          <h2>Database belum terhubung.</h2>
          <p>{message}</p>
        </div>
      </div>

      <div className="setup-checks">
        {checks.map((check) => (
          <div className="setup-row" key={check.label}>
            <span className={`readiness-dot ${check.ok ? 'is-ok' : ''}`} />
            <code>{check.label}</code>
            <span>{check.hint}</span>
            <span className={`readiness-state ${check.ok ? 'is-ok' : ''}`}>
              {check.ok ? 'siap' : 'belum'}
            </span>
          </div>
        ))}
      </div>

      <div className="setup-command">
        <span>Setelah database siap</span>
        <code>npm run db:migrate</code>
      </div>

      <div className="setup-actions">
        <Link className="btn btn-primary" href="/status">
          Lihat status proyek
          <ArrowUpRight size={17} />
        </Link>
        <a className="btn btn-ghost" href="/api/health">
          Cek health
        </a>
      </div>
    </section>
  );
}
