import { logger } from '@/lib/logger';
import { normalizePhone } from '@/lib/phone';
import {
  dayOfWeekFromDateKey,
  parseDateKey,
  toDateKey,
} from '@/lib/time';
import { sendTextMessage } from '@/lib/wa/client';
import {
  getReport,
  resolveReportRange,
  type ReportPeriod,
} from '@/server/reports';
import { buildDigestText } from '@/server/reports/digest';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return Response.json({ error: 'CRON_SECRET belum diset.' }, { status: 500 });
  }
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const adminNumber = process.env.ADMIN_WA_NUMBER;
  if (!adminNumber) {
    return Response.json(
      { error: 'ADMIN_WA_NUMBER belum diset.' },
      { status: 503 },
    );
  }

  const url = new URL(request.url);
  const date = url.searchParams.get('date') ?? toDateKey(new Date());
  const requested = url.searchParams.get('period');

  if (requested && !['day', 'week', 'month'].includes(requested)) {
    return Response.json({ error: 'Period tidak valid.' }, { status: 400 });
  }

  const periods: ReportPeriod[] = requested
    ? [requested as ReportPeriod]
    : ['day'];

  if (!requested) {
    if (dayOfWeekFromDateKey(date) === 1) periods.push('week');
    if (parseDateKey(date).day === 1) periods.push('month');
  }

  let to: string;
  try {
    to = normalizePhone(adminNumber);
  } catch {
    return Response.json(
      { error: 'ADMIN_WA_NUMBER tidak valid.' },
      { status: 500 },
    );
  }

  const sent: Array<{ period: ReportPeriod; messageId: string | null }> = [];

  for (const period of periods) {
    const report = await getReport(resolveReportRange(period, date));
    const text = buildDigestText(report);
    const result = await sendTextMessage(to, text);
    sent.push({ period, messageId: result.messageId });
    logger.info('report.digest_sent', {
      period,
      range: report.range,
      messageId: result.messageId,
    });
  }

  return Response.json({ ok: true, sent });
}
