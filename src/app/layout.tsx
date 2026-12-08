import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/archivo';
import './globals.css';
import './fase3.css';
import './fase4.css';
import './panel.css';
import './depth.css';

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000',
  ),
  title: {
    default: 'BIMS — Konsultan Rambut di Kasomalang',
    template: '%s · BIMS',
  },
  description:
    'Barbershop di Kasomalang, Subang Selatan. Konsultasi dulu, baru potong. Booking online, tanpa antre.',
  applicationName: 'BIMS Front Desk',
  authors: [{ name: 'BIMS' }],
  openGraph: {
    title: 'BIMS — Konsultan Rambut di Kasomalang',
    description:
      'Konsultasi dulu, baru potong. Booking online, tanpa antre.',
    locale: 'id_ID',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#0b2b22',
  colorScheme: 'light',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
