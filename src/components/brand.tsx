import Image from 'next/image';
import Link from 'next/link';

type Tone = 'dark' | 'light';

// Ikon logo BIMS: putih untuk latar gelap (tone "light"), hijau untuk latar terang.
function Mark({ tone }: { tone: Tone }) {
  return (
    <Image
      className="brand-mark"
      src={tone === 'light' ? '/brand/mark-white.png' : '/brand/mark-green.png'}
      alt=""
      width={40}
      height={40}
      sizes="40px"
      aria-hidden="true"
    />
  );
}

export function Brand({
  tone = 'dark',
  href = '/',
  compact = false,
}: {
  tone?: Tone;
  href?: string;
  compact?: boolean;
}) {
  return (
    <Link href={href} className={`brand brand-${tone}`} aria-label="BIMS Barber and Shop — beranda">
      <Mark tone={tone} />
      <span className="brand-text">
        <strong>BIMS</strong>
        {!compact ? <small>Barber and Shop</small> : null}
      </span>
    </Link>
  );
}

export function BrandStatic({ tone = 'dark' }: { tone?: Tone }) {
  return (
    <span className={`brand brand-${tone}`}>
      <Mark tone={tone} />
      <span className="brand-text">
        <strong>BIMS</strong>
        <small>Barber and Shop</small>
      </span>
    </span>
  );
}
