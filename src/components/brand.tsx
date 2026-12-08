import Link from 'next/link';

export function Brand({
  tone = 'dark',
  href = '/',
  compact = false,
}: {
  tone?: 'dark' | 'light';
  href?: string;
  compact?: boolean;
}) {
  return (
    <Link href={href} className={`brand brand-${tone}`} aria-label="BIMS — beranda">
      <span className="brand-mark" aria-hidden="true">
        B
      </span>
      <span className="brand-text">
        <strong>BIMS</strong>
        {!compact ? <small>Konsultan Rambut</small> : null}
      </span>
    </Link>
  );
}

export function BrandStatic({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  return (
    <span className={`brand brand-${tone}`}>
      <span className="brand-mark" aria-hidden="true">
        B
      </span>
      <span className="brand-text">
        <strong>BIMS</strong>
        <small>Konsultan Rambut</small>
      </span>
    </span>
  );
}
