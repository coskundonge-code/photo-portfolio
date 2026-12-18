'use client';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  geoDistance,
  geoMercator,
  geoEquirectangular,
  geoGraticule10,
  geoNaturalEarth1,
  geoOrthographic,
  geoPath,
} from 'd3-geo';
import { geography } from '@/lib/atlas/geography';
import {
  Camera,
  Globe2,
  Layers,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  X,
  ArrowUpRight,
} from 'lucide-react';
import Link from 'next/link';
import { cityLabelSpace, countryLabels, countryZoom, cityZoom } from '@/lib/atlas/mapLabels';
import {
  Book,
  Lang,
  Log,
  Place,
  byCode,
  ccList,
  certified,
  cover,
  href,
  order,
  picture,
  placeName,
  stops,
} from '@/lib/atlas/model';

type World = Awaited<ReturnType<typeof geography>>;
type XY = [number, number];
const sky =
  'https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a002900/a002915/bluemarble-2048.png';
const grid = geoGraticule10();
export default function MapView({
  log,
  book,
  l,
  route,
  active = 0,
  connect = true,
  onPoint,
  year,
  years,
}: {
  log: Log;
  book: Book;
  l: Lang;
  route?: Place[];
  active?: number;
  connect?: boolean;
  onPoint?: (i: number) => void;
  year?: string;
  years?: string[];
}) {
  const tr = l === 'tr',
    compact = !!route;
  const [world, setWorld] = useState<World>(),
    [fail, setFail] = useState(false),
    [retry, setRetry] = useState(0);
  const [mode, change] = useState<'flat' | 'globe' | 'sat' | 'photo'>('flat');
  const [zoom, setZoom] = useState(1),
    [shift, pan] = useState<XY>([0, 0]),
    [full, expand] = useState(false);
  const [hover, highlight] = useState(''),
    [chosen, select] = useState(''),
    [place, choose] = useState<Place>();
  const drag = useRef<{ x: number; y: number; from: XY; ratio: number; moved: boolean } | null>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const id = useId().replace(/:/g, '');
  useEffect(() => {
    let live = true;
    geography()
      .then((w) => {
        if (live) setWorld(w);
      })
      .catch(() => {
        if (live) setFail(true);
      });
    return () => {
      live = false;
    };
  }, [retry]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (chosen) select('');
        else expand(false);
      }
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [chosen]);
  useEffect(() => {
    select('');
    highlight('');
    choose(undefined);
  }, [year]);
  const globe = mode === 'globe',
    sat = mode === 'sat',
    photo = mode === 'photo',
    w = 1000,
    h = compact ? 660 : 515;
  const proj = useMemo(() => {
    if (route?.length) {
      const p = geoMercator().clipExtent([
        [0, 0],
        [w, h],
      ]);
      // Fit the stops with a margin, keeping even two neighbouring places distinct.
      const bounds: XY[] = route.map((s) => [s.lng, s.lat]);
      if (bounds.length === 1) return p.center(bounds[0]).translate([500, 330]).scale(3300);
      p.fitExtent(
        [
          [145, 125],
          [855, 535],
        ],
        { type: 'MultiPoint', coordinates: bounds },
      );
      return Number.isFinite(p.scale()) ? p : p.center(bounds[0]).scale(3300).translate([500, 330]);
    }
    if (globe)
      return geoOrthographic()
        .scale(236 * zoom)
        .translate([500, 255])
        .rotate([shift[0] * 0.32 - 42, Math.min(82, Math.max(-82, -18 - shift[1] * 0.32))]);
    const p = sat ? geoEquirectangular().scale(157) : geoNaturalEarth1().scale(176);
    return p.translate([500 + shift[0], 290 + shift[1]]).scale(p.scale() * zoom);
  }, [route, globe, sat, zoom, shift]);
  const tiles = useMemo(() => {
    if (!compact) return [];
    const span = 2 * Math.PI * proj.scale();
    const z = Math.min(17, Math.max(0, Math.floor(Math.log2(span / 285))));
    const size = span / 2 ** z,
      [cx, cy] = proj([0, 0])!,
      x0 = cx - span / 2,
      y0 = cy - span / 2;
    const cells = [];
    for (let i = Math.floor(-x0 / size); i < (w - x0) / size; i++)
      for (let j = Math.floor(-y0 / size); j < (h - y0) / size; j++) {
        if (i >= 0 && j >= 0 && i < 2 ** z && j < 2 ** z)
          cells.push({
            x: x0 + i * size,
            y: y0 + j * size,
            size,
            url: `https://tile.openstreetmap.org/${z}/${i}/${j}.png`,
          });
      }
    return cells;
  }, [proj, compact]);
  const path = useMemo(() => geoPath(proj), [proj]);
  const shapes = useMemo(
    () =>
      world?.features
        .filter((f) => f.properties.cc !== 'AQ')
        .map((f) => ({ cc: f.properties.cc, d: path(f) || '' })),
    [world, path],
  );
  const visited = ccList(log),
    focus = chosen || hover;
  const known = (c: string) => visited.includes(c) && (!years || years.includes(c));
  const at = (coords: XY) =>
    globe && geoDistance(proj.invert!([500, 255])!, coords) > Math.PI / 2 ? null : proj(coords);
  const showCountries = !compact && !photo && zoom >= countryZoom && zoom < cityZoom;
  const labels = showCountries ? countryLabels(l, at, known, w, h, 21, zoom) : [];
  const icon = (c: string) => cover(book[c]);
  const marks = useMemo(() => {
    if (compact || (!photo && zoom < cityZoom)) return [];
    const frames = certified(book, log);
    const dated = year ? frames.filter((f) => f.date?.startsWith(year)) : frames;
    const pins = log.places.filter((p) => known(p.cc) && (!photo || dated.some((f) => f.point === p.id)));
    const fits = cityLabelSpace(w, 21);
    const points: { p: Place; xy: XY; n: number; label: boolean; image?: string }[] = [];
    for (const p of pins) {
      const xy = at([p.lng, p.lat]);
      if (!xy || xy[0] < 0 || xy[0] > w || xy[1] < 0 || xy[1] > h) continue;
      const near = points.find((q) => Math.hypot(q.xy[0] - xy[0], q.xy[1] - xy[1]) < (photo ? 62 : 20));
      const photos = photo ? dated.filter((f) => f.point === p.id) : [];
      if (near) {
        near.n += photo ? photos.length : 1;
        continue;
      }
      const label = !photo && fits(xy[0], xy[1], placeName(p, l));
      points.push({ p, xy, label, n: photo ? photos.length : 1, image: photos[0]?.url });
    }
    return points;
  }, [book, log, proj, photo, zoom, year, years, compact]);
  const controls = [
    ['flat', MapIcon, tr ? 'Harita' : 'Map'],
    ['globe', Globe2, tr ? 'Küre' : 'Globe'],
    ['sat', Layers, tr ? 'Uydu' : 'Satellite'],
    ['photo', Camera, tr ? 'Fotoğraflar' : 'Photos'],
  ] as const;
  const clear = () => {
    pan([0, 0]);
    setZoom(1);
    select('');
    choose(undefined);
  };
  const zoomTo = (n: number) => {
    const k = Math.max(1, Math.min(12, n));
    if (k === 1 && !globe) pan([0, 0]);
    else if (!globe) pan([(shift[0] * k) / zoom, (shift[1] * k) / zoom]);
    if (k < cityZoom && !photo) choose(undefined);
    setZoom(k);
  };
  const open = (cc: string, p?: Place) => {
    if (drag.current?.moved || compact) return;
    select(cc);
    choose(p);
  };
  const preview = chosen || hover,
    item = byCode[preview],
    thumb =
      photo && place
        ? certified(book, log).find((f) => f.point === place.id && (!year || f.date?.startsWith(year)))
        : icon(preview),
    cityCount = stops(log, preview).filter((x) => x.k === 'c').length;
  // Keep SVG attributes identical across JS engines with slightly different projection precision.
  const rounded = (v: number) => Math.round(v * 1000) / 1000;
  const routePoints = route?.map((p) => at([p.lng, p.lat])!.map(rounded));
  const origin = proj([-180, 90])!,
    span = proj.scale() * Math.PI * 2;
  return (
    <div className={'at-map ' + (full ? 'is-full ' : '') + (compact ? 'is-route' : '')} ref={viewport}>
      {year && (
        <span className="at-current-year" aria-live="polite">
          {year}
        </span>
      )}
      {!compact && (
        <div className="at-switch">
          {controls.map(([key, I, title]) => (
            <button
              key={key}
              aria-pressed={mode === key}
              onClick={() => {
                change(key);
                clear();
              }}
            >
              <I size={15} />
              {title}
            </button>
          ))}
        </div>
      )}
      <svg
        className="at-geo"
        viewBox={`0 0 ${w} ${h}`}
        aria-label={tr ? 'Seyahat haritası' : 'Travel map'}
        role="group"
        onPointerDown={(e) => {
          if (compact) return;
          drag.current = {
            x: e.clientX,
            y: e.clientY,
            from: shift,
            ratio: 1 / (e.currentTarget.getScreenCTM()?.a || 1),
            moved: false,
          };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !e.buttons || (!globe && zoom === 1)) return;
          const x = e.clientX - d.x,
            y = e.clientY - d.y;
          if (!d.moved && Math.hypot(x, y) < 5) return;
          d.moved = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          highlight('');
          const bound = (n: number, b: number) => (globe ? n : Math.max(-b, Math.min(b, n)));
          pan([
            bound(d.from[0] + x * d.ratio, w * zoom * 0.46),
            bound(d.from[1] + y * d.ratio, h * zoom * 0.45),
          ]);
        }}
        onPointerUp={() => {
          if (drag.current?.moved) {
            setTimeout(() => (drag.current = null), 50);
          } else drag.current = null;
        }}
        onPointerCancel={() => (drag.current = null)}
        onPointerLeave={() => highlight('')}
        style={{
          touchAction: globe || zoom > 1 ? 'none' : 'pan-y',
          cursor: globe || zoom > 1 ? 'grab' : undefined,
        }}
      >
        <defs>
          <radialGradient id={id + 'water'} cx="35%" cy="32%" r="69%">
            <stop stopColor="#204052" />
            <stop offset=".84" stopColor="#0d2536" />
            <stop offset="1" stopColor="#06121c" />
          </radialGradient>
          <radialGradient id={id + 'shade'} cx="34%" cy="34%" r=".69">
            <stop offset=".52" stopColor="#001525" stopOpacity={0} />
            <stop offset="1" stopColor="#020b18" stopOpacity=".67" />
          </radialGradient>
          <clipPath id={id + 'frame'}>
            <circle r="31" />
          </clipPath>
        </defs>
        {globe && (
          <circle
            cx="500"
            cy="255"
            r={236 * zoom}
            fill={`url(#${id}water)`}
            stroke="#6a96a3"
            strokeWidth="1.4"
          />
        )}
        {sat && (
          <image
            href={sky}
            x={origin[0]}
            y={origin[1]}
            width={span}
            height={span / 2}
            opacity={0.9}
            onError={() => change('flat')}
          />
        )}
        <path
          fill="none"
          stroke="#b5d5de"
          opacity={compact ? 0.13 : 0.095}
          strokeWidth=".75"
          d={path(grid) || ''}
        />
        {shapes?.map(({ cc, d }, i) => {
          const seen = known(cc);
          const shade = ['#527e8a', '#569195', '#68aaa3', '#8ec4ae'][
            (log.countries[cc]?.lv || log.cache[cc]?.[2] || 1) - 1
          ];
          return (
            <path
              key={i}
              d={d}
              fill={
                compact
                  ? route?.some((p) => p.cc === cc)
                    ? '#375666'
                    : '#223a49'
                  : sat
                    ? focus === cc
                      ? '#deb87488'
                      : seen
                        ? '#10c9b288'
                        : 'transparent'
                    : focus === cc
                      ? '#e7bd78'
                      : seen
                        ? shade
                        : '#354958'
              }
              stroke={sat ? '#ffffff50' : '#122a38'}
              strokeWidth={compact ? 1.25 : 0.78}
              className={seen && !compact ? 'at-hit' : ''}
              onMouseEnter={() => highlight(seen ? cc : '')}
              onMouseLeave={() => highlight('')}
              onClick={() => (seen ? open(cc) : select(''))}
            />
          );
        })}
        {globe && <circle cx="500" cy="255" r={236 * zoom} fill={`url(#${id}shade)`} pointerEvents="none" />}
        {labels.map(({ cc, x, y, seen, label }) => (
          <g
            key={cc}
            transform={`translate(${rounded(x)},${rounded(y)})`}
            className={seen ? 'at-hit at-country-label' : 'at-country-label'}
            pointerEvents={seen ? 'auto' : 'none'}
            role={seen ? 'button' : undefined}
            tabIndex={seen ? 0 : undefined}
            aria-label={byCode[cc][l]}
            onClick={() => seen && open(cc)}
            onKeyDown={(e) => {
              if (seen && e.key === 'Enter') {
                drag.current = null;
                open(cc);
              }
            }}
          >
            {seen && <circle r="5" fill="#f3cf8e" stroke="#142c37" strokeWidth="1.5" />}
            {label && (
              <text textAnchor="middle" y={seen ? -11 : 0} className="at-pintext" opacity={seen ? 1 : 0.74}>
                {byCode[cc][l]}
              </text>
            )}
          </g>
        ))}
        {marks.map(({ p, xy, n, image, label }) => (
          <g
            key={p.id}
            transform={`translate(${xy.map(rounded).join(',')})`}
            className="at-hit"
            role="button"
            tabIndex={0}
            aria-label={placeName(p, l)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                drag.current = null;
                open(p.cc, p);
              }
            }}
            onClick={() => open(p.cc, p)}
            onMouseEnter={() => highlight(p.cc)}
            onMouseLeave={() => highlight('')}
          >
            <title>{placeName(p, l)}</title>
            {image ? (
              <>
                <circle r="34" fill="#edc785" />
                <image
                  x="-31"
                  y="-31"
                  width="62"
                  height="62"
                  href={picture(image, 200)}
                  preserveAspectRatio="xMidYMid slice"
                  clipPath={`url(#${id}frame)`}
                />
                <circle cx="23" cy="-23" r="12" fill="#edc785" />
                <text x="23" y="-18" fontSize="15" textAnchor="middle">
                  {n}
                </text>
              </>
            ) : (
              <>
                <circle r={7} fill="#f3cf8e" stroke="#142c37" strokeWidth={1.4} />
                {label && (
                  <text x="11" y="4" className="at-pintext">
                    {placeName(p, l)}
                  </text>
                )}
              </>
            )}
          </g>
        ))}
        {!compact &&
          !photo &&
          zoom < countryZoom &&
          order.map((c, i) => {
            const point =
              log.places.find(
                (p) =>
                  p.id === ({ KH: 'p118', TR: 'p7', JP: 'p86' } as Record<string, string>)[c] && p.cc === c,
              ) || stops(log, c)[0];
            if (!point || !known(c)) return null;
            const xy = at([point.lng, point.lat]);
            if (!xy) return null;
            const end = i === 0 ? [-29, 56] : i === 1 ? [21, -54] : [-12, -54];
            return (
              <g
                className="at-hit"
                key={c}
                role="button"
                tabIndex={0}
                aria-label={byCode[c][l]}
                transform={`translate(${xy.map(rounded).join(',')})`}
                onClick={() => open(c)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    drag.current = null;
                    open(c);
                  }
                }}
                onMouseEnter={() => highlight(c)}
                onMouseLeave={() => highlight('')}
              >
                <path
                  d={`M0 0 L${end[0]} ${end[1]} h${i === 0 ? -14 : 14}`}
                  fill="none"
                  stroke="#ffce87"
                  strokeWidth={1.2}
                />
                <circle r="15" fill="#eeb465" opacity=".23" />
                <circle r="7" fill="#f7bd67" stroke="#fff3cc" strokeWidth="2" />
                <text
                  className="at-pintext"
                  x={end[0] + (i === 0 ? -18 : 18)}
                  y={end[1] + 5}
                  textAnchor={i === 0 ? 'end' : 'start'}
                >
                  {byCode[c][l]}
                </text>
              </g>
            );
          })}
        {routePoints && (
          <>
            <g className="at-tiles">
              {tiles.map((t) => (
                <image
                  key={t.url}
                  href={t.url}
                  width={rounded(t.size + 0.5)}
                  height={rounded(t.size + 0.5)}
                  x={rounded(t.x)}
                  y={rounded(t.y)}
                />
              ))}
            </g>
            {connect && (
              <polyline
                fill="none"
                stroke="#ffcd83"
                strokeWidth="5"
                strokeDasharray="7 8"
                points={routePoints.map((p) => p.join(',')).join(' ')}
              />
            )}
            {routePoints.map(([x, y], i) => (
              <g key={i} transform={`translate(${x},${y})`} className="at-hit" onClick={() => onPoint?.(i)}>
                <title>{placeName(route![i], l)}</title>
                {i === active && <circle r="38" fill="#ffce81" opacity=".25" />}
                <circle r="19" fill={i === active ? '#ffce81' : '#f6f3e9'} />
                <text fontSize={21} fontWeight="bold" textAnchor="middle" y="7">
                  {i + 1}
                </text>
                {i === active && (
                  <text
                    className="at-pintext"
                    style={{ fontSize: 29 }}
                    x={x > 750 ? -33 : 33}
                    y="-20"
                    textAnchor={x > 750 ? 'end' : 'start'}
                  >
                    {placeName(route![i], l)}
                  </text>
                )}
              </g>
            ))}
          </>
        )}
      </svg>
      {compact && (
        <a className="at-osm" target="_blank" rel="noreferrer" href="https://www.openstreetmap.org/copyright">
          © OpenStreetMap
        </a>
      )}
      {fail && (
        <button
          className="at-retry"
          onClick={() => {
            setFail(false);
            setRetry(retry + 1);
          }}
        >
          {tr ? 'Haritayı yeniden yükle' : 'Reload map'}
        </button>
      )}
      {!compact && (
        <>
          <div className="at-tools">
            {(
              [
                [Plus, tr ? 'Yaklaş' : 'Zoom in', () => zoomTo(zoom * 1.65)],
                [Minus, tr ? 'Uzaklaş' : 'Zoom out', () => zoomTo(zoom / 1.65)],
                [RotateCcw, tr ? 'Sıfırla' : 'Reset', clear],
                [full ? Minimize2 : Maximize2, tr ? 'Tam ekran' : 'Fullscreen', () => expand(!full)],
              ] as const
            ).map(([I, label, action]) => (
              <button key={label} aria-label={label} title={label} onClick={action}>
                <I size={17} />
              </button>
            ))}
          </div>
          <div className="at-legend">
            {sat ? (
              'NASA · Blue Marble'
            ) : photo ? (
              tr ? (
                'Konumu belirlenen kareler'
              ) : (
                'Located photographs'
              )
            ) : globe ? (
              tr ? (
                'Döndürmek için sürükle'
              ) : (
                'Drag to rotate'
              )
            ) : (
              <>
                <i />
                {tr ? 'Gittiğim yerler' : 'Visited'}
                <i />
                {tr ? 'Seçili rotalar' : 'Featured routes'}
              </>
            )}
          </div>
          {preview && item && (
            <div className={'at-tile ' + (!chosen ? 'hover' : '')}>
              {thumb && <img alt="" src={picture(thumb.url, 360)} />}
              <Link href={href(preview) + (place ? '?durak=' + encodeURIComponent(place.id) + '#rota' : '')}>
                <span>{place ? placeName(place, l) : item[l]}</span>
                <small>
                  {place ? item[l] : `${cityCount} ${tr ? 'şehir' : cityCount === 1 ? 'city' : 'cities'}`}
                  {thumb?.sample ? ' · ' + (tr ? 'Temsili' : 'Sample') : ''}
                </small>
                <ArrowUpRight size={20} />
              </Link>
              {chosen && (
                <button
                  onClick={() => {
                    select('');
                    highlight('');
                    choose(undefined);
                  }}
                  aria-label={tr ? 'Kapat' : 'Close'}
                >
                  <X size={17} />
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
