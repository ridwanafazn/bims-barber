/**
 * Konfigurasi runtime. Hanya untuk server — jangan diimpor komponen klien.
 */

export const APP_TIME_ZONE = 'Asia/Jakarta';
export const APP_LOCALE = 'id-ID';

function intEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Environment variable ${name} wajib diisi.`);
  }
  return value;
}

export const bookingConfig = {
  timeZone: APP_TIME_ZONE,
  slotStepMin: intEnv('BOOKING_SLOT_STEP_MIN', 60),
  bufferMin: intEnv('BOOKING_BUFFER_MIN', 0),
  minAdvanceMin: intEnv('BOOKING_MIN_ADVANCE_MIN', 60),
  horizonDays: intEnv('BOOKING_HORIZON_DAYS', 30),
};

export const waConfig = {
  get token() {
    return requireEnv('WA_ACCESS_TOKEN');
  },
  get phoneNumberId() {
    return requireEnv('WA_PHONE_NUMBER_ID');
  },
  get verifyToken() {
    return requireEnv('WA_VERIFY_TOKEN');
  },
  get appSecret() {
    return requireEnv('WA_APP_SECRET');
  },
  get apiVersion() {
    return process.env.WA_API_VERSION ?? 'v23.0';
  },
};


