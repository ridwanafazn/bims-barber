'use client';

import { useId, useState, type ReactNode } from 'react';

type Tab = 'service' | 'barber';

// Dua panel katalog ditampilkan satu per satu lewat tab. Kedua panel tetap
// terpasang (hanya disembunyikan) agar isian yang belum disimpan tidak hilang
// saat berpindah tab.
export function CatalogTabs({
  defaultTab = 'service',
  serviceCount,
  barberCount,
  servicePanel,
  barberPanel,
}: {
  defaultTab?: Tab;
  serviceCount: number;
  barberCount: number;
  servicePanel: ReactNode;
  barberPanel: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>(defaultTab);
  const id = useId();

  const items: { key: Tab; label: string; count: number }[] = [
    { key: 'service', label: 'Layanan', count: serviceCount },
    { key: 'barber', label: 'Barber', count: barberCount },
  ];

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const next: Tab = tab === 'service' ? 'barber' : 'service';
      setTab(next);
      document.getElementById(`${id}-tab-${next}`)?.focus();
    }
  }

  return (
    <div className="catalog-tabs">
      <div
        className="catalog-tablist"
        role="tablist"
        aria-label="Katalog"
        onKeyDown={onKeyDown}
      >
        {items.map((item) => (
          <button
            key={item.key}
            id={`${id}-tab-${item.key}`}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            aria-controls={`${id}-panel-${item.key}`}
            tabIndex={tab === item.key ? 0 : -1}
            onClick={() => setTab(item.key)}
          >
            {item.label}
            <span>{item.count}</span>
          </button>
        ))}
      </div>

      <div
        id={`${id}-panel-service`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-service`}
        hidden={tab !== 'service'}
      >
        {servicePanel}
      </div>
      <div
        id={`${id}-panel-barber`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-barber`}
        hidden={tab !== 'barber'}
      >
        {barberPanel}
      </div>
    </div>
  );
}
