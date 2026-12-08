import { and, eq, gte, inArray, lt } from 'drizzle-orm';
import { getDb } from '@/db/client';
import {
  barbers,
  bookings,
  cashCloses,
  customers,
  payments,
  services,
} from '@/db/schema';
import {
  addDaysToDateKey,
  dayOfWeekFromDateKey,
  formatDateKeyId,
  isValidDateKey,
  zonedDateTimeToUtc,
} from '@/lib/time';

export type ReportPeriod = 'day' | 'week' | 'month';

export type ReportRange = {
  period: ReportPeriod;
  from: string;
  to: string;
  label: string;
};

export function resolveReportRange(
  period: ReportPeriod,
  dateKey: string,
): ReportRange {
  if (!isValidDateKey(dateKey)) {
    throw new Error('Tanggal tidak valid');
  }

  if (period === 'day') {
    return {
      period,
      from: dateKey,
      to: dateKey,
      label: formatDateKeyId(dateKey),
    };
  }

  if (period === 'week') {
    const day = dayOfWeekFromDateKey(dateKey);
    const offset = (day + 6) % 7;
    const from = addDaysToDateKey(dateKey, -offset);
    const to = addDaysToDateKey(from, 6);
    return {
      period,
      from,
      to,
      label: `${formatDateKeyId(from)} – ${formatDateKeyId(to)}`,
    };
  }

  const [year, month] = dateKey.split('-').map(Number);
  const from = `${year}-${String(month).padStart(2, '0')}-01`;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const to = addDaysToDateKey(
    `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`,
    -1,
  );
  return {
    period,
    from,
    to,
    label: new Intl.DateTimeFormat('id-ID', {
      month: 'long',
      year: 'numeric',
    }).format(new Date(Date.UTC(year, month - 1, 1))),
  };
}

export type BarberReport = {
  name: string;
  bookings: number;
  completed: number;
  revenue: number;
  commission: number;
};

export type ServiceReport = {
  name: string;
  count: number;
  revenue: number;
};

export type ReportData = {
  range: ReportRange;
  bookings: {
    total: number;
    pending: number;
    confirmed: number;
    completed: number;
    cancelled: number;
    noShow: number;
    walkin: number;
    web: number;
    whatsapp: number;
    admin: number;
  };
  revenue: {
    net: number;
    cash: number;
    qris: number;
    refunded: number;
    averageTicket: number;
    commission: number;
  };
  customers: {
    newCount: number;
    repeatCount: number;
  };
  serviceMix: ServiceReport[];
  barbers: BarberReport[];
  cash: {
    expected: number;
    counted: number;
    variance: number;
    closedDays: number;
  };
};

