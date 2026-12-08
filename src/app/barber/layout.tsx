import type { ReactNode } from 'react';
import { StaffShell } from '@/components/staff-shell';
import { requireStaff } from '@/server/auth/session';

export const dynamic = 'force-dynamic';

export default async function BarberLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireStaff(['barber']);
  const name = session.user.name ?? session.user.username ?? 'Barber';

  return (
    <StaffShell
      role={session.role}
      name={name}
      username={session.user.username ?? 'barber'}
    >
      {children}
    </StaffShell>
  );
}
