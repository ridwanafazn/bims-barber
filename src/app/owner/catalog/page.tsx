import Link from 'next/link';
import { asc } from 'drizzle-orm';
import { ScissorsIcon, UserIcon } from '@/components/icons';
import { CatalogTabs } from '@/components/catalog-tabs';
import { SubmitButton } from '@/components/submit-button';
import { getDb } from '@/db/client';
import { barbers, services } from '@/db/schema';
import { requireStaff } from '@/server/auth/session';
import { updateBarberAction, updateServiceAction } from '../actions';

export const dynamic = 'force-dynamic';

function rupiah(value: number): string {
  return `Rp ${new Intl.NumberFormat('id-ID').format(value)}`;
}

export default async function OwnerCatalogPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string; tab?: string }>;
}) {
  await requireStaff(['owner']);
  const { error, ok, tab } = await searchParams;
  const db = getDb();

  const [serviceRows, barberRows] = await Promise.all([
    db.select().from(services).orderBy(asc(services.name)),
    db.select().from(barbers).orderBy(asc(barbers.name)),
  ]);

  return (
    <>
      <div className="app-page-head">
        <div>
          <p className="app-kicker">Owner</p>
          <h1>Layanan &amp; barber</h1>
          <p>
            Perubahan harga langsung terlihat di booking. Durasi memengaruhi
            slot.
          </p>
        </div>
        <Link className="btn btn-ghost btn-sm" href="/owner">
          Kembali
        </Link>
      </div>

      {error ? (
        <p className="form-error" role="alert">
          {error === 'promo_time'
            ? 'Jam promo harus diisi berdua dan jam selesai setelah jam mulai.'
            : 'Data belum valid. Periksa angka dan nama.'}
        </p>
      ) : null}
      {ok ? (
        <p className="form-success" role="status">
          Katalog disimpan.
        </p>
      ) : null}

      <CatalogTabs
        defaultTab={tab === 'barber' || ok === 'barber' ? 'barber' : 'service'}
        serviceCount={serviceRows.length}
        barberCount={barberRows.length}
        servicePanel={
          <section className="app-panel">
            <div className="app-panel-head">
              <div>
                <span className="app-panel-icon">
                  <ScissorsIcon size={19} />
                </span>
                <div>
                  <h2>Layanan</h2>
                  <p>
                    {serviceRows.length} layanan. Harga 0 tampil “dikonfirmasi”.
                  </p>
                </div>
              </div>
            </div>

            <div className="catalog-list">
              {serviceRows.map((service) => (
                <form
                  action={updateServiceAction}
                  className="catalog-card"
                  key={service.id}
                >
                  <input type="hidden" name="id" value={service.id} />
                  <div className="catalog-card-head">
                    <div>
                      <strong>{service.name}</strong>
                      <span>
                        {rupiah(service.price)} · {service.durationMin} menit
                        {service.promoPrice
                          ? ` · promo ${rupiah(service.promoPrice)}`
                          : ''}
                      </span>
                    </div>
                    <label className="switch">
                      <input
                        type="checkbox"
                        name="active"
                        defaultChecked={service.active}
                      />
                      <span>Aktif</span>
                    </label>
                  </div>

                  <div className="app-form-grid is-compact">
                    <label>
                      Nama
                      <input name="name" defaultValue={service.name} required />
                    </label>
                    <label>
                      Durasi (menit)
                      <input
                        name="durationMin"
                        type="number"
                        min={5}
                        max={240}
                        defaultValue={service.durationMin}
                        required
                      />
                    </label>
                    <label>
                      Harga
                      <input
                        name="price"
                        type="number"
                        min={0}
                        defaultValue={service.price}
                        required
                      />
                    </label>
                    <label>
                      Harga promo
                      <input
                        name="promoPrice"
                        type="number"
                        min={0}
                        defaultValue={service.promoPrice ?? ''}
                        placeholder="Kosongkan jika tidak ada"
                      />
                    </label>
                    <label>
                      Jam promo mulai
                      <input
                        name="promoStartTime"
                        type="time"
                        defaultValue={service.promoStartTime?.slice(0, 5) ?? ''}
                      />
                    </label>
                    <label>
                      Jam promo selesai
                      <input
                        name="promoEndTime"
                        type="time"
                        defaultValue={service.promoEndTime?.slice(0, 5) ?? ''}
                      />
                    </label>
                  </div>

                  <fieldset className="promo-days">
                    <legend>Hari promo</legend>
                    <div className="promo-days-grid">
                      {['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].map(
                        (label, day) => (
                          <label key={label}>
                            <input
                              type="checkbox"
                              name="promoDays"
                              value={day}
                              defaultChecked={service.promoDays?.includes(day)}
                            />
                            {label}
                          </label>
                        ),
                      )}
                    </div>
                    <p className="app-note">
                      Kosongkan semua = promo berlaku setiap hari.
                    </p>
                  </fieldset>

                  <div className="app-form-actions">
                    <SubmitButton
                      pendingLabel="Menyimpan…"
                      className="btn btn-primary btn-sm"
                    >
                      Simpan layanan
                    </SubmitButton>
                  </div>
                </form>
              ))}
            </div>
          </section>
        }
        barberPanel={
          <section className="app-panel">
            <div className="app-panel-head">
              <div>
                <span className="app-panel-icon">
                  <UserIcon size={19} />
                </span>
                <div>
                  <h2>Barber</h2>
                  <p>{barberRows.length} barber. Komisi dipakai untuk rekap.</p>
                </div>
              </div>
            </div>

            <div className="catalog-list">
              {barberRows.map((barber) => (
                <form
                  action={updateBarberAction}
                  className="catalog-card"
                  key={barber.id}
                >
                  <input type="hidden" name="id" value={barber.id} />
                  <div className="catalog-card-head">
                    <div>
                      <strong>{barber.name}</strong>
                      <span>
                        {barber.commissionType && barber.commissionValue
                          ? `Komisi ${barber.commissionType} ${barber.commissionValue}`
                          : 'Komisi belum diatur'}
                      </span>
                    </div>
                    <label className="switch">
                      <input
                        type="checkbox"
                        name="active"
                        defaultChecked={barber.active}
                      />
                      <span>Aktif</span>
                    </label>
                  </div>

                  <div className="app-form-grid is-compact">
                    <label>
                      Nama
                      <input name="name" defaultValue={barber.name} required />
                    </label>
                    <label>
                      Tipe komisi
                      <select
                        name="commissionType"
                        defaultValue={barber.commissionType ?? ''}
                      >
                        <option value="">—</option>
                        <option value="flat">Nominal (Rp)</option>
                        <option value="percent">Persen (%)</option>
                      </select>
                    </label>
                    <label>
                      Nilai komisi
                      <input
                        name="commissionValue"
                        type="number"
                        min={0}
                        defaultValue={barber.commissionValue ?? ''}
                        placeholder="Contoh: 5000 atau 30"
                      />
                    </label>
                  </div>

                  <div className="app-form-actions">
                    <SubmitButton
                      pendingLabel="Menyimpan…"
                      className="btn btn-primary btn-sm"
                    >
                      Simpan barber
                    </SubmitButton>
                  </div>
                </form>
              ))}
            </div>
          </section>
        }
      />
    </>
  );
}
