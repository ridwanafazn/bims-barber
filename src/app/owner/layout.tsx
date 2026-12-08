import type { ReactNode } from 'react';
import { StaffShell } from '@/components/staff-shell';
import { requireStaff } from '@/server/auth/session';

export const dynamic = 'force-dynamic';

export default async function OwnerLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireStaff(['owner']);
  const name =
    session.user.name ?? session.user.username ?? 'Owner BIMS';

  return (
    <StaffShell
      role={session.role}
      name={name}
      username={session.user.username ?? 'owner'}
    >
      {children}
    </StaffShell>
  );
}
