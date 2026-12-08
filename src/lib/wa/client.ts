import { waConfig } from '../config';
import { fetchJsonWithRetry, HttpError } from '../http';
import { logger } from '../logger';
import { normalizePhone } from '../phone';
import { sendFonnteText } from './fonnte';

export type WhatsAppProvider = 'meta' | 'fonnte';

export function waProvider(): WhatsAppProvider {
  return process.env.WA_PROVIDER === 'meta' ? 'meta' : 'fonnte';
}

type GraphError = {
  error?: {
    message?: string;
    type?: string;
    code?: number;
    error_subcode?: number;
    fbtrace_id?: string;
  };
};

type SendMessageResponse = {
  messaging_product?: string;
  contacts?: { input: string; wa_id: string }[];
  messages?: { id: string }[];
};

export class WhatsAppError extends Error {
  readonly status: number;
  readonly code: number | null;
  readonly traceId: string | null;

  constructor(message: string, status: number, code: number | null, traceId: string | null) {
    super(message);
    this.name = 'WhatsAppError';
    this.status = status;
    this.code = code;
    this.traceId = traceId;
  }
}

function endpoint(): string {
  return `https://graph.facebook.com/${waConfig.apiVersion}/${waConfig.phoneNumberId}/messages`;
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
    chunks[chunks.length - 1] = `${chunks[chunks.length - 1].slice(0, maxLength - 1)}…`;
  }

  return chunks;
}

async function postMessage(payload: Record<string, unknown>): Promise<SendMessageResponse> {
  try {
    return await fetchJsonWithRetry<SendMessageResponse>(
      endpoint(),
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${waConfig.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ messaging_product: 'whatsapp', ...payload }),
      },
      { attempts: 3, timeoutMs: 10_000 },
    );
  } catch (error) {
    if (error instanceof HttpError) {
      let parsed: GraphError = {};
      try {
        parsed = JSON.parse(error.body) as GraphError;
      } catch {
        // biarkan kosong
      }
      const message = parsed.error?.message ?? error.message;
      logger.error('wa.send_failed', {
        status: error.status,
        code: parsed.error?.code ?? null,
        traceId: parsed.error?.fbtrace_id ?? null,
      });
      throw new WhatsAppError(
        message,
        error.status,
        parsed.error?.code ?? null,
        parsed.error?.fbtrace_id ?? null,
      );
    }
    throw error;
  }
}

async function sendMetaText(
  to: string,
  body: string,
): Promise<{ messageId: string | null; chunks: number }> {
  const normalized = normalizePhone(to);
  const chunks = chunkMessage(body.trim());
  let firstMessageId: string | null = null;

  for (const chunk of chunks) {
    const response = await postMessage({
      to: normalized,
      type: 'text',
      text: { body: chunk, preview_url: false },
    });

    if (!firstMessageId) {
      firstMessageId = response.messages?.[0]?.id ?? null;
    }
  }

  return { messageId: firstMessageId, chunks: chunks.length };
}

async function markMetaMessageRead(messageId: string): Promise<void> {
  await postMessage({
    status: 'read',
    message_id: messageId,
  });
}

async function sendMetaTemplate(
  to: string,
  templateName: string,
  languageCode: string,
  params: string[],
): Promise<{ messageId: string | null }> {
  const normalized = normalizePhone(to);

  const response = await postMessage({
    to: normalized,
    type: 'template',
    template: {
      name: templateName,
      language: { code: languageCode },
      ...(params.length > 0
        ? {
            components: [
              {
                type: 'body',
                parameters: params.map((text) => ({ type: 'text', text })),
              },
            ],
          }
        : {}),
    },
  });

  return { messageId: response.messages?.[0]?.id ?? null };
}

export async function sendTextMessage(
  to: string,
  body: string,
): Promise<{ messageId: string | null; chunks: number }> {
  if (waProvider() === 'fonnte') {
    return sendFonnteText(to, body);
  }
  return sendMetaText(to, body);
}

export async function markMessageRead(messageId: string): Promise<void> {
  if (waProvider() === 'fonnte') return;
  await markMetaMessageRead(messageId);
}

export async function sendTemplateMessage(
  to: string,
  templateName: string,
  languageCode: string,
  params: string[],
): Promise<{ messageId: string | null }> {
  if (waProvider() === 'fonnte') {
    throw new Error(
      'Template WhatsApp hanya tersedia untuk provider Meta. Gunakan sendTextMessage untuk Fonnte.',
    );
  }
  return sendMetaTemplate(to, templateName, languageCode, params);
}
