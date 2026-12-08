import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { ReportView } from '@/components/report-view';
import { getDb } from '@/db/client';
import { cashCloses } from '@/db/schema';
import { isValidDateKey, toDateKey } from '@/lib/time';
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
        <form action="/owner/reports" method="get" className="search-form">
          <input type="hidden" name="period" value={period} />
          <label>
            Tanggal
            <input type="date" name="date" defaultValue={date} />
          </label>
          <button className="btn btn-primary btn-sm" type="submit">
            Lihat
          </button>
          <Link className="btn btn-ghost btn-sm" href="/owner">
            Owner
          </Link>
        </form>
      </div>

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
      />
    </>
  );
}