export async function getReport(range: ReportRange): Promise<ReportData> {
  const db = getDb();
  const start = zonedDateTimeToUtc(range.from, 0);
  const end = zonedDateTimeToUtc(addDaysToDateKey(range.to, 1), 0);

  const bookingRows = await db
    .select({
      id: bookings.id,
      status: bookings.status,
      source: bookings.source,
      customerId: bookings.customerId,
      serviceName: services.name,
      barberName: barbers.name,
    })
    .from(bookings)
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .where(and(gte(bookings.startAt, start), lt(bookings.startAt, end)));

  const paymentRows = await db
    .select({
      amount: payments.amount,
      method: payments.method,
      refunded: payments.refundedAmount,
      commission: payments.commissionAmount,
      serviceName: services.name,
      barberName: barbers.name,
    })
    .from(payments)
    .innerJoin(bookings, eq(bookings.id, payments.bookingId))
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .where(and(gte(payments.paidAt, start), lt(payments.paidAt, end)));

  const cashCloseRows = await db
    .select({
      expectedCash: cashCloses.expectedCash,
      countedCash: cashCloses.countedCash,
      variance: cashCloses.variance,
    })
    .from(cashCloses)
    .where(
      and(
        gte(cashCloses.businessDate, range.from),
        lt(cashCloses.businessDate, addDaysToDateKey(range.to, 1)),
      ),
    );

  const bookingStats = {
    total: bookingRows.length,
    pending: 0,
    confirmed: 0,
    completed: 0,
    cancelled: 0,
    noShow: 0,
    walkin: 0,
    web: 0,
    whatsapp: 0,
    admin: 0,
  };

  const serviceMap = new Map<string, ServiceReport>();
  const barberMap = new Map<string, BarberReport>();
  const customerIds = new Set<string>();

  for (const row of bookingRows) {
    customerIds.add(row.customerId);
    if (row.status === 'pending') bookingStats.pending += 1;
    if (row.status === 'confirmed') bookingStats.confirmed += 1;
    if (row.status === 'completed') bookingStats.completed += 1;
    if (row.status === 'cancelled') bookingStats.cancelled += 1;
    if (row.status === 'no_show') bookingStats.noShow += 1;
    if (row.source === 'walkin') bookingStats.walkin += 1;
    if (row.source === 'web') bookingStats.web += 1;
    if (row.source === 'whatsapp') bookingStats.whatsapp += 1;
    if (row.source === 'admin') bookingStats.admin += 1;

    const service = serviceMap.get(row.serviceName) ?? {
      name: row.serviceName,
      count: 0,
      revenue: 0,
    };
    service.count += 1;
    serviceMap.set(row.serviceName, service);

    const barber = barberMap.get(row.barberName) ?? {
      name: row.barberName,
      bookings: 0,
      completed: 0,
      revenue: 0,
      commission: 0,
    };
    barber.bookings += 1;
    if (row.status === 'completed') barber.completed += 1;
    barberMap.set(row.barberName, barber);
  }

  const revenue = {
    net: 0,
    cash: 0,
    qris: 0,
    refunded: 0,
    averageTicket: 0,
    commission: 0,
  };

  for (const row of paymentRows) {
    const net = Math.max(0, row.amount - row.refunded);
    revenue.net += net;
    revenue.refunded += row.refunded;
    revenue.commission += row.commission;
    if (row.method === 'cash') revenue.cash += net;
    if (row.method === 'qris') revenue.qris += net;

    const service = serviceMap.get(row.serviceName) ?? {
      name: row.serviceName,
      count: 0,
      revenue: 0,
    };
    service.revenue += net;
    serviceMap.set(row.serviceName, service);

    const barber = barberMap.get(row.barberName) ?? {
      name: row.barberName,
      bookings: 0,
      completed: 0,
      revenue: 0,
      commission: 0,
    };
    barber.revenue += net;
    barber.commission += row.commission;
    barberMap.set(row.barberName, barber);
  }

  revenue.averageTicket =
    bookingStats.completed > 0
      ? Math.round(revenue.net / bookingStats.completed)
      : 0;

  const cash = cashCloseRows.reduce(
    (acc, row) => {
      acc.expected += row.expectedCash;
      acc.counted += row.countedCash;
      acc.variance += row.variance;
      acc.closedDays += 1;
      return acc;
    },
    { expected: 0, counted: 0, variance: 0, closedDays: 0 },
  );

  const newCount = await countNewCustomers(range, customerIds);
  return {
    range,
    bookings: bookingStats,
    revenue,
    customers: {
      newCount,
      repeatCount: Math.max(0, customerIds.size - newCount),
    },
    serviceMix: [...serviceMap.values()].sort((a, b) => b.count - a.count),
    barbers: [...barberMap.values()].sort((a, b) => b.revenue - a.revenue),
    cash,
  };
}

async function countNewCustomers(
  range: ReportRange,
  customerIds: Set<string>,
): Promise<number> {
  if (customerIds.size === 0) return 0;
  const db = getDb();
  const start = zonedDateTimeToUtc(range.from, 0);
  const rows = await db
    .select({ id: customers.id })
    .from(customers)
    .where(
      and(
        gte(customers.firstSeenAt, start),
        lt(customers.firstSeenAt, zonedDateTimeToUtc(addDaysToDateKey(range.to, 1), 0)),
        inArray(customers.id, [...customerIds]),
      ),
    );
  return rows.length;
}
