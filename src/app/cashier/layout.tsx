import type { ReactNode } from 'react';
import { StaffShell } from '@/components/staff-shell';
import { requireStaff } from '@/server/auth/session';

export const dynamic = 'force-dynamic';

export default async function CashierLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireStaff(['cashier', 'owner']);
  const name =
    session.user.name ?? session.user.username ?? 'Kasir BIMS';

  return (
    <StaffShell
      role={session.role}
      name={name}
      username={session.user.username ?? 'kasir'}
    >
      {children}
    </StaffShell>
  );
}
