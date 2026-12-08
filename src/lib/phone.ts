/**
 * Nomor WhatsApp disimpan sebagai digit E.164 tanpa tanda plus.
 * Contoh: 6281234567890
 */

export function normalizePhone(input: string): string {
  const digits = input.replace(/\D/g, '');

  if (!digits) throw new Error('Nomor telepon kosong');

  let normalized = digits;
  if (normalized.startsWith('0')) normalized = `62${normalized.slice(1)}`;
  else if (normalized.startsWith('8')) normalized = `62${normalized}`;

  if (normalized.length < 9 || normalized.length > 15) {
    throw new Error(`Nomor telepon tidak valid: ${input}`);
  }

  return normalized;
}

export function maskPhone(value: string): string {
  if (value.length <= 6) return '***';
  return `${value.slice(0, 4)}****${value.slice(-3)}`;
}
