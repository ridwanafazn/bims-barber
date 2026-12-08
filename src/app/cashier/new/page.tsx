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
          <p className="app-kicker">Kasir</p>
          <h1>Tambah walk-in</h1>
          <p>Jam yang sudah terisi tidak bisa dipilih.</p>
        </div>
        <Link className="btn btn-ghost" href="/cashier">
          ← Kembali ke antrean
        </Link>
      </div>
      <WalkInForm />
    </>
  );
}
