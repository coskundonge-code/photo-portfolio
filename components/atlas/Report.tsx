import { useMemo, type ReactNode } from 'react';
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
  days,
  heritageID,
  href,
  norm,
  placeName,
  root,
} from '@/lib/atlas/model';
import { travelStats, degrees } from '@/lib/atlas/statistics';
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
export default function Report({ log, book, l }: { log: Log; book: Book; l: Lang }) {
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
  const km = trips.reduce((a, t) => a + (t.km || 0), 0);
  const capitals = log.places.filter((p) => p.k === 'c' && norm(byCode[p.cc]?.cap || '') === norm(p.n));
  const country = (cc: string) => byCode[cc]?.[l] || cc;
  const levels = tr
    ? ['Uğradım', 'Gördüm', 'Gezdim', 'Avucumun içi']
    : ['Passed through', 'Visited', 'Explored', 'Know by heart'];
  const features: [string, number, number?][] = [
    [t('Ülke ve bölge', 'Countries & territories'), o.n, o.all],
    [t('BM üyesi ülke', 'UN member states'), o.un, o.unAll],
    [t('Kıta', 'Continents'), o.conts.filter((c) => c.v).length, 7],
    [t('Şehir', 'Cities'), o.cities],
    [t('Yer', 'Places'), o.sights],
    [t('Başkent', 'Capitals'), capitals.length],
  ];
  const shares: [string, number, number][] = [
    [t('Ülkeler ve bölgeler', 'Countries & territories'), o.n, o.all],
    [t('Gittiğim ülkelerin karalardaki payı', 'Share of world land area'), o.area, o.areaAll],
    [t('Bu ülkelerde yaşayan dünya nüfusu', 'Share of world population'), o.pop, o.popAll],
  ];
  const extremes: [string, Place | undefined][] = [
    [t('En kuzey', 'North'), o.north],
    [t('En güney', 'South'), o.south],
    [t('En doğu', 'East'), o.east],
    [t('En batı', 'West'), o.west],
  ];
  const missing = o.az.filter((x) => !x[1]).map((x) => x[0]);
  const mode = {
    air: t('Uçak', 'Air'),
    road: t('Kara', 'Road'),
    sea: t('Deniz', 'Sea'),
    walk: t('Yürüyüş', 'Walking'),
    mixed: t('Karma', 'Mixed'),
  };
  const pointLink = (p: Place) => href(p.cc) + '?durak=' + encodeURIComponent(p.id) + '#rota';
  const visit = (cc: string, c: number[]) => (
    <a key={cc} href={region(cc)}>
      <Meter n={c[0]} max={c[1]}>
        {country(cc)} ↗
      </Meter>
    </a>
  );
  return (
    <div className="rp">
      <div className="at-heading">
        <h2>{t('Seyahat karnem', 'My travel statistics')}</h2>
        <a href={root + '#karne'}>
          {t('Klasik görünüm', 'Classic view')}
          <ArrowUpRight size={16} />
        </a>
      </div>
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
          {o.conts.map((c) => (
            <Meter key={c.k} n={c.v} max={c.all}>
              {continent[c.k][l]}
            </Meter>
          ))}
        </section>
        <section data-report="coverage">
          <h3>{t('Tanışıklık', 'Familiarity')}</h3>
          <div className="rp-levels">
            {levels.map((v, i) => (
              <span key={v}>
                <i />
                {v} <b>{o.lv[i + 1]}</b>
              </span>
            ))}
          </div>
          {o.cov.slice(0, 7).map((x) => visit(x.cc, x.c))}
          {o.cov.length > 7 && (
            <details>
              <summary>
                {t('Tüm bölge oranlarını gör', 'All regional ratios')} · {o.cov.length}
              </summary>
              {o.cov.slice(7).map((x) => visit(x.cc, x.c))}
            </details>
          )}
          <p className="at-note">
            {t(
              'Düzeyler ziyaret edilen il ve eyalet oranına veya elle yapılan seçime göre belirlenir. Ülke adına dokunarak bölge haritasını açabilirsin.',
              'Levels reflect regional coverage or a manual selection. Choose a country to see its regions.',
            )}
          </p>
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
        <section data-report="alphabet">
          <h3>{t('A’dan Z’ye', 'From A to Z')}</h3>
          <p>
            {t('Türkçe ülke adlarındaki baş harfler', 'Initials of country names in Turkish')} ·{' '}
            <b>{o.az.length - missing.length}/29</b>
          </p>
          <div className="rp-letters">
            {o.az.map(([v, on]) => (
              <span key={v} data-done={on}>
                {v}
              </span>
            ))}
          </div>
          <p className="at-note">
            {t('Eksik harfler', 'Remaining letters')} · {missing.join(', ')}.{' '}
            {t('Türkçede Ğ ile başlayan ülke yok.', 'No country name starts with Ğ in Turkish.')}
          </p>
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
        <section data-report="next">
          <h3>{t('Sıradaki eşik', 'Next milestone')}</h3>
          <div className="rp-share">
            <b>{o.next}</b>
            <span>
              {o.next - o.n} {t('ülke daha', 'more countries')} · {pct(o.next, o.all)}
              <progress aria-label={t('Eşik', 'Milestone')} value={o.n} max={o.next} />
            </span>
          </div>
        </section>
        <section data-report="neighbours" className="rp-wide">
          <h3>
            {t('Kapı komşuları', 'Neighbours')} · {o.nb.length}
          </h3>
          <p className="at-note">
            {t(
              'Henüz gitmediğim komşular. Çarpan, ziyaret ettiğim kaç ülkeye sınırları olduğunu gösterir.',
              'Unvisited neighbours. Each multiplier counts borders with countries visited.',
            )}
          </p>
          <div className="rp-tags">
            {o.nb.map(([cc, n]) => (
              <a href={region(cc)} key={cc}>
                {country(cc)}
                {n > 1 && <b> ×{n}</b>}
              </a>
            ))}
          </div>
        </section>
      </div>
      <div className="at-heading">
        <h2>{t('Yolculuklar ve fotoğraflar', 'Journeys and photography')}</h2>
      </div>
      <div className="at-metrics">
        {[
          [located.length, t('Yeri belirlenmiş kare', 'Located frames')],
          [trips.length || '—', t('Tarihli gezi', 'Dated trips')],
          [days(trips) || '—', t('Seyahatte geçen gün', 'Days on the road')],
          [km ? num(km) + ' km' : '—', t('Kayıtlı mesafe', 'Recorded distance')],
        ].map(([n, label]) => (
          <div key={label}>
            <b>{n}</b>
            {label}
          </div>
        ))}
      </div>
      <p className="at-note">
        {t(
          'Çizgiler, kayıtlı tarih veya mesafe bulunmadığını gösterir.',
          'Dashes indicate missing dates or distances.',
        )}
      </p>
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
