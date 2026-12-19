import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Camera } from 'lucide-react';
import { Book, Lang, Log, Place, byCode, ccList, certified, continent, href, norm, placeName, stops } from '@/lib/atlas/model';
import { travelStats, degrees } from '@/lib/atlas/statistics';
import JourneyReport from '@/components/journey/JourneyReport';
import { flags } from '@/lib/atlas/journey';
import './report.css';

function Rows({ label, values }: { label: string; values: string[] }) {
  const table = new Map<string, number>();
  for (const v of values) if (v) table.set(v, (table.get(v) || 0) + 1);
  if (!table.size) return null;
  return (
    <section>
      <h3>{label}</h3>
      {Array.from(table)
        .sort((a, b) => b[1] - a[1])
        .map(([k, n]) => (
          <div className="rp-pair" key={k}>
            {k}
            <b>{n}</b>
          </div>
        ))}
    </section>
  );
}

function useFlagSet() {
  const [flagSet, setFlags] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    flags().then((f) => live && setFlags(f));
    return () => {
      live = false;
    };
  }, []);
  return flagSet;
}

const pointLink = (p: Place) => href(p.cc) + '?durak=' + encodeURIComponent(p.id) + '#rota';

/** Gezdiğim Ülkeler sekmesinin haritanın altındaki bölümü: kıtalara göre ülkeler, eğlenceli kartlar ve kısa bilgiler. */
export default function Report({ log, book, l }: { log: Log; book: Book; l: Lang }) {
  const flagSet = useFlagSet();
  const o = useMemo(() => travelStats(log), [log]);
  const tr = l === 'tr',
    t = (a: string, b: string) => (tr ? a : b);
  const num = (n: number) => Math.round(n).toLocaleString(l);
  const codes = ccList(log),
    trips = codes.flatMap((cc) => book[cc]?.trips || []);
  const capitals = log.places.filter((p) => p.k === 'c' && norm(byCode[p.cc]?.cap || '') === norm(p.n));
  const country = (cc: string) => byCode[cc]?.[l] || cc;
  const extremes: [string, Place | undefined][] = [
    [t('En kuzey', 'North'), o.north],
    [t('En güney', 'South'), o.south],
    [t('En doğu', 'East'), o.east],
    [t('En batı', 'West'), o.west],
  ];
  const mode = {
    air: t('Uçak', 'Air'),
    road: t('Kara', 'Road'),
    sea: t('Deniz', 'Sea'),
    walk: t('Yürüyüş', 'Walking'),
    mixed: t('Karma', 'Mixed'),
  };
  const quick: [string, number, number?][] = [
    [t('BM üyesi ülke', 'UN member states'), o.un, o.unAll],
    [t('Başkent', 'Capitals'), capitals.length],
    [t('Resmî dil', 'Official languages'), o.lg.length],
    [t('Para birimi', 'Currencies'), o.cu.length],
  ];
  // Kıtalar en çok gezilenden başlar; her kıtada ülkeler alfabetik sıralanır.
  const byContinent = o.conts
    .filter((c) => c.v)
    .sort((a, b) => b.v - a.v)
    .map((c) => ({
      ...c,
      list: codes.filter((cc) => byCode[cc]?.k === c.k).sort((a, b) => country(a).localeCompare(country(b), l)),
    }));
  return (
    <div className="rp">
      <section className="rp-atlas" data-report="coverage" aria-labelledby="rp-by-continent">
        <div className="at-heading">
          <h2 id="rp-by-continent">
            {t('Kıtalara göre', 'By continent')} <sup>{codes.length}</sup>
          </h2>
        </div>
        <div className="rp-conts">
          {byContinent.map(({ k, v, all, list }) => (
            <div className="rp-cont" key={k}>
              <h3>
                {continent[k][l]}
                <small>
                  {v} / {all}
                </small>
              </h3>
              <progress aria-label={continent[k][l]} value={v} max={all || 1} />
              <ul className="rp-countries">
                {list.map((cc) => {
                  const coverage = log.cache[cc];
                  const cities = stops(log, cc).filter((p) => p.k === 'c').length;
                  return (
                    <li key={cc}>
                      <a
                        href={href(cc)}
                        data-cc={cc}
                        style={
                          coverage?.[1] > 0
                            ? ({ '--p': Math.round((100 * coverage[0]) / coverage[1]) + '%' } as CSSProperties)
                            : undefined
                        }
                      >
                        {flagSet[cc] ? (
                          <img
                            className="rp-flag"
                            src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(flagSet[cc])}
                            alt=""
                          />
                        ) : (
                          <i className="rp-flag" />
                        )}
                        <span>{country(cc)}</span>
                        {book[cc] && <Camera size={13} aria-label={t('Fotoğraflı', 'With photographs')} />}
                        <b title={coverage?.[1] > 0 ? t('Gezdiğim bölgeler', 'Regions visited') : undefined}>
                          {coverage?.[1] > 0
                            ? `${coverage[0]}/${coverage[1]} ${cc === 'TR' ? t('il', 'prov.') : t('bölge', 'reg.')}`
                            : cities
                              ? `${cities} ${t('şehir', cities === 1 ? 'city' : 'cities')}`
                              : ''}
                        </b>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        <p className="at-note">
          {t(
            'Bir ülkeye dokununca rotası ve fotoğrafları açılır. Alttaki ince çizgi gezdiğim il ve bölgelerin payıdır.',
            'Open a country for its route and photographs. The thin line shows the share of regions visited.',
          )}
        </p>
      </section>
      <JourneyReport log={log} l={l} />
      <div className="rp-grid">
        <section data-report="quick">
          <h3>{t('Kısa kısa', 'In brief')}</h3>
          <div className="rp-totals" aria-label={t('Kısa bilgiler', 'Quick facts')}>
            {quick.map(([key, n, max]) => (
              <div key={key}>
                <b>
                  {n}
                  {!!max && <small> / {max}</small>}
                </b>
                <span>{key}</span>
              </div>
            ))}
          </div>
          <details>
            <summary>
              {t('Diller', 'Languages')} · {o.lg.length}
            </summary>
            <div className="rp-tags">
              {o.lg.map(([s, n]) => (
                <span key={s}>
                  {s} <b>{n}</b>
                </span>
              ))}
            </div>
          </details>
          <details>
            <summary>
              {t('Para birimleri', 'Currencies')} · {o.cu.length}
            </summary>
            <div className="rp-tags">
              {o.cu.map(([code, name, n]) => (
                <span key={code}>
                  {name}{' '}
                  <b>
                    {code} ×{n}
                  </b>
                </span>
              ))}
            </div>
          </details>
          <details>
            <summary>
              {t('Başkentler', 'Capitals')} · {capitals.length}
            </summary>
            <div className="rp-tags">
              {capitals.map((p) => (
                <a key={p.id} href={pointLink(p)}>
                  {placeName(p, l)}
                </a>
              ))}
            </div>
          </details>
        </section>
        <section data-report="extremes">
          <h3>{t('Uç noktalar', 'Farthest points')}</h3>
          <div className="rp-extreme">
            {extremes.map(
              ([dir, p]) =>
                p && (
                  <a key={dir} href={pointLink(p)}>
                    <small>{dir}</small>
                    <b>{placeName(p, l)}</b>
                    <span>
                      {country(p.cc)} · {degrees(p, tr)}
                    </span>
                  </a>
                ),
            )}
          </div>
          {o.far && (
            <>
              <p>
                {t('Evden en uzak nokta', 'Farthest from home')} ·{' '}
                <a href={pointLink(o.far.p)}>
                  <strong>{placeName(o.far.p, l)} ↗</strong>
                </a>{' '}
                · {num(o.far.km)} km ({num(o.far.km / 1.852)} {t('deniz mili', 'nautical miles')})
              </p>
              <p className="at-note">
                {num(o.span)}° {t('enlem açıklığı', 'latitude span')} ·{' '}
                {t('Güney Yarımküre', 'Southern Hemisphere')} {o.southern} ·{' '}
                {t('Batı Yarımküre', 'Western Hemisphere')} {o.western}
              </p>
            </>
          )}
        </section>
        {o.big && o.small && o.big.c !== o.small.c && (
          <section data-report="areas">
            <h3>{t('En büyük, en küçük', 'Largest and smallest')}</h3>
            <div className="rp-extreme">
              {[o.big, o.small].map(({ c, ar }, i) => (
                <a key={c} href={href(c)}>
                  <small>{i ? t('En küçük', 'Smallest') : t('En büyük', 'Largest')}</small>
                  <b>{country(c)}</b>
                  {ar.toLocaleString(l)} km²
                </a>
              ))}
            </div>
            <p>
              {t('Yüzölçümü farkı yaklaşık', 'Area ratio')} {num(o.big.ar / Math.max(o.small.ar, 0.44))}{' '}
              {t('kat', 'to one')}.
            </p>
          </section>
        )}
        <Rows label={t('Ziyaretler', 'Visits')} values={trips.map((t) => country(t.cc))} />
        <Rows label={t('Ulaşım', 'Transport')} values={trips.map((t) => mode[t.mode])} />
        <Rows label={t('Yıllara göre seyahat', 'Trips by year')} values={trips.map((t) => t.start.slice(0, 4))} />
      </div>
    </div>
  );
}

/** Fotoğraflar sekmesinin sonu: çekim yerleri, makineler ve objektifler. */
export function PhotoFacts({ log, book, l }: { log: Log; book: Book; l: Lang }) {
  const tr = l === 'tr',
    t = (a: string, b: string) => (tr ? a : b);
  const photos = certified(book, log),
    located = photos.filter((f) => f.point);
  return (
    <div className="rp">
      <div className="at-heading">
        <h2>{t('Fotoğraf künyesi', 'Behind the photographs')}</h2>
      </div>
      <div className="rp-grid">
        <section data-report="photo-places">
          <h3>{t('Çekim yerleri', 'Photo locations')}</h3>
          {log.places
            .filter((p) => located.some((f) => f.point === p.id))
            .map((p) => (
              <a className="rp-pair" key={p.id} href={pointLink(p)}>
                {placeName(p, l)}
                <b>
                  <Camera size={15} /> {located.filter((f) => f.point === p.id).length}
                </b>
              </a>
            ))}
          {!located.length && <p className="at-note">{t('Onaylı durak bekleniyor.', 'No confirmed stops yet.')}</p>}
        </section>
        <Rows label={t('Makineler', 'Cameras')} values={photos.map((f) => f.camera || '')} />
        <Rows label={t('Objektifler', 'Lenses')} values={photos.map((f) => f.lens || '')} />
      </div>
    </div>
  );
}
