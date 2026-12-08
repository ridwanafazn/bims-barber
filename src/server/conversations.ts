import { and, desc, eq, ne } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { conversations, customers } from '@/db/schema';

export async function upsertCustomer(
  waNumber: string,
  profileName: string | null,
  inboundAt: Date,
) {
  const db = getDb();

  const [customer] = await db
    .insert(customers)
    .values({
      waNumber,
      waProfileName: profileName,
      lastInboundAt: inboundAt,
    })
    .onConflictDoUpdate({
      target: customers.waNumber,
      set: {
        lastInboundAt: inboundAt,
        updatedAt: new Date(),
        ...(profileName ? { waProfileName: profileName } : {}),
      },
    })
    .returning();

  return customer;
}

export async function getOrCreateOpenConversation(
  customerId: string,
  waThreadId: string,
) {
  const db = getDb();

  const [existing] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.customerId, customerId),
        ne(conversations.status, 'closed'),
      ),
    )
    .orderBy(desc(conversations.createdAt))
    .limit(1);

  if (existing) return { conversation: existing, created: false };

  try {
    const [created] = await db
      .insert(conversations)
      .values({ customerId, waThreadId })
      .returning();

    return { conversation: created, created: true };
  } catch {
    // Race dengan request lain: ambil yang sudah ada.
    const [fallback] = await db
      .select()
      .from(conversations)
      .where(eq(conversations.customerId, customerId))
      .orderBy(desc(conversations.createdAt))
      .limit(1);

    if (!fallback) throw new Error('Gagal membuat percakapan');
    return { conversation: fallback, created: false };
  }
}
