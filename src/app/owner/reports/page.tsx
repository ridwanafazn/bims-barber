import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { ReportView } from '@/components/report-view';
import { getDb } from '@/db/client';
import { cashCloses } from '@/db/schema';
import { DateNav } from '@/components/date-nav';
import { addDaysToDateKey, isValidDateKey, toDateKey } from '@/lib/time';
import { requireStaff } from '@/server/auth/session';
import {
  getReport,
  resolveReportRange,
  type ReportPeriod,
} from '@/server/reports';

export const dynamic = 'force-dynamic';

const PERIODS: Array<{ id: ReportPeriod; label: string }> = [
  { id: 'day', label: 'Harian' },
  { id: 'week', label: 'Mingguan' },
  { id: 'month', label: 'Bulanan' },
];

export default async function OwnerReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    period?: string;
    date?: string;
    ok?: string;
    error?: string;
  }>;
}) {
  await requireStaff(['owner']);
  const params = await searchParams;
  const period: ReportPeriod =
    params.period === 'week' || params.period === 'month'
      ? params.period
      : 'day';
  const date =
    params.date && isValidDateKey(params.date)
      ? params.date
      : toDateKey(new Date());

  const monthStart = date.slice(0, 8) + '01';
  const range = resolveReportRange(period, date);
  const report = await getReport(range);
  const db = getDb();
  const [cashClose] = await db
    .select()
    .from(cashCloses)
    .where(eq(cashCloses.businessDate, date))
    .limit(1);

  return (
    <>
      {params.ok === 'closed' ? (
        <p className="form-success" role="status">
          Tutup kas disimpan.
        </p>
      ) : null}
      {params.error ? (
        <p className="form-error" role="alert">
          Aksi gagal. Periksa nominal.
        </p>
      ) : null}

      <ReportView
        report={report}
        date={date}
        cashClose={
          period === 'day' && cashClose
            ? {
                expectedCash: cashClose.expectedCash,
                countedCash: cashClose.countedCash,
                variance: cashClose.variance,
                note: cashClose.note,
              }
            : null
        }
        returnTo={`/owner/reports?period=${period}`}
        nav={
          <>
            <div className="report-date-bar">
              <nav className="report-tabs" aria-label="Periode rekap">
                {PERIODS.map((item) => (
                  <Link
                    key={item.id}
                    className={`report-tab ${period === item.id ? 'is-active' : ''}`}
                    href={`/owner/reports?period=${item.id}&date=${date}`}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>
            <DateNav
              basePath="/owner/reports"
              date={date}
              today={toDateKey(new Date())}
              params={{ period }}
              step={period === 'week' ? 7 : 1}
              stepLabel={period === 'month' ? 'bulan' : 'hari'}
              prev={
                period === 'month'
                  ? addDaysToDateKey(monthStart, -1)
                  : undefined
              }
              next={
                period === 'month'
                  ? addDaysToDateKey(monthStart, 32).slice(0, 8) + '01'
                  : undefined
              }
            />
          </>
        }
      />
    </>
  );
}
