import Link from 'next/link';
import { closeCashAction } from '@/app/cashier/actions';
import { PrintButton } from '@/components/print-button';
import { SubmitButton } from '@/components/submit-button';
import { rupiah } from '@/lib/pricing';
import type { ReportData } from '@/server/reports';

type CashCloseView = {
  expectedCash: number;
  countedCash: number;
  variance: number;
  note: string | null;
} | null;

export function ReportView({
  report,
  date,
  cashClose,
  returnTo,
  nav,
}: {
  report: ReportData;
  date: string;
  cashClose: CashCloseView;
  returnTo: string;
  /** Navigasi tanggal, ditaruh tepat di bawah judul. */
  nav?: React.ReactNode;
}) {
  const expectedCash = report.revenue.cash;
  const countedCash = cashClose?.countedCash ?? null;
  const variance = countedCash === null ? null : countedCash - expectedCash;

  return (
    <>
      <div className="app-page-head report-head">
        <div>
          <p className="app-kicker">Rekap</p>
          <h1>
            {report.range.period === 'day'
              ? 'Harian'
              : report.range.period === 'week'
                ? 'Mingguan'
                : 'Bulanan'}
          </h1>
          <p>{report.range.label}</p>
        </div>
        <div className="app-head-actions">
          <PrintButton />
          <a
            className="btn btn-ghost btn-sm"
            href={`/api/staff/export/bookings?from=${report.range.from}&to=${report.range.to}`}
          >
            Export CSV
          </a>
        </div>
      </div>

      <p className="print-meta">
        BIMS Barber and Shop · Rekap{' '}
        {report.range.period === 'day'
          ? 'harian'
          : report.range.period === 'week'
            ? 'mingguan'
            : 'bulanan'}{' '}
        · {report.range.label} · dicetak{' '}
        {new Date().toLocaleString('id-ID', {
          timeZone: 'Asia/Jakarta',
          dateStyle: 'medium',
          timeStyle: 'short',
        })}
      </p>

      {nav}

      <section className="report-grid" aria-label="Ringkasan rekap">
        <article className="report-metric">
          <span>Pendapatan bersih</span>
          <strong>{rupiah(report.revenue.net)}</strong>
          <small>
            Cash {rupiah(report.revenue.cash)} · QRIS{' '}
            {rupiah(report.revenue.qris)}
          </small>
        </article>
        <article className="report-metric">
          <span>Booking</span>
          <strong>{report.bookings.total}</strong>
          <small>
            {report.bookings.completed} selesai · {report.bookings.noShow} tidak
            hadir
          </small>
        </article>
        <article className="report-metric">
          <span>Rata-rata per booking</span>
          <strong>{rupiah(report.revenue.averageTicket)}</strong>
          <small>Dari booking selesai</small>
        </article>
        <article className="report-metric">
          <span>Komisi barber</span>
          <strong>{rupiah(report.revenue.commission)}</strong>
          <small>Total periode ini</small>
        </article>
      </section>

      <section className="app-panel">
        <div className="app-panel-head">
          <div>
            <div>
              <h2>
                {report.range.period === 'day' ? 'Tutup kas' : 'Kas periode'}
              </h2>
              <p>
                {report.range.period === 'day'
                  ? `Kas seharusnya ${rupiah(
                      expectedCash,
                    )}. Masukkan uang fisik yang dihitung.`
                  : `Kas seharusnya ${rupiah(
                      expectedCash,
                    )} dari pembayaran cash pada periode ini.`}
              </p>
            </div>
          </div>
          {cashClose ? (
            <span
              className={`status-badge ${
                cashClose.variance === 0 ? 'is-ok' : 'is-warn'
              }`}
            >
              {cashClose.variance === 0 ? 'Cocok' : 'Selisih'}
            </span>
          ) : null}
        </div>

        <div className="cash-close-grid">
          <div>
            <span>Kas seharusnya</span>
            <strong>{rupiah(expectedCash)}</strong>
          </div>
          <div>
            <span>Dihitung</span>
            <strong>{countedCash === null ? '—' : rupiah(countedCash)}</strong>
          </div>
          <div className={variance === 0 ? 'is-ok' : 'is-warn'}>
            <span>Selisih</span>
            <strong>{variance === null ? '—' : rupiah(variance)}</strong>
          </div>
          <div>
            <span>Hari ditutup</span>
            <strong>{report.cash.closedDays}</strong>
          </div>
        </div>

        {report.range.period === 'day' ? (
          <form action={closeCashAction} className="app-form-grid">
            <input type="hidden" name="date" value={date} />
            <input type="hidden" name="returnTo" value={returnTo} />
            <label>
              Uang fisik dihitung
              <input
                name="countedCash"
                type="number"
                min={0}
                defaultValue={cashClose?.countedCash ?? ''}
                placeholder={String(expectedCash)}
                required
              />
            </label>
            <label>
              Catatan (opsional)
              <input
                name="note"
                defaultValue={cashClose?.note ?? ''}
                placeholder="Contoh: setoran ke owner"
              />
            </label>
            <div className="app-form-actions">
              <SubmitButton pendingLabel="Menyimpan…">
                {cashClose ? 'Perbarui tutup kas' : 'Tutup kas'}
              </SubmitButton>
            </div>
          </form>
        ) : null}
      </section>

      <div className="report-columns">
        <section className="app-panel">
          <div className="app-panel-head">
            <div>
              <div>
                <h2>Layanan</h2>
                <p>Jumlah booking dan revenue.</p>
              </div>
            </div>
          </div>
          <div className="report-list">
            {report.serviceMix.map((item) => (
              <div className="report-row" key={item.name}>
                <span>{item.name}</span>
                <strong>{rupiah(item.revenue)}</strong>
                <small>{item.count} booking</small>
              </div>
            ))}
          </div>
        </section>

        <section className="app-panel">
          <div className="app-panel-head">
            <div>
              <div>
                <h2>Barber</h2>
                <p>Revenue dan komisi.</p>
              </div>
            </div>
          </div>
          <div className="report-list">
            {report.barbers.map((item) => (
              <div className="report-row" key={item.name}>
                <span>{item.name}</span>
                <strong>{rupiah(item.revenue)}</strong>
                <small>
                  {item.completed}/{item.bookings} selesai · komisi{' '}
                  {rupiah(item.commission)}
                </small>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="app-panel report-small">
        <div className="app-panel-head">
          <div>
            <div>
              <h2>Kanal & pelanggan</h2>
              <p>Campuran sumber booking dan retensi.</p>
            </div>
          </div>
        </div>
        <div className="report-channels">
          <span>Web {report.bookings.web}</span>
          <span>WhatsApp {report.bookings.whatsapp}</span>
          <span>Walk-in {report.bookings.walkin}</span>
          <span>Kasir {report.bookings.admin}</span>
          <span>Baru {report.customers.newCount}</span>
          <span>Langganan {report.customers.repeatCount}</span>
        </div>
      </section>
    </>
  );
}
