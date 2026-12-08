import Link from 'next/link';
import { WalkInForm } from '@/components/walk-in-form';
import { requireStaff } from '@/server/auth/session';

export const dynamic = 'force-dynamic';

export default async function CashierNewPage() {
  await requireStaff(['cashier', 'owner']);

  return (
    <>
      <div className="app-page-head">
        <div>
          <h1>Walk-in.</h1>
          <p>Pelanggan datang langsung. Jam yang sudah terisi tidak bisa dipilih.</p>
        </div>
        <Link className="btn btn-ghost btn-sm" href="/cashier">
          Kembali
        </Link>
      </div>
      <WalkInForm />
    </>
  );
}
