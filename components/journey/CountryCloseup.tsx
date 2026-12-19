'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { feature } from 'topojson-client';
import { geoArea, geoAzimuthalEqualArea, geoBounds, geoCentroid, geoContains, geoDistance, geoPath } from 'd3-geo';
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import shared from '@/seyir-defteri/src/shared.js';
import { geography } from '@/lib/atlas/geography';
import { flags, levelNames, SHADES, type Journey } from '@/lib/atlas/journey';
import { byCode, continent, href, Lang, Log, Place, placeName, stops } from '@/lib/atlas/model';

type Region = Feature<Geometry, { n?: string }>;
type Index = { list: { n: string }[] };
const geo = { geoBounds, geoContains, geoDistance };
const SD = shared as unknown as {
  regionIndex: (d3: typeof geo, topo: { feature: typeof feature }, data: unknown) => Index;
  locate: (d3: typeof geo, index: Index, lat: number, lng: number) => number;
};
const W = 600,
  MAX_H = 460,
  MIN_H = 240;

// Her ülkenin il / bölge sınırları ayrı istenir ve bir kez saklanır.
const cache = new Map<string, Promise<{ regions: Region[]; index?: Index }>>();
function load(cc: string) {
  let p = cache.get(cc);
  if (!p) {
    p = fetch('/api/seyir-defteri/bolge/' + cc)
      .then(async (r) => {
        if (!r.ok) throw Error();
        const topo = await r.json();
        const fc = feature(topo, topo.objects.r) as unknown as FeatureCollection<Geometry, { n?: string }>;
        return { regions: fc.features, index: SD.regionIndex(geo, { feature }, topo) };
      })
      .catch(async () => {
        // Bölge çizimi olmayan küçük ülkeler: ülkenin kendi sınırı.
        const world = await geography().catch(() => undefined);
        const own = world?.features.filter((f) => f.properties.cc === cc) ?? [];
        return { regions: own as unknown as Region[] };
      });
    cache.set(cc, p);
  }
  return p;
}

/** Uzak adalar (Azorlar, Hawaii, Bouvet…) haritayı küçültmesin: yalnız ana kara ve ona yakın bölgelere sığdır. */
function fitSet(regions: Region[]) {
  const area = regions.map((f) => geoArea(f));
  const total = area.reduce((a, b) => a + b, 0) || 1;
  const centre = regions.map((f) => geoCentroid(f));
  const keep = regions.map((_, i) => area[i] / total >= 0.02);
  if (!keep.some(Boolean)) return regions;
  const near = 800 / 6371;
  for (let grew = true; grew; ) {
    grew = false;
    regions.forEach((_, i) => {
      if (keep[i]) return;
      if (centre.some((c, j) => keep[j] && geoDistance(c, centre[i]) < near)) keep[i] = grew = true;
    });
  }
  return regions.filter((_, i) => keep[i]);
}

function Flag({ svg, cc }: { svg?: string; cc: string }) {
  if (!svg) return <span className="jx-flag jx-flag-empty">{cc}</span>;
  // Bayraklar kendi dosyamızdan gelir; <img> içinde gösterilir, betik çalıştıramaz.
  return <img className="jx-flag" src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)} alt="" />;
}

