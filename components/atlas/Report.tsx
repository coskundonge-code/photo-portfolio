import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowUpRight, MapPin, Camera } from 'lucide-react';
import {
  Book,
  Lang,
  Log,
  Place,
  byCode,
  ccList,
  certified,
  continent,
  heritageID,
  href,
  norm,
  placeName,
  root,
} from '@/lib/atlas/model';
import { travelStats, degrees, visitLevel } from '@/lib/atlas/statistics';
import { calendarOrder, type PublicPlan } from '@/lib/atlas/plans';
import Destinations from './Destinations';
import JourneyReport from '@/components/journey/JourneyReport';
import { flags } from '@/lib/atlas/journey';
import './report.css';

const region = (cc: string) => root + '#ulke-' + cc.toLowerCase();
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
function Meter({ children, n, max }: { children: ReactNode; n: number; max: number }) {
  return (
    <div className="rp-meter">
      <span>{children}</span>
      <progress aria-hidden value={n} max={max || 1} />
      <b>
        {n} / {max}
      </b>
    </div>
  );
}
export default function Report({
  log,
  book,
  l,
  local,
  owner,
  plans,
}: {
  log: Log;
  book: Book;
  l: Lang;
  local?: boolean;
  owner?: boolean;
  plans: PublicPlan[];
}) {
  const [preview, setPreview] = useState<PublicPlan[]>();
  const [flagSet, setFlags] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    flags().then((f) => live && setFlags(f));
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!local) return;
    let active = true;
    const refresh = async () => {
      const { localPlanKey, planChange, sharedPlans } = await import('@/lib/atlas/plans');
      if (!active) return;
      try {
        const stored = JSON.parse(localStorage.getItem(localPlanKey) || '{}');
        const parsed = planChange.safeParse({ ...stored, kind: 'plans' });
        setPreview(parsed.success ? sharedPlans(parsed.data.entries) : []);
      } catch {
        setPreview([]);
      }
    };
    refresh();
    window.addEventListener('storage', refresh);
    return () => {
      active = false;
      window.removeEventListener('storage', refresh);
    };
  }, [local]);
  const upcoming = calendarOrder(preview ?? plans);
  const editor = local ? root + '/atolye/plan' : owner ? '/admin/seyir-defteri/plan' : undefined;
  const o = useMemo(() => travelStats(log), [log]);
  const tr = l === 'tr',
    t = (a: string, b: string) => (tr ? a : b);
  const num = (n: number) => Math.round(n).toLocaleString(l);
  const pct = (n: number, d: number) => {
    const v = d ? (100 * n) / d : 0;
    const val = (v > 0 && v < 10 ? Math.round(v * 10) / 10 : Math.round(v)).toLocaleString(l);
    return tr ? '%' + val : val + '%';
  };
  const codes = ccList(log),
    photos = certified(book, log),
    located = photos.filter((f) => f.point),
    trips = codes.flatMap((cc) => book[cc]?.trips || []);
  const capitals = log.places.filter((p) => p.k === 'c' && norm(byCode[p.cc]?.cap || '') === norm(p.n));
  const country = (cc: string) => byCode[cc]?.[l] || cc;
  const levels = tr
    ? ['Uğradım', 'Gördüm', 'Gezdim', 'Avucumun içi']
    : ['Passed through', 'Visited', 'Explored', 'Know by heart'];
  const features: [string, number, number?][] = [
    [t('Ülke', 'Countries'), o.n, o.all],
    [t('BM üyesi ülke', 'UN member states'), o.un, o.unAll],
    [t('Kıta', 'Continents'), o.conts.filter((c) => c.v).length, 7],
    [t('Şehir', 'Cities'), o.cities],
    [t('Yer', 'Places'), o.sights],
    [t('Başkent', 'Capitals'), capitals.length],
  ];
  const shares: [string, number, number][] = [
    [t('Ülkeler', 'Countries'), o.n, o.all],
    [t('Gittiğim ülkelerin karalardaki payı', 'Share of world land area'), o.area, o.areaAll],
    [t('Bu ülkelerde yaşayan dünya nüfusu', 'Share of world population'), o.pop, o.popAll],
  ];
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
  const pointLink = (p: Place) => href(p.cc) + '?durak=' + encodeURIComponent(p.id) + '#rota';
  const alphabetical = [...codes].sort((a, b) => country(a).localeCompare(country(b), l));
  return (
    <div className="rp">
      <div className="at-heading">
        <h2>{t('Seyahatname', 'Travelogue')}</h2>
        <a href={root + '#karne'}>
          {t('Klasik görünüm', 'Classic view')}
          <ArrowUpRight size={16} />
        </a>
      </div>
      <JourneyReport log={log} l={l} plans={upcoming} />
      <h3 className="rp-detail-title">{t('Ayrıntılı döküm', 'In detail')}</h3>
      <div className="rp-totals" data-report="summary" aria-label={t('Özet', 'Summary')}>
        {features.map(([key, n, max]) => (
          <div key={key}>
            <b>
              {n}
              {!!max && <small> / {max}</small>}
            </b>
            <span>{key}</span>
          </div>
        ))}
      </div>
      <div className="rp-grid">
        <section data-report="coverage" className="rp-wide">
          <div className="rp-country-head">
            <h3>{t('Ülkeler', 'Countries')}</h3>
            <div className="rp-levels">
              {levels.map((v, i) => (
                <span key={v}>
                  <i data-level={i + 1} />
                  {v} <b>{o.lv[i + 1]}</b>
                </span>
              ))}
            </div>
          </div>
          <ul className="rp-countries">
            {alphabetical.map((cc) => {
              const coverage = log.cache[cc];
              const level = visitLevel(log, cc);
              return (
                <li key={cc}>
                  <a
                    href={region(cc)}
                    data-cc={cc}
                    style={
                      coverage?.[1] > 0
                        ? ({ '--p': Math.round((100 * coverage[0]) / coverage[1]) + '%' } as CSSProperties)
                        : undefined
                    }
                  >
                    <i data-level={level} title={levels[level - 1]} />
                    {flagSet[cc] && (
                      <img
                        className="rp-flag"
                        src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(flagSet[cc])}
                        alt=""
                      />
                    )}
                    <span>{country(cc)}</span>
                    {coverage?.[1] > 0 && (
                      <b>
                        {coverage[0]} / {coverage[1]}
                      </b>
                    )}
                    <ArrowUpRight size={13} aria-hidden />
                  </a>
                </li>
              );
            })}
          </ul>
          <p className="at-note">
            {t(
              'Sayılar gezdiğim il ve eyaletlerin toplam içindeki payını gösterir. Ayrıntılı harita için bir ülke seç.',
              'Counts show regions visited out of the total. Select a country for its regional map.',
            )}
          </p>
        </section>
        <section data-report="share">
          <h3>{t('Dünyadaki payım', 'My share of the world')}</h3>
          {shares.map(([label, n, d]) => (
            <div className="rp-share" key={label}>
              <b>{pct(n, d)}</b>
              <span>
                {label}
                <progress aria-label={label} value={n} max={d || 1} />
              </span>
            </div>
          ))}
          <p className="at-note">
            {t(
              'Kara payı Antarktika hariç ülke yüzölçümlerine, nüfus payı Natural Earth tahminlerine dayanır.',
              'Land area excludes Antarctica. Population figures use Natural Earth estimates.',
            )}
          </p>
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
        <section data-report="continents">
          <h3>{t('Kıtalar', 'Continents')}</h3>
          <div className="rp-continents">
            {o.conts.map((c) => (
              <Meter key={c.k} n={c.v} max={c.all}>
                {continent[c.k][l]}
              </Meter>
            ))}
          </div>
        </section>
        <section data-report="languages">
          <h3>{t('Diller ve paralar', 'Languages & currencies')}</h3>
          <p>
            <strong>{o.lg.length}</strong> {t('resmî dil', 'official languages')} ·{' '}
            <strong>{o.cu.length}</strong> {t('para birimi', 'currencies')}
          </p>
          <div className="rp-tags">
            {o.lg.map(([s, n]) => (
              <span key={s}>
                {s} <b>{n}</b>
              </span>
            ))}
          </div>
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
        </section>
        {o.big && o.small && o.big.c !== o.small.c && (
          <section data-report="areas">
            <h3>{t('En büyük, en küçük', 'Largest and smallest')}</h3>
            <div className="rp-extreme">
              {[o.big, o.small].map(({ c, ar }, i) => (
                <a key={c} href={region(c)}>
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
        <section data-report="plans" id="plan">
          <h3>{t('Seyahat Planım', 'Travel plans')}</h3>
          {upcoming.length === 0 ? (
            <p className="at-note">
              {t('Henüz paylaşılmış bir plan yok.', 'No plans have been shared yet.')}
            </p>
          ) : (
            upcoming.map(({ cc, city, month, note }, i) => (
              <article className="rp-plan" key={i}>
                <div>
                  <a href={codes.includes(cc) ? href(cc) : region(cc)}>
                    {country(cc)} <ArrowUpRight size={15} />
                  </a>
                  {month && (
                    <time dateTime={month}>
                      {new Date(month + '-01T12:00:00Z').toLocaleDateString(l, {
                        month: 'long',
                        year: 'numeric',
                        timeZone: 'UTC',
                      })}
                    </time>
                  )}
                </div>
                {city && <span>{city}</span>}
                {note && <p>{note}</p>}
              </article>
            ))
          )}
          {editor && (
            <a className="rp-edit" href={editor}>
              {t('Planları düzenle', 'Edit plans')} <ArrowUpRight size={15} />
            </a>
          )}
        </section>
        <Destinations log={log} l={l} plans={upcoming} editor={editor} />
      </div>
      <div className="at-heading">
        <h2>{t('Yolculuklar ve fotoğraflar', 'Journeys and photography')}</h2>
      </div>
      <div className="at-metrics">
        <div>
          <b>{located.length}</b>
          {t('Yeri belirlenmiş kare', 'Located frames')}
        </div>
      </div>
      <div className="rp-grid">
        <section>
          <h3>UNESCO · {t('Dünya Mirası', 'World Heritage')}</h3>
          <p className="at-note">
            {t('Kayıtlı duraklarla eşleşen miras alanları', 'Heritage sites matching recorded stops')}
          </p>
          {log.places
            .filter((p) => heritageID[p.n])
            .map((p) => (
              <div className="rp-pair" key={p.id}>
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={'https://whc.unesco.org/en/list/' + heritageID[p.n] + '/'}
                >
                  {placeName(p, l)} ↗
                </a>
                <a href={pointLink(p)}>
                  {country(p.cc)} <MapPin size={14} />
                </a>
              </div>
            ))}
        </section>
        <section>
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
          {!located.length && (
            <p className="at-note">{t('Onaylı durak bekleniyor.', 'No confirmed stops yet.')}</p>
          )}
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
        <Rows label={t('Makineler', 'Cameras')} values={photos.map((f) => f.camera || '')} />
        <Rows label={t('Objektifler', 'Lenses')} values={photos.map((f) => f.lens || '')} />
        <Rows label={t('Ziyaretler', 'Visits')} values={trips.map((t) => country(t.cc))} />
        <Rows label={t('Ulaşım', 'Transport')} values={trips.map((t) => mode[t.mode])} />
        <Rows
          label={t('Yıllara göre seyahat', 'Trips by year')}
          values={trips.map((t) => t.start.slice(0, 4))}
        />
      </div>
    </div>
  );
}
