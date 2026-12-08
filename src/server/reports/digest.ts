import { rupiah } from '@/lib/pricing';
import type { ReportData } from '../reports';

export function buildDigestText(report: ReportData): string {
  const lines = [
    `REKAP BIMS — ${report.range.label}`,
    `Booking: ${report.bookings.total} (${report.bookings.completed} selesai, ${report.bookings.noShow} tidak hadir)`,
    `Revenue: ${rupiah(report.revenue.net)} (cash ${rupiah(
      report.revenue.cash,
    )}, QRIS ${rupiah(report.revenue.qris)})`,
    `Rata-rata per booking: ${rupiah(report.revenue.averageTicket)}`,
    `Komisi barber: ${rupiah(report.revenue.commission)}`,
  ];

  if (report.cash.closedDays > 0) {
    lines.push(
      `Tutup kas: ${report.cash.closedDays} hari, selisih ${rupiah(
        report.cash.variance,
      )}`,
    );
  }

  if (report.barbers.length > 0) {
    lines.push('Barber:');
    for (const barber of report.barbers.slice(0, 5)) {
      lines.push(
        `- ${barber.name}: ${barber.completed}/${barber.bookings} selesai, ${rupiah(
          barber.revenue,
        )}, komisi ${rupiah(barber.commission)}`,
      );
    }
  }

  return lines.join('\n');
}