export default function CountryCloseup({ log, l, j }: { log: Log; l: Lang; j: Journey }) {
  const tr = l === 'tr',
    t = (a: string, b: string) => (tr ? a : b);
  const order = j.order;
  const [i, pick] = useState(0);
  const cc = order[i] ?? order[0];
  const [flagSet, setFlags] = useState<Record<string, string>>({});
  const [data, setData] = useState<{ cc: string; regions: Region[]; index?: Index }>();
  const strip = useRef<HTMLDivElement>(null);
  const names = levelNames(l);

  useEffect(() => {
    let live = true;
    flags().then((f) => live && setFlags(f));
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!cc) return;
    let live = true;
    load(cc).then((d) => live && setData({ cc, ...d }));
    // Sonraki ülkeyi önceden iste: ileri tuşunda harita beklemeden gelir.
    if (order[i + 1]) load(order[i + 1]);
    return () => {
      live = false;
    };
  }, [cc, i, order]);
  // Yalnız bayrak şeridi kayar; sayfanın kendisi yerinden oynamaz.
  useEffect(() => {
    const box = strip.current,
      chip = box?.querySelector<HTMLElement>(`[data-cc="${cc}"]`);
    if (!box || !chip) return;
    const left = chip.offsetLeft - box.offsetLeft - (box.clientWidth - chip.offsetWidth) / 2;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ left: Math.max(0, left), behavior: reduce ? 'auto' : 'smooth' });
  }, [cc]);

  const points = useMemo(() => (cc ? stops(log, cc) : []), [log, cc]);
  const drawing = useMemo(() => {
    if (!data || data.cc !== cc || !data.regions.length) return;
    const ll = byCode[cc]?.ll as number[] | undefined;
    const fit = { type: 'FeatureCollection', features: fitSet(data.regions) } as FeatureCollection;
    const projection = geoAzimuthalEqualArea()
      .rotate([-(ll?.[1] ?? geoCentroid(fit)[0]), -(ll?.[0] ?? geoCentroid(fit)[1])])
      .fitExtent(
        [
          [14, 14],
          [W - 14, MAX_H - 14],
        ],
        fit,
      );
    const path = geoPath(projection).digits(1);
    // Görünen alan ülkenin biçimine göre kırpılır: yatay ülkelerde boş şerit kalmaz.
    const b = path.bounds(fit);
    const h = Math.max(MIN_H, b[1][1] - b[0][1] + 28);
    const box = [(b[0][0] + b[1][0]) / 2 - W / 2, (b[0][1] + b[1][1]) / 2 - h / 2, W, h];
    const touched = new Set<number>();
    if (data.index)
      for (const p of points) {
        const k = SD.locate(geo, data.index, p.lat, p.lng);
        if (k >= 0) touched.add(k);
      }
    const regions = data.regions.map((f, k) => ({ d: path(f) || '', on: !data.index || touched.has(k), n: f.properties?.n || '' }));
    const dots = points
      .map((p) => ({ p, xy: projection([p.lng, p.lat]) }))
      .filter(
        (d): d is { p: Place; xy: [number, number] } =>
          !!d.xy && d.xy[0] > box[0] && d.xy[0] < box[0] + W && d.xy[1] > box[1] && d.xy[1] < box[1] + h,
      );
    return {
      cc,
      regions,
      dots,
      box: box.map((v) => Math.round(v)).join(' '),
      touched: touched.size,
      total: data.index ? data.regions.length : 0,
    };
  }, [data, cc, points]);
  // Yeni ülkenin sınırları gelene kadar önceki harita silik olarak kalır: kutu zıplamaz.
  const last = useRef(drawing);
  if (drawing) last.current = drawing;
  const shown = drawing ?? last.current;

  if (!cc) return null;
  const c = byCode[cc];
  const level = j.levels[cc] || 1;
  const cities = points.filter((p) => p.k === 'c').length;
  const cached = log.cache[cc];
  const visited = drawing?.total ? drawing.touched : cached?.[0] ?? 0;
  const total = drawing?.total || cached?.[1] || 0;
  const unit = cc === 'TR' ? t('il', 'provinces') : t('bölge', 'regions');
  const go = (d: number) => pick((x) => (x + d + order.length) % order.length);

  return (
    <article className="jx-card jx-close" aria-labelledby="jx-close-title">
      <div className="jx-close-head">
        <h3 id="jx-close-title">{t('Ülkelerim yakından', 'My countries up close')}</h3>
        <div className="jx-close-nav">
          <button onClick={() => go(-1)} aria-label={t('Önceki ülke', 'Previous country')}>
            <ChevronLeft size={18} />
          </button>
          <span aria-live="polite">
            {i + 1} / {order.length}
          </span>
          <button onClick={() => go(1)} aria-label={t('Sonraki ülke', 'Next country')}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
      <div className="jx-strip" ref={strip} role="group" aria-label={t('Ülke seç', 'Choose a country')}>
        {order.map((code, k) => (
          <button
            key={code}
            data-cc={code}
            aria-pressed={k === i}
            onClick={() => pick(k)}
            title={byCode[code][l]}
          >
            <Flag svg={flagSet[code]} cc={code} />
            <span>{byCode[code][l]}</span>
          </button>
        ))}
      </div>
      <div className="jx-close-body">
        <div className="jx-region">
          {shown ? (
            <svg
              viewBox={shown.box}
              role="img"
              aria-label={t(`${byCode[shown.cc].tr} haritası`, `Map of ${byCode[shown.cc].en}`)}
              aria-busy={shown !== drawing || undefined}
              data-stale={shown !== drawing || undefined}
            >
              {shown.regions.map((r, k) => (
                <path key={k} d={r.d} style={{ fill: r.on ? SHADES[Math.max(2, level)] : undefined }} data-on={r.on || undefined}>
                  {r.n && <title>{r.n}</title>}
                </path>
              ))}
              {shown.dots.map(({ p, xy }) => (
                <circle key={p.id} cx={xy[0]} cy={xy[1]} r={p.k === 'c' ? 4.5 : 3} data-kind={p.k}>
                  <title>{placeName(p, l)}</title>
                </circle>
              ))}
            </svg>
          ) : (
            <div className="jx-region-wait" aria-hidden />
          )}
        </div>
        <div className="jx-close-info">
          <p className="jx-close-name">
            <Flag svg={flagSet[cc]} cc={cc} />
            <strong>{c[l]}</strong>
          </p>
          <p className="jx-close-meta">
            <i style={{ background: SHADES[level] }} />
            {names[level - 1]} · {continent[c.k]?.[l]}
          </p>
          <dl className="jx-tiles">
            {total > 0 && (
              <div>
                <dt>{unit}</dt>
                <dd>
                  {visited}
                  <small> / {total}</small>
                </dd>
              </div>
            )}
            <div>
              <dt>{t('şehir', 'cities')}</dt>
              <dd>{cities}</dd>
            </div>
            <div>
              <dt>{t('yer', 'places')}</dt>
              <dd>{points.length - cities}</dd>
            </div>
          </dl>
          {total > 0 && (
            <div className="jx-bar" aria-hidden>
              <span style={{ width: `${Math.round((100 * visited) / total)}%` }} />
            </div>
          )}
          <a className="jx-close-link" href={href(cc)}>
            {t('Ülke sayfasına git', 'Open country page')}
            <ArrowUpRight size={15} />
          </a>
        </div>
      </div>
    </article>
  );
}
