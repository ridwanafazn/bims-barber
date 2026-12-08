import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { verifyMetaSignature } from '@/lib/signature';

function sign(body: string, secret: string): string {
  return `sha256=${createHmac('sha256', secret).update(body, 'utf8').digest('hex')}`;
}

describe('verifyMetaSignature', () => {
  const body = JSON.stringify({ hello: 'dunia', emoji: '✂️' });
  const secret = 'test-app-secret';

  it('menerima signature yang benar', () => {
    expect(verifyMetaSignature(body, sign(body, secret), secret)).toBe(true);
  });

  it('menolak secret yang salah', () => {
    expect(verifyMetaSignature(body, sign(body, 'salah'), secret)).toBe(false);
  });

  it('menolak body yang diubah', () => {
    expect(verifyMetaSignature(`${body} `, sign(body, secret), secret)).toBe(false);
  });

  it('menolak header kosong atau format salah', () => {
    expect(verifyMetaSignature(body, null, secret)).toBe(false);
    expect(verifyMetaSignature(body, 'abc123', secret)).toBe(false);
    expect(verifyMetaSignature(body, 'sha256=xyz', secret)).toBe(false);
  });

  it('menolak jika secret kosong', () => {
    expect(verifyMetaSignature(body, sign(body, ''), '')).toBe(false);
  });
});
