import { z } from 'zod';
import type { NormalizedInboundMessage, NormalizedWebhook } from './types';

/**
 * Parser dibuat toleran: perubahan kecil pada payload Meta tidak boleh
 * membuat webhook gagal total. Field yang tidak dikenal diabaikan.
 */

const envelopeSchema = z.object({
  object: z.string().optional(),
  entry: z
    .array(
      z.object({
        id: z.string().optional(),
        changes: z
          .array(
            z.object({
              field: z.string().optional(),
              value: z.unknown(),
            }),
          )
          .optional(),
      }),
    )
    .default([]),
});

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return value && typeof value === 'object' ? (value as UnknownRecord) : null;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function extractText(message: UnknownRecord): string | null {
  const type = asString(message.type);

  if (type === 'text') {
    return asString(asRecord(message.text)?.body);
  }
  if (type === 'button') {
    return asString(asRecord(message.button)?.text);
  }
  if (type === 'interactive') {
    const interactive = asRecord(message.interactive);
    const buttonReply = asRecord(interactive?.button_reply);
    const listReply = asRecord(interactive?.list_reply);
    return asString(buttonReply?.title) ?? asString(listReply?.title);
  }
  if (type === 'reaction') {
    return asString(asRecord(message.reaction)?.emoji);
  }

  return null;
}

export function extractInboundMessages(payload: unknown): NormalizedWebhook {
  const parsed = envelopeSchema.safeParse(payload);
  if (!parsed.success) {
    return { messages: [], statusCount: 0, phoneNumberId: null };
  }

  const messages: NormalizedInboundMessage[] = [];
  let statusCount = 0;
  let phoneNumberId: string | null = null;

  for (const entry of parsed.data.entry) {
    for (const change of entry.changes ?? []) {
      const value = asRecord(change.value);
      if (!value) continue;

      const metadata = asRecord(value.metadata);
      phoneNumberId = asString(metadata?.phone_number_id) ?? phoneNumberId;

      const contacts = Array.isArray(value.contacts) ? value.contacts : [];
      const nameByWaId = new Map<string, string>();
      for (const contact of contacts) {
        const record = asRecord(contact);
        const waId = asString(record?.wa_id);
        const profile = asRecord(record?.profile);
        const name = asString(profile?.name);
        if (waId && name) nameByWaId.set(waId, name);
      }

      if (Array.isArray(value.statuses)) {
        statusCount += value.statuses.length;
      }

      const rawMessages = Array.isArray(value.messages) ? value.messages : [];
      for (const raw of rawMessages) {
        const message = asRecord(raw);
        const id = asString(message?.id);
        const from = asString(message?.from);
        if (!message || !id || !from) continue;

        const timestampSeconds = Number(message.timestamp);
        const timestamp = Number.isFinite(timestampSeconds)
          ? new Date(timestampSeconds * 1000).toISOString()
          : new Date().toISOString();

        messages.push({
          waMessageId: id,
          from,
          timestamp,
          type: asString(message.type) ?? 'unknown',
          text: extractText(message),
          profileName: nameByWaId.get(from) ?? null,
          phoneNumberId: asString(metadata?.phone_number_id),
          displayPhoneNumber: asString(metadata?.display_phone_number),
        });
      }
    }
  }

  return { messages, statusCount, phoneNumberId };
}
