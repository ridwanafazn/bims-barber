import type { ReactNode } from 'react';
import { CustomerShell } from '@/components/customer-shell';
import { requireCustomer } from '@/server/auth/session';

export const dynamic = 'force-dynamic';

export default async function AccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireCustomer();
  const customer = session.customer;

  return (
    <CustomerShell
      name={customer.displayName ?? customer.waProfileName ?? 'Pelanggan BIMS'}
      phone={customer.waNumber}
      section="riwayat"
    >
      {children}
    </CustomerShell>
  );
}
