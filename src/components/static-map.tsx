import { ArrowUpRight } from './icons';

// Peta statis dari tile Esri "World Street Map" (jalan & nama tempat, tanpa JavaScript).
// Titik dihitung di server; gambar dimuat malas saat bagian ini terlihat.
const ZOOM = 17;
const TILE = 256;
const COLS = 5;
const ROWS = 3;

function project(lat: number, lng: number, zoom: number) {
  const n = 2 ** zoom;
  const rad = (lat * Math.PI) / 180;
  return {
    x: ((lng + 180) / 360) * n,
    y: ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n,
  };
}

export function StaticMap({
  lat,
  lng,
  href,
  name,
  place,
}: {
  lat: number;
  lng: number;
  href: string;
  name: string;
  place: string;
}) {
  const { x, y } = project(lat, lng, ZOOM);
  const x0 = Math.floor(x) - Math.floor(COLS / 2);
  const y0 = Math.floor(y) - Math.floor(ROWS / 2);
  const offsetX = (x - x0) * TILE;
  const offsetY = (y - y0) * TILE;

  const tiles = [];
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      tiles.push(
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={`${row}-${col}`}
          src={`https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${ZOOM}/${y0 + row}/${x0 + col}`}
          alt=""
          width={TILE}
          height={TILE}
          loading="lazy"
          decoding="async"
          draggable={false}
          style={{ left: col * TILE, top: row * TILE }}
        />,
      );
    }
  }

  return (
    <a
      className="static-map"
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={`Buka ${name} di Google Maps`}
    >
      <div
        className="static-map-tiles"
        style={{
          width: COLS * TILE,
          height: ROWS * TILE,
          marginLeft: -offsetX,
          marginTop: -offsetY,
        }}
        aria-hidden="true"
      >
        {tiles}
      </div>

      <span className="static-map-pin" aria-hidden="true">
        <span className="static-map-pulse" />
        <span className="static-map-dot" />
      </span>

      <span className="static-map-card">
        <strong>{name}</strong>
        <span>{place}</span>
        <em>
          Buka di Google Maps
          <ArrowUpRight size={14} />
        </em>
      </span>

      <span className="static-map-credit">Esri, HERE, Garmin, © OpenStreetMap</span>
    </a>
  );
}
