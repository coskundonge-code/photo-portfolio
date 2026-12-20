'use client';
import Link from 'next/link';
import { useMemo, useState, useEffect, useRef, type MouseEvent } from 'react';
import { useRouter } from 'next/navigation';
import { geoBounds, geoContains, geoDistance, geoOrthographic, geoPath } from 'd3-geo';
import { Camera, CameraOff, Maximize, Minimize, Minus, Plus, RotateCcw, ArrowUpRight } from 'lucide-react';
import {
  byCode,
  ccList,
  href,
  Lang,
  Log,
  order,
  picture,
  Place,
  placeName,
  root,
  type Frame,
} from '@/lib/atlas/model';
import { ATLAS_ENABLED } from '@/lib/features';
import { cityLabelSpace, cityZoom, countryLabels, countryZoom } from '@/lib/atlas/mapLabels';
import { geography } from '@/lib/atlas/geography';
import { useGlobe, geographic, XY } from './useGlobe';
import { clamp } from './terrain';

type Covers = Record<string, Pick<Frame, 'url' | 'sample' | 'verified'> | undefined>;
type Marker = {
  x: number;
  y: number;
  cc: string;
  point?: Place;
  seen: boolean;
  star: boolean;
  label: boolean;
};
export const destination = (cc: string, visited: boolean, stop?: string) =>
  ATLAS_ENABLED && visited
    ? href(cc) + (stop ? '?durak=' + encodeURIComponent(stop) + '#rota' : '')
    : root + '#ulke-' + cc.toLowerCase();

function HoverPhoto({ cc, cover, l }: { cc: string; cover: Covers[string]; l: Lang }) {
  const [fallback, useFallback] = useState(false);
  const own = !fallback && cover && !cover.sample;
  const tr = l === 'tr';
  return (
    <>
      <img
        src={own ? picture(cover.url, 500) : '/earth/countries/' + cc + '.webp'}
        alt=""
        draggable={false}
        onError={() => useFallback(true)}
      />
      {!own ? (
        <small>{tr ? 'Temsili' : 'Sample'} · Wikimedia Commons</small>
      ) : !cover.verified ? (
        <small>{tr ? 'Konum adayı' : 'Provisional'}</small>
      ) : null}
      <strong>
        {byCode[cc][l]} <ArrowUpRight size={17} />
      </strong>
    </>
  );
}

