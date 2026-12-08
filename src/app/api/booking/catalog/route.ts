import { getCatalog } from '@/server/catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(): Promise<Response> {
  try {
    const catalog = await getCatalog();

    return Response.json({
      services: catalog.services
        .filter((service) => service.active)
        .map((service) => ({
          externalId: service.externalId,
          name: service.name,
          durationMin: service.durationMin,
          price: service.price,
          promoPrice: service.promoPrice,
          promoDays: service.promoDays,
          promoStartTime: service.promoStartTime,
          promoEndTime: service.promoEndTime,
        })),
      barbers: catalog.barbers
        .filter((barber) => barber.active)
        .map((barber) => ({
          externalId: barber.externalId,
          name: barber.name,
        })),
    });
  } catch {
    return Response.json(
      { error: 'Katalog belum siap. Coba lagi sebentar.' },
      { status: 500 },
    );
  }
}
