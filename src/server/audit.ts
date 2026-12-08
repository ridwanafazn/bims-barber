import { getDb } from '@/db/client';
import { auditLogs } from '@/db/schema';
import { logger } from '@/lib/logger';

export type AuditInput = {
  actorUserId?: string | null;
  actorRole?: string | null;
  actorLabel?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  diff?: Record<string, unknown> | null;
};

export async function writeAudit(input: AuditInput): Promise<void> {
  try {
    const db = getDb();
    await db.insert(auditLogs).values({
      adminUserId: input.actorUserId ?? null,
      actorRole: input.actorRole ?? null,
      actorLabel: input.actorLabel ?? null,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId ?? null,
      diff: input.diff ?? null,
    });
  } catch (error) {
    logger.error('audit.write_failed', {
      action: input.action,
      entity: input.entity,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

export function maskPhone(phone: string): string {
  if (phone.length <= 6) return '***';
  return `${phone.slice(0, 4)}***${phone.slice(-3)}`;
}
