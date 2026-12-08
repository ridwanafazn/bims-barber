'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { clearSession } from '@/server/auth/session';
import { loginWithPassword } from '@/server/auth/login';
import {
  clearLoginFailures,
  loginKeyFromHeaders,
  loginRateLimit,
  recordLoginFailure,
} from '@/server/auth/rate-limit';

export async function loginAction(formData: FormData): Promise<void> {
  const identifier = String(formData.get('identifier') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const code = String(formData.get('code') ?? '').trim();

  if (!identifier || !password) {
    redirect('/login?error=empty');
  }

  const headerStore = await headers();
  const key = loginKeyFromHeaders(
    headerStore.get('x-forwarded-for'),
    headerStore.get('x-real-ip'),
  );
  const limit = loginRateLimit(key);

  if (!limit.ok) {
    redirect(`/login?error=rate&retry=${limit.retryAfterSeconds}`);
  }

  const result = await loginWithPassword({ identifier, password, code });

  if (!result.ok) {
    recordLoginFailure(key);
    redirect('/login?error=1');
  }

  clearLoginFailures(key);
  redirect(result.redirectTo);
}

export async function logoutAction(): Promise<void> {
  await clearSession();
  redirect('/login');
}
