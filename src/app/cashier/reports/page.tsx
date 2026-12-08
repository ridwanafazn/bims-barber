import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { CalendarIcon } from '@/components/icons';
import { ReportView } from '@/components/report-view';
import { getDb } from '@/db/client';
import { cashCloses } from '@/db/schema';
import { isValidDateKey, toDateKey } from '@/lib/time';
import { requireStaff } from '@/server/auth/session';
import { getReport, resolveReportRange } from '@/server/reports';

export const dynamic = 'force-dynamic';

export default async function CashierReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; ok?: string; error?: string }>;
}) {
  await requireStaff(['cashier', 'owner']);
  const params = await searchParams;
  const date =
    params.date && isValidDateKey(params.date)
      ? params.date
      : toDateKey(new Date());

  const range = resolveReportRange('day', date);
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
          Tutup kas gagal. Periksa nominal.
        </p>
      ) : null}

      <div className="report-date-bar">
        <form action="/cashier/reports" method="get" className="search-form">
          <label>
            Tanggal
            <input type="date" name="date" defaultValue={date} />
          </label>
          <button className="btn btn-primary btn-sm" type="submit">
            Lihat
          </button>
          <Link className="btn btn-ghost btn-sm" href="/cashier">
            Hari ini
          </Link>
        </form>
        <span className="app-chip">
          <CalendarIcon size={15} />
          {report.range.label}
        </span>
      </div>

      <ReportView
        report={report}
        date={date}
        cashClose={
          cashClose
            ? {
                expectedCash: cashClose.expectedCash,
                countedCash: cashClose.countedCash,
                variance: cashClose.variance,
                note: cashClose.note,
              }
            : null
        }
        returnTo="/cashier/reports"
      />
    </>
  );
}
