import { maskPhone } from './phone';

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_RANK: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const SENSITIVE_KEYS = new Set([
  'authorization',
  'token',
  'access_token',
  'secret',
  'password',
  'passwordhash',
  'appsecret',
  'body',
  'text',
  'message',
]);

const PHONE_KEYS = new Set(['phone', 'wa_number', 'wanumber', 'from', 'to']);

function currentLevel(): LogLevel {
  const configured = (process.env.LOG_LEVEL ?? 'info').toLowerCase();
  if (configured === 'debug' || configured === 'warn' || configured === 'error') {
    return configured;
  }
  return 'info';
}

function redactValue(key: string, value: unknown): unknown {
  const normalizedKey = key.toLowerCase();

  if (PHONE_KEYS.has(normalizedKey) && typeof value === 'string') {
    return maskPhone(value);
  }
  if (SENSITIVE_KEYS.has(normalizedKey)) {
    return '[redacted]';
  }
  if (Array.isArray(value)) {
    return value.map((item) => redact(item));
  }
  if (value && typeof value === 'object') {
    return redact(value as Record<string, unknown>);
  }
  return value;
}

function redact(context: Record<string, unknown>): Record<string, unknown> {
  const output: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(context)) {
    output[key] = redactValue(key, value);
  }
  return output;
}

function write(level: LogLevel, message: string, context?: Record<string, unknown>) {
  if (LEVEL_RANK[level] < LEVEL_RANK[currentLevel()]) return;

  const entry = {
    level,
    message,
    time: new Date().toISOString(),
    ...(context ? redact(context) : {}),
  };

  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export const logger = {
  debug: (message: string, context?: Record<string, unknown>) =>
    write('debug', message, context),
  info: (message: string, context?: Record<string, unknown>) =>
    write('info', message, context),
  warn: (message: string, context?: Record<string, unknown>) =>
    write('warn', message, context),
  error: (message: string, context?: Record<string, unknown>) =>
    write('error', message, context),
};