async function indexWorld() {
  const world = await geography();
  return world.features.filter((f) => byCode[f.properties.cc]).map((f) => ({ f, b: geoBounds(f) }));
}
export default function Globe({
  log,
  covers,
  l,
  full,
  toggle,
  lit,
  onReady,
}: {
  log: Log;
  covers: Covers;
  l: Lang;
  full: boolean;
  toggle: () => void;
  /** Açılış animasyonunda yalnız bu ülkeler boyanır; animasyon bitince verilmez (hepsi boyanır). */
  lit?: ReadonlySet<string>;
  /** Küre dokusu ve ülke sınırları hazır olunca bir kez çağrılır. */
  onReady?: () => void;
}) {
  const { zone, surface, view, size, busy, ready, command } = useGlobe();
  const { w, h, r } = size,
    { lon, lat, zoom } = view,
    radius = r * zoom;
  const [photos, show] = useState(true);
  const [countries, index] = useState<Awaited<ReturnType<typeof indexWorld>>>([]);
  const [hover, set] = useState<{ cc: string; x: number; y: number }>();
  const overlay = useRef<HTMLCanvasElement>(null);
  const router = useRouter(),
    tr = l === 'tr';
  const visited = useMemo(() => new Set(ccList(log)), [log]);
  useEffect(() => {
    let live = true;
    indexWorld()
      .then((w) => {
        if (live) index(w);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    set(undefined);
  }, [view, size]);
  useEffect(() => {
    if (ready && countries.length) onReady?.();
  }, [ready, countries.length, onReady]);
  const projection = useMemo(
    () =>
      geoOrthographic()
        .scale(radius)
        .rotate([-lon, -lat])
        .translate([w / 2, h / 2])
        .clipExtent([
          [0, 0],
          [w, h],
        ]),
    [w, h, radius, lon, lat],
  );
  const hit = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('a')) return;
    const rect = e.currentTarget.getBoundingClientRect(),
      x = e.clientX - rect.left,
      y = e.clientY - rect.top;
    const point = geographic([x, y], size, view);
    if (!point) return;
    const [a, t] = point;
    const cc = countries.find(
      ({ f, b: [[left, bottom], [right, top]] }) =>
        t >= bottom &&
        t <= top &&
        (left <= right ? a >= left && a <= right : a >= left || a <= right) &&
        geoContains(f, point),
    )?.f.properties.cc;
    return cc ? { cc, x, y } : undefined;
  };
  // Keep the travel overlay attached to the globe during gestures. Defer
  // the remaining borders until idle so dragging stays responsive.
  useEffect(() => {
    const el = overlay.current;
    if (!el || !w || !h) return;
    const ratio = Math.min(2, devicePixelRatio);
    if (el.width !== Math.round(w * ratio) || el.height !== Math.round(h * ratio)) {
      el.width = Math.round(w * ratio);
      el.height = Math.round(h * ratio);
    }
    const ctx = el.getContext('2d')!;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const draw = geoPath(projection, ctx);
    if (!busy || !ready) {
      ctx.lineWidth = zoom > 2 ? 0.85 : 0.52;
      ctx.strokeStyle = zoom > 2 ? '#e2e2e26e' : '#d9d9d938';
      ctx.beginPath();
      for (const { f } of countries) draw(f);
      if (!ready) {
        ctx.fillStyle = '#454545';
        ctx.fill();
      }
      ctx.stroke();
    }
    ctx.beginPath();
    const paint = lit || visited;
    for (const { f } of countries) {
      if (paint.has(f.properties.cc)) draw(f);
    }
    ctx.fillStyle = '#e6b45a88';
    ctx.fill();
    ctx.lineWidth = zoom > 2 ? 1.15 : 0.85;
    ctx.strokeStyle = '#ffe2a6c9';
    ctx.stroke();
  }, [projection, ready, busy, countries, visited, lit, w, h, zoom]);
  const active = hover && countries.find((c) => c.f.properties.cc === hover.cc);
  // Fotoğraf yuvarlak çerçevede: genişlik ve yükseklik eşit.
  const cardWidth = Math.round(Math.min(210, Math.max(150, w * 0.24), w - 20, h * 0.8));
  const cardHeight = cardWidth;
  const card = hover && {
    width: cardWidth,
    height: cardHeight,
    left: clamp(hover.x + (hover.x + cardWidth + 32 < w ? 19 : -cardWidth - 19), 10, w - cardWidth - 10),
    top: clamp(hover.y - cardHeight * 0.66, 10, h - cardHeight - 10),
  };
  const level = zoom < countryZoom ? 'world' : zoom < cityZoom ? 'countries' : 'cities';
  const featured = useMemo(
    () => [...order, ...Array.from(visited).filter((c) => !order.includes(c) && covers[c])],
    [visited, covers],
  );
  const markers = useMemo(() => {
    const shown: Marker[] = [];
    const small = w < 520;
    const project = (coord: XY) =>
      geoDistance([lon, lat], coord) > Math.PI / 2 - 0.014 ? null : projection(coord);
    if (level === 'countries') {
      return countryLabels(l, project, (cc) => visited.has(cc), w, h, small ? 12 : 14, zoom)
        .map((m): Marker => ({ ...m, star: false }))
        .reverse();
    }
    if (level === 'world') {
      for (const cc of Array.from(new Set([...featured, ...Array.from(visited)]))) {
        if (!visited.has(cc)) continue;
        const [lat, lng] = byCode[cc].ll;
        const xy = project([lng, lat]);
        if (!xy) continue;
        const [x, y] = xy;
        const star = photos && featured.includes(cc);
        const gap = star ? (small ? 59 : 94) : small ? 8 : 11;
        if (shown.some((p) => Math.hypot(x - p.x, y - p.y) < gap)) continue;
        shown.push({ x, y, star, cc, seen: true, label: false });
      }
    } else {
      const fits = cityLabelSpace(w, 13);
      for (const point of log.places) {
        const { cc, lng, lat } = point;
        if (!visited.has(cc)) continue;
        const xy = project([lng, lat]);
        if (!xy) continue;
        const [x, y] = xy;
        if (x < 4 || x > w - 4 || y < 4 || y > h - 4) continue;
        if (shown.some((p) => Math.hypot(x - p.x, y - p.y) < 14)) continue;
        const label = fits(x, y, placeName(point, l));
        shown.push({ x, y, cc, star: false, point, seen: true, label });
      }
    }
    return shown.reverse();
  }, [projection, l, log, visited, featured, level, zoom, lon, lat, w, h, photos]);
  const ring = {
    width: Math.min(radius * 2, Math.hypot(w, h) + 4),
    height: Math.min(radius * 2, Math.hypot(w, h) + 4),
  };
  const visibility = photos
    ? tr
      ? 'Kapakları gizle'
      : 'Hide covers'
    : tr
      ? 'Kapakları göster'
      : 'Show covers';
  return (
    <>
      <div
        className={'eg-zone' + (zoom > 1.06 ? ' eg-close' : '') + (lit ? ' eg-lighting' : '')}
        ref={zone}
        data-zoom={zoom.toFixed(3)}
        data-lon={lon.toFixed(3)}
        data-level={level}
        tabIndex={0}
        role="region"
        aria-label={
          tr
            ? 'Dünya haritası. Altın renk, gezdiğim ülkeleri gösterir. Oklarla döndürün, artı ve eksi ile yakınlaştırıp uzaklaştırın.'
            : 'World map. Visited countries are gold. Use arrow keys to rotate, plus and minus to zoom.'
        }
        onKeyDown={(e) => {
          if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', '+', '=', '-'].includes(e.key)) {
            e.preventDefault();
            command.current(e.key);
          }
        }}
        onPointerMove={(e) => {
          if (e.pointerType === 'touch' || e.buttons || busy) return;
          const pin = (e.target as Element).closest<HTMLAnchorElement>('a[data-cc]');
          if (pin?.dataset.cc) {
            const rect = e.currentTarget.getBoundingClientRect();
            set(
              level === 'cities'
                ? undefined
                : {
                    cc: pin.dataset.cc,
                    x: e.clientX - rect.left,
                    y: e.clientY - rect.top,
                  },
            );
          } else set(hit(e));
        }}
        onPointerLeave={() => set(undefined)}
        onPointerDown={() => set(undefined)}
        onClick={(e) => {
          const found = hit(e);
          if (found) router.push(destination(found.cc, visited.has(found.cc)));
        }}
        style={{ cursor: busy ? 'grabbing' : hover ? 'pointer' : 'grab' }}
      >
        <div className="eg-rim" style={ring} />
        <div ref={surface} className="eg-surface" aria-hidden="true" />
        <canvas className="eg-borders" ref={overlay} aria-hidden="true" />
        {active && (
          <svg width={w} height={h} aria-hidden="true">
            <path
              d={geoPath(projection)(active.f) || ''}
              fill="#f7be6136"
              stroke="#f5c888"
              strokeWidth="1.25"
            />
          </svg>
        )}
        {hover && (
          <div className="eg-tooltip" data-country={hover.cc} style={card} aria-hidden="true">
            <HoverPhoto key={hover.cc} cc={hover.cc} cover={covers[hover.cc]} l={l} />
          </div>
        )}
        {markers.map(({ x, y, cc, seen, star, point, label }) => {
          const photo = covers[cc];
          const name = point ? placeName(point, l) : byCode[cc][l];
          // Fotoğraf balonu yukarıda sığmıyorsa noktanın altına açılır; telefonda balon ~100 px yüksekliğindedir.
          const below =
            cc === 'KH'
              ? y < h * 0.73
              : y < Math.min(h * (w <= 600 ? 0.42 : 0.35), Math.max(w <= 600 ? 108 : 92, Math.min(171, h * 0.203)));
          const offset = clamp(x, Math.min(72, w * 0.16), w - Math.min(72, w * 0.16)) - x;
          return (
            <Link
              key={point?.id || cc}
              href={destination(cc, seen, point?.id)}
              prefetch={false}
              aria-label={name}
              data-cc={cc}
              className={
                'eg-pin' +
                (star ? ' eg-feature' : '') +
                (label ? ' eg-named' : '') +
                (seen ? '' : ' eg-other')
              }
              style={{ left: x, top: y }}
              draggable={false}
              onFocus={(e) => {
                if (level !== 'cities' && e.currentTarget.matches(':focus-visible')) set({ cc, x, y });
              }}
              onBlur={() => set(undefined)}
            >
              {seen && <i />}
              {star ? (
                <span
                  className={'eg-flag ' + (below ? 'eg-south' : 'eg-north')}
                  style={{ marginLeft: offset }}
                >
                  {photo && (
                    <span className="eg-photo">
                      <img
                        draggable={false}
                        src={picture(photo.url, 360)}
                        alt=""
                        onError={(e) => {
                          e.currentTarget.parentElement!.hidden = true;
                        }}
                      />
                      {photo.sample && <small>{tr ? 'Temsili' : 'Sample'}</small>}
                    </span>
                  )}
                  <b>
                    {name}
                    <ArrowUpRight size={13} />
                  </b>
                </span>
              ) : (
                <span className="eg-name">{name}</span>
              )}
            </Link>
          );
        })}
      </div>
      <div className="eg-tools">
        <button
          type="button"
          disabled={level !== 'world'}
          aria-label={visibility}
          aria-pressed={photos}
          title={
            level === 'world' ? visibility : tr ? 'Kapaklar dünya görünümünde' : 'Covers appear in world view'
          }
          onClick={() => show((v) => !v)}
        >
          {photos ? <Camera size={18} /> : <CameraOff size={18} />}
        </button>
        {(
          [
            [Plus, tr ? 'Yaklaş' : 'Zoom in', '+'],
            [Minus, tr ? 'Uzaklaş' : 'Zoom out', '-'],
            [RotateCcw, tr ? 'Başlangıca dön' : 'Reset view', 'Home'],
            [
              full ? Minimize : Maximize,
              full ? (tr ? 'Tam ekrandan çık' : 'Exit fullscreen') : tr ? 'Tam ekran' : 'Fullscreen',
              'full',
            ],
          ] as const
        ).map(([Icon, title, key]) => (
          <button
            type="button"
            key={key}
            aria-label={title}
            title={title}
            onClick={() => (key === 'full' ? toggle() : command.current(key))}
          >
            <Icon size={18} strokeWidth={1.65} />
          </button>
        ))}
      </div>
    </>
  );
}
