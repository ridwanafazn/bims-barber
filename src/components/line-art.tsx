import type { SVGProps } from 'react';

// Ilustrasi garis (line art) dekoratif untuk latar bagian halaman.
// Hanya garis, tanpa isi; warna mengikuti `color` elemen induk dan dibuat
// samar lewat CSS. Semua disembunyikan dari pembaca layar.

function Art({
  viewBox,
  children,
  ...props
}: SVGProps<SVGSVGElement> & { viewBox: string }) {
  return (
    <svg
      viewBox={viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

/** Kursi barber, tampak samping. */
export function LineChair(props: SVGProps<SVGSVGElement>) {
  return (
    <Art viewBox="0 0 300 300" {...props}>
      <ellipse cx="130" cy="278" rx="80" ry="13" />
      <ellipse cx="130" cy="271" rx="56" ry="8" />
      <path d="M122 263V214M138 263V214" />
      <path d="M110 214h40" />
      <rect x="60" y="172" width="152" height="40" rx="18" />
      <path d="M74 176C64 130 66 84 86 58c16-20 46-14 54 8 8 28 8 72 6 108" />
      <rect x="80" y="20" width="56" height="34" rx="14" />
      <path d="M146 150h72c12 0 17 8 17 16s-6 14-18 14h-71" />
      <path d="M204 212l34 30" />
      <rect x="226" y="240" width="62" height="11" rx="5.5" />
    </Art>
  );
}

/** Cermin oval bergagang. */
export function LineMirror(props: SVGProps<SVGSVGElement>) {
  return (
    <Art viewBox="0 0 160 290" {...props}>
      <ellipse cx="80" cy="100" rx="64" ry="88" />
      <ellipse cx="80" cy="100" rx="53" ry="77" />
      <path d="M46 72c6-15 19-26 34-30" />
      <path d="M40 94c1-5 3-9 5-13" />
      <rect x="71" y="188" width="18" height="84" rx="9" />
    </Art>
  );
}

/** Gunting terbuka. */
export function LineScissors(props: SVGProps<SVGSVGElement>) {
  return (
    <Art viewBox="0 0 260 240" {...props}>
      <path d="M110 130L196 38l10 6-82 100z" />
      <path d="M112 122l112 12-2 12-110-8z" />
      <path d="M110 130l-26 30M110 130l-28-8" />
      <ellipse
        cx="66"
        cy="182"
        rx="26"
        ry="20"
        transform="rotate(-45 66 182)"
      />
      <ellipse
        cx="56"
        cy="116"
        rx="26"
        ry="20"
        transform="rotate(-10 56 116)"
      />
      <circle cx="110" cy="130" r="5" />
    </Art>
  );
}

/** Sisir bergigi rapat. */
export function LineComb(props: SVGProps<SVGSVGElement>) {
  const teeth = Array.from({ length: 22 }, (_, i) => 16 + i * 11.5);
  return (
    <Art viewBox="0 0 280 64" {...props}>
      <rect x="2" y="2" width="276" height="26" rx="11" />
      {teeth.map((x) => (
        <path key={x} d={`M${x} 28v28`} />
      ))}
    </Art>
  );
}
