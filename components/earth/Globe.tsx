'use client';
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
import { geography } from '@/lib/atlas/geography';
import { useGlobe, geographic, XY } from './useGlobe';
import { clamp } from './terrain';

type Covers = Record<string, Pick<Frame, 'url' | 'sample' | 'verified'> | undefined>;
const mainPoint: Record<string, string> = { KH: 'p118', TR: 'p7', JP: 'p86', BR: 'p63' };
export const destination = (cc: string, visited: boolean, stop?: string) =>
  ATLAS_ENABLED && visited
    ? href(cc) + (stop ? '?durak=' + encodeURIComponent(stop) + '#rota' : '')
    : root + '#ulke-' + cc.toLowerCase();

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
}: {
  log: Log;
  covers: Covers;
  l: Lang;
  full: boolean;
  toggle: () => void;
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
  // Vector borders stay crisp as the satellite raster is enlarged. Draw them
  // separately from the textures and keep them out of the gesture hot path.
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
    if (busy && ready) return;
    const draw = geoPath(projection, ctx);
    ctx.lineWidth = zoom > 2 ? 0.85 : 0.52;
    ctx.strokeStyle = zoom > 2 ? '#cbdfe26e' : '#c2d9e438';
    ctx.beginPath();
    for (const { f } of countries) draw(f);
    if (!ready) {
      ctx.fillStyle = '#355867';
      ctx.fill();
    }
    ctx.stroke();
  }, [projection, ready, busy, countries, w, h, zoom]);
  const active = hover && countries.find((c) => c.f.properties.cc === hover.cc);
  const pins = useMemo(() => {
    const byCountry = new Map<string, Place[]>();
    for (const p of log.places) {
      if (!visited.has(p.cc)) continue;
      const list = byCountry.get(p.cc) ?? [];
      list.push(p);
      byCountry.set(p.cc, list);
    }
    const featured = [...order, ...Object.keys(covers).filter((c) => !order.includes(c) && covers[c])];
    const all: Array<{ point: Place; lead: boolean }> = [];
    for (const cc of Array.from(visited)) {
      const ps = byCountry.get(cc) ?? [];
      const first = ps.find((p) => p.id === mainPoint[cc]) || ps[0];
      const [lat, lng] = byCode[cc].ll;
      all.push({ point: first || { id: '', cc, n: '', k: '', lat, lng }, lead: true });
      for (const p of ps) if (p !== first) all.push({ point: p, lead: false });
    }
    return all
      .map((item) => ({ ...item, star: item.lead && featured.includes(item.point.cc) }))
      .sort((a, b) => Number(b.star) - Number(a.star) || Number(b.lead) - Number(a.lead));
  }, [log, visited, covers]);
  const markers = useMemo(() => {
    const shown: { x: number; y: number; star: boolean; point: Place; label: boolean }[] = [];
    const small = w < 520;
    for (const { point, star, lead } of pins) {
      if (!lead && zoom < 1.7) continue;
      const coord: XY = [point.lng, point.lat];
      if (geoDistance([lon, lat], coord) > Math.PI / 2 - 0.014) continue;
      const [x, y] = projection(coord)!;
      if (x < 3 || x > w - 3 || y < 4 || y > h - 3) continue;
      const feature = photos && star && zoom < 2.25;
      const gap = feature ? (small ? 59 : 94) : zoom >= 2 ? 14 : small ? 8 : 11;
      if (shown.some((p) => Math.hypot(x - p.x, y - p.y) < gap)) continue;
      const label =
        zoom >= 2.25 &&
        x < w - 86 &&
        !shown.some((p) => p.label && Math.abs(p.y - y) < 22 && Math.abs(p.x - x) < 106);
      shown.push({ x, y, star: feature, point, label });
    }
    return shown.reverse();
  }, [projection, pins, zoom, lon, lat, w, h, photos]);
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
        className={'eg-zone' + (zoom > 1.06 ? ' eg-close' : '')}
        ref={zone}
        data-zoom={zoom.toFixed(3)}
        data-lon={lon.toFixed(3)}
        tabIndex={0}
        role="region"
        aria-label={
          tr
            ? 'Dünya haritası. Oklarla döndürün, artı ve eksi ile yakınlaştırıp uzaklaştırın.'
            : 'World map. Use arrow keys to rotate, plus and minus to zoom.'
        }
        onKeyDown={(e) => {
          if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', '+', '=', '-'].includes(e.key)) {
            e.preventDefault();
            command.current(e.key);
          }
        }}
        onMouseMove={(e) => {
          if (!e.buttons && !busy) set(hit(e));
        }}
        onMouseLeave={() => set(undefined)}
        onClick={(e) => {
          const found = hit(e);
          if (found) router.push(destination(found.cc, visited.has(found.cc)));
        }}
        style={{ cursor: busy ? 'grabbing' : hover ? 'pointer' : 'grab' }}
      >
        <div className="eg-rim" style={ring} />
        <div ref={surface} className="eg-surface" aria-hidden="true" />
        <canvas className="eg-borders" ref={overlay} aria-hidden="true" />
        {active && hover && (
          <>
            <svg width={w} height={h} aria-hidden="true">
              <path
                d={geoPath(projection)(active.f) || ''}
                fill="#f7be6136"
                stroke="#f5c888"
                strokeWidth="1.25"
              />
            </svg>
            <div
              className="eg-tooltip"
              style={{ left: clamp(hover.x, 90, w - 90), top: hover.y < 66 ? hover.y + 62 : hover.y - 18 }}
            >
              {byCode[hover.cc][l]} <ArrowUpRight size={13} />
            </div>
          </>
        )}
        {markers.map(({ x, y, star, point: p, label }) => {
          const cc = p.cc,
            photo = covers[cc];
          const city = zoom >= 2.25 && p.id;
          const name = city ? placeName(p, l) : byCode[cc][l];
          const below =
            cc === 'KH' ? y < h * 0.73 : y < Math.min(h * 0.35, Math.max(92, Math.min(171, h * 0.203)));
          const offset = clamp(x, Math.min(72, w * 0.16), w - Math.min(72, w * 0.16)) - x;
          return (
            <a
              key={p.id || cc}
              href={destination(cc, true, city || undefined)}
              aria-label={name}
              data-cc={cc}
              className={'eg-pin' + (star ? ' eg-feature' : '') + (label ? ' eg-named' : '')}
              style={{ left: x, top: y }}
              draggable={false}
              onMouseEnter={() => set(undefined)}
            >
              <i />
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
            </a>
          );
        })}
      </div>
      <div className="eg-tools">
        <button
          type="button"
          aria-label={visibility}
          aria-pressed={photos}
          title={visibility}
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
