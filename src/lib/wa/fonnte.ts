import { randomUUID } from 'node:crypto';
import { fetchJsonWithRetry, HttpError } from '../http';
import { logger } from '../logger';
import { normalizePhone } from '../phone';
import type { NormalizedInboundMessage } from './types';

type FonnteResponse = {
  status?: boolean;
  id?: string[] | string;
  reason?: string;
  detail?: string;
};

type UnknownRecord = Record<string, unknown>;

function asRecord(value: unknown): UnknownRecord | null {
  return value && typeof value === 'object'
    ? (value as UnknownRecord)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function fonnteToken(): string {
  const token = process.env.FONNTE_TOKEN;
  if (!token) {
    throw new Error('FONNTE_TOKEN belum diset.');
  }
  return token;
}

function chunkMessage(text: string, maxLength = 3800, maxChunks = 3): string[] {
  if (text.length <= maxLength) return [text];

  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > 0 && chunks.length < maxChunks) {
    if (remaining.length <= maxLength) {
      chunks.push(remaining);
      break;
    }

    const slice = remaining.slice(0, maxLength);
    const breakAt = Math.max(slice.lastIndexOf('\n'), slice.lastIndexOf('. '));
    const cut = breakAt > maxLength * 0.5 ? breakAt + 1 : maxLength;

    chunks.push(remaining.slice(0, cut).trim());
    remaining = remaining.slice(cut).trim();
  }

  if (remaining.length > 0) {
    chunks[chunks.length - 1] =
      `${chunks[chunks.length - 1].slice(0, maxLength - 1)}…`;
  }

  return chunks;
}

async function postMessage(
  target: string,
  message: string,
): Promise<FonnteResponse> {
  try {
    return await fetchJsonWithRetry<FonnteResponse>(
      'https://api.fonnte.com/send',
      {
        method: 'POST',
        headers: {
          Authorization: fonnteToken(),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ target, message }).toString(),
      },
      { attempts: 3, timeoutMs: 10_000 },
    );
  } catch (error) {
    if (error instanceof HttpError) {
      logger.error('fonnte.send_failed', {
        status: error.status,
        body: error.body.slice(0, 200),
      });
    }
    throw error;
  }
}

export async function sendFonnteText(
  to: string,
  body: string,
): Promise<{ messageId: string | null; chunks: number }> {
  const target = normalizePhone(to);
  const chunks = chunkMessage(body.trim());
  let firstMessageId: string | null = null;

  for (const chunk of chunks) {
    const response = await postMessage(target, chunk);

    if (response.status === false) {
      throw new Error(
        `Fonnte menolak pesan: ${response.reason ?? response.detail ?? 'unknown'}`,
      );
    }

    if (!firstMessageId) {
      const id = Array.isArray(response.id)
        ? response.id[0]
        : response.id;
      firstMessageId = id ?? null;
    }
  }

  return { messageId: firstMessageId, chunks: chunks.length };
}

export function extractFonnteMessages(payload: unknown): {
  messages: NormalizedInboundMessage[];
  statusCount: number;
} {
  const root = asRecord(payload);
  if (!root) return { messages: [], statusCount: 0 };

  const record = asRecord(root.data) ?? root;
  const sender =
    asString(record.sender) ??
    asString(record.from) ??
    asString(record.phone);
  const text =
    asString(record.message) ??
    asString(record.text) ??
    asString(record.body);

  if (!sender || sender.includes('@g.us')) {
    return {
      messages: [],
      statusCount: text ? 0 : record.status ? 1 : 0,
    };
  }

  if (!text) {
    return { messages: [], statusCount: record.status ? 1 : 0 };
  }

  const id =
    asString(record.id) ??
    asString(record.message_id) ??
    `fonnte-${randomUUID()}`;

  return {
    messages: [
      {
        waMessageId: id,
        from: sender,
        timestamp: new Date().toISOString(),
        type: asString(record.type) ?? 'text',
        text,
        profileName: asString(record.name) ?? asString(record.pushname),
        phoneNumberId: asString(record.device),
        displayPhoneNumber: null,
      },
    ],
    statusCount: 0,
  };
}
