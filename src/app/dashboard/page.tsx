import { redirect } from 'next/navigation';
import { getAppSession, sessionHome } from '@/server/auth/session';

export const dynamic = 'force-dynamic';

export const metadata = { robots: { index: false, follow: false } };

// Pintu pintas: sudah masuk -> ke beranda perannya, belum -> halaman masuk.
export default async function DashboardPage() {
  const session = await getAppSession();
  redirect(session ? sessionHome(session) : '/login');
}
