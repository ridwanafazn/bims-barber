import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Meta mengirim `X-Hub-Signature-256: sha256=<hex>`.
 * Signature dihitung dari body mentah (bukan hasil JSON.parse).
 */
export function verifyMetaSignature(
  rawBody: string,
  header: string | null,
  appSecret: string,
): boolean {
  if (!header || !header.startsWith('sha256=')) return false;
  if (!appSecret) return false;

  const given = header.slice('sha256='.length);
  const expected = createHmac('sha256', appSecret)
    .update(Buffer.from(rawBody, 'utf8'))
    .digest('hex');

  if (given.length !== expected.length) return false;

  const givenBuffer = Buffer.from(given, 'hex');
  const expectedBuffer = Buffer.from(expected, 'hex');

  if (givenBuffer.length !== expectedBuffer.length) return false;

  return timingSafeEqual(givenBuffer, expectedBuffer);
}
