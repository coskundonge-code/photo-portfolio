'use client';
import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import {
  ArrowUpRight,
  ArrowRight,
  Search,
  X,
  ChevronRight,
  Compass,
  Camera,
  Globe2,
  MapPinned,
  BarChart3,
  MapPin,
  Play,
  Pause,
} from 'lucide-react';
import { useLanguage } from '@/lib/language';
import {
  Book,
  Lang,
  Log,
  Place,
  byCode,
  ccList,
  continent,
  href,
  atlas,
  root,
  order,
  word,
  cover,
  picture,
  placeName,
  norm,
  stops,
  portfolio,
  certified,
  days,
  distance,
  tags,
  world,
  orderedStops,
  heritageID,
} from '@/lib/atlas/model';
import MapView from './Map';
import Country, { Album } from './Country';
import './atlas.css';

type Props = { cc?: string; book: Book; log: Log; local?: boolean };
export function useLang() {
  const { language } = useLanguage();
  const [mounted, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return mounted ? language : 'tr';
}

const groups = ['trips', 'countries', 'album', 'stats'] as const;
const nav = [
  word('Yolculuklar', 'Journeys'),
  word('Ülkeler', 'Countries'),
  word('Fotoğraflar', 'Photographs'),
  word('Karne', 'Statistics'),
];
export default function Atlas({ cc, book, log, local }: Props) {
  const l = useLang(),
    tr = l === 'tr';
  const [tab, view] = useState(0),
    [q, search] = useState(''),
    [filter, region] = useState(''),
    [tag, category] = useState(''),
    [popup, show] = useState(false);
  const [owner, setOwner] = useState(false),
    [scope, setScope] = useState(false),
    [draft, loadDraft] = useState<Book>();
  const [year, chooseYear] = useState(''),
    [auto, roll] = useState(false),
    [all, setAll] = useState(false);
  const results = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const follow = () => {
      const n = groups.findIndex((s) => '#' + s === location.hash);
      view(Math.max(0, n));
      if (n >= 0) results.current?.scrollIntoView({ behavior: 'instant' });
    };
    follow();
    window.addEventListener('hashchange', follow);
    setOwner(localStorage.getItem('adminAuth') === 'true');
    if (local) {
      const lang = new URLSearchParams(location.search).get('dil');
      if (lang === 'tr' || lang === 'en') useLanguage.getState().setLanguage(lang);
      else if (!localStorage.getItem('language-storage')) useLanguage.getState().setLanguage('tr');
      try {
        const p = localStorage.getItem('atlas-local-public');
        if (p) loadDraft(JSON.parse(p));
      } catch {}
    }
    return () => window.removeEventListener('hashchange', follow);
  }, [local]);
  if (draft) book = { ...book, ...draft };
  const codes = ccList(log),
    query = norm(q.trim());
  const chapters = [...order, ...Object.keys(book).filter((x) => !order.includes(x))].filter(
    (c) => codes.includes(c) && book[c],
  );
  const frames = certified(book, log);
  const selections = local
    ? Array.from(
        new Map(
          [...portfolio, ...chapters.flatMap((c) => book[c].frames.filter((f) => !f.sample))].map((f) => [
            f.id,
            f,
          ]),
        ).values(),
      )
    : frames;
  const photos = selections.filter((p) => !tag || p.tag === tag);
  const hits = (all ? world.map((c) => c.c) : codes)
    .filter((c) => !filter || byCode[c].k === filter)
    .map((c) => {
      const ps = stops(log, c);
      const match = ps.filter((p) => norm(p.n + ' ' + placeName(p, 'en')).includes(query));
      const a = byCode[c];
      const ok = norm([a.tr, a.en, a.c, a.al, a.cap].join(' ')).includes(query);
      return { c, ps, match: query ? match : [], ok: ok || !!match.length };
    })
    .filter((x) => x.ok)
    .sort((a, b) => byCode[a.c][l].localeCompare(byCode[b.c][l], l));
  const trips = chapters.flatMap((c) => book[c].trips);
  const years = Array.from(
    new Set(
      [...frames.map((x) => x.date?.slice(0, 4)), ...trips.map((t) => t.start.slice(0, 4))].filter(
        (n): n is string => !!n,
      ),
    ),
  ).sort();
  const yearCountries = year
    ? Array.from(
        new Set([
          ...frames.filter((x) => x.date?.startsWith(year)).map((x) => x.cc!),
          ...trips.filter((t) => t.start.startsWith(year)).map((t) => t.cc),
        ]),
      )
    : undefined;
  useEffect(() => {
    if (auto) {
      const i = years.indexOf(year),
        t = window.setTimeout(() => {
          if (i === years.length - 1) {
            roll(false);
            chooseYear('');
          } else chooseYear(years[i + 1]);
        }, 2200);
      return () => clearTimeout(t);
    }
  }, [auto, year, years.join(',')]);
  const grid = (limit?: number) => (
    <div className="at-directory">
      {hits.slice(0, limit).map(({ c, ps, match }) => (
        <Link
          key={c}
          href={
            codes.includes(c)
              ? href(c) + (match.length === 1 ? '?durak=' + encodeURIComponent(match[0].id) + '#rota' : '')
              : root + '#ulke-' + c.toLowerCase()
          }
        >
          <span className="at-code">{c}</span>
          <span>
            <strong>{byCode[c][l]}</strong>
            <small>
              {match.length
                ? match.map((p) => placeName(p, l)).join(' · ')
                : [
                    continent[byCode[c].k][l],
                    ps.length
                      ? ps.length + ' ' + (tr ? 'durak' : ps.length === 1 ? 'stop' : 'stops')
                      : tr
                        ? 'Henüz gidilmedi'
                        : 'Not visited',
                  ].join(' · ')}
            </small>
          </span>
          <ChevronRight size={16} />
        </Link>
      ))}
      {!hits.length && <p>{tr ? 'Eşleşen yer bulunamadı.' : 'No matching places.'}</p>}
    </div>
  );
  const field = (
    <div className="at-input">
      <Search size={19} />
      <input
        aria-label={tr ? 'Yer ara' : 'Search places'}
        type="search"
        value={q}
        onChange={(e) => search(e.target.value)}
        placeholder={tr ? 'Ülke, şehir veya yer ara' : 'Find a country, city or place'}
        autoFocus={popup}
        onKeyDown={(e) => {
          if (e.key === 'Enter')
            e.currentTarget.closest('section')?.querySelector<HTMLAnchorElement>('.at-directory a')?.click();
        }}
      />
    </div>
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const jump = (i: number) => {
    search('');
    region('');
    setAll(false);
    view(i);
    history.replaceState(history.state, '', location.pathname + location.search + '#' + groups[i]);
    results.current?.scrollIntoView();
  };
  return (
    <main className="at" lang={l}>
      {cc ? (
        <Country {...{ cc, book, log, l }} />
      ) : (
        <>
          <section className="at-hero">
            <div className="at-wrap at-stage">
              <div className="at-intro">
                <div className="at-micro">
                  <Compass strokeWidth={1.25} size={23} />
                  <i />
                  {tr ? 'Fotoğraf atlası' : 'Photography atlas'}
                </div>
                <h1>
                  {tr ? 'Seyir' : 'Travel'} <em>{tr ? 'Defteri' : 'Log'}</em>
                </h1>
                <div className="at-counts">
                  {[
                    [codes.length, tr ? 'Ülke ve bölge' : 'Countries & territories'],
                    [log.places.filter((p) => p.k === 'c').length, tr ? 'Şehir' : 'Cities'],
                    [log.places.filter((p) => p.k !== 'c').length, tr ? 'Yer' : 'Places'],
                  ].map(([n, t]) => (
                    <button
                      key={t}
                      onClick={() => jump(t === (tr ? 'Ülke ve bölge' : 'Countries & territories') ? 1 : 3)}
                    >
                      <b>{n}</b>
                      {t}
                    </button>
                  ))}
                </div>
                <button
                  className="at-search"
                  onClick={() => {
                    region('');
                    setAll(false);
                    search('');
                    show(true);
                    dialog.current?.showModal();
                  }}
                >
                  <Search size={18} />
                  {tr ? 'Ülke, şehir veya yer ara' : 'Find a country, city or place'}
                  <ArrowRight size={17} />
                </button>
              </div>
              <MapView {...{ log, book, l, year }} years={yearCountries} />
            </div>
          </section>
          <div ref={results} className="at-wrap at-results">
            <div className="at-tabs">
              {nav.map((name, i) => {
                const I = [MapPinned, Globe2, Camera, BarChart3][i];
                return (
                  <button type="button" aria-pressed={tab === i} onClick={() => jump(i)} key={i}>
                    <I size={17} />
                    {name[l]}
                  </button>
                );
              })}
              {years.length > 0 && (
                <button
                  className="at-time"
                  aria-expanded={scope}
                  onClick={() => {
                    setScope(!scope);
                    chooseYear('');
                    roll(false);
                  }}
                >
                  <span>◷</span>
                  {tr ? 'Zaman çizelgesi' : 'Timeline'}
                </button>
              )}
            </div>
            {scope && (
              <section className="at-line">
                <div className="at-filters">
                  <button
                    aria-label={tr ? 'Yılları oynat' : 'Play years'}
                    onClick={() => {
                      if (!auto) {
                        chooseYear(years[0]);
                        window.scrollTo({ top: 0 });
                      }
                      roll(!auto);
                    }}
                  >
                    {auto ? <Pause size={16} /> : <Play size={16} />}
                  </button>
                  {['', ...years].map((y) => (
                    <button
                      key={y}
                      aria-pressed={year === y}
                      onClick={() => {
                        roll(false);
                        chooseYear(y);
                        if (y) window.scrollTo({ top: 0 });
                      }}
                    >
                      {y || (tr ? 'Tümü' : 'All')}
                    </button>
                  ))}
                </div>
                <div>
                  {(
                    yearCountries ||
                    Array.from(
                      new Set([...frames.filter((f) => f.date).map((f) => f.cc!), ...trips.map((t) => t.cc)]),
                    )
                  ).map((c) => (
                    <Link key={c} href={href(c)}>
                      {byCode[c]?.[l]} ↗{' '}
                    </Link>
                  ))}
                  <small>
                    {tr ? 'Yalnız tarihli çekimler ve geziler.' : 'Includes only dated photos and trips.'}
                  </small>
                </div>
              </section>
            )}
            {tab === 0 && (
              <>
                <div className="at-heading">
                  <h2>{tr ? 'Seçili yolculuklar' : 'Selected journeys'}</h2>
                  <button onClick={() => jump(1)}>
                    {tr ? 'Tüm ülkeler' : 'All countries'}
                    <ArrowUpRight size={17} />
                  </button>
                </div>
                <div className="at-cards">
                  {chapters.slice(0, 3).map((c, i) => {
                    const ph = cover(book[c]);
                    return (
                      <Link key={c} className="at-card" href={href(c)}>
                        {ph && (
                          <img
                            src={picture(ph.url, 900)}
                            alt={ph[l]}
                            style={{ objectPosition: c === 'TR' ? '50% 35%' : 'center' }}
                          />
                        )}
                        <div className="at-label">
                          <span>0{i + 1}</span>
                          <span>
                            {c === 'TR'
                              ? tr
                                ? 'Avrupa ve Asya'
                                : 'Europe and Asia'
                              : continent[byCode[c].k][l]}
                          </span>
                          {ph?.sample ? (
                            <span>{tr ? 'Temsili' : 'Sample'}</span>
                          ) : (
                            ph && !ph.verified && <span>{tr ? 'Konum adayı' : 'Provisional'}</span>
                          )}
                        </div>
                        <div className="at-cardtitle">
                          <h3>{byCode[c][l]}</h3>
                          <small>
                            <MapPin size={14} />
                            {orderedStops(log, c)
                              .slice(0, 3)
                              .map((p) => placeName(p, l))
                              .join(' · ')}
                          </small>
                        </div>
                        <div className="at-round">
                          <ArrowUpRight size={22} />
                        </div>
                      </Link>
                    );
                  })}
                </div>
                <div className="at-heading">
                  <h2>{tr ? 'Karelerden seçkiler' : 'Selected frames'}</h2>
                  <button
                    onClick={() => {
                      category('');
                      jump(2);
                    }}
                  >
                    {tr ? 'Tüm fotoğraflar' : 'All photographs'}
                    <ArrowUpRight size={17} />
                  </button>
                </div>
                <Album frames={frames.filter((f) => !['web-13', 'web-71'].includes(f.id)).slice(0, 6)} l={l} />
              </>
            )}
            {tab === 1 && (
              <section>
                <div className="at-heading">
                  <h2>
                    {nav[1][l]} <sup>{hits.length}</sup>
                  </h2>
                  {field}
                </div>
                <div className="at-filters">
                  <button aria-pressed={!all} onClick={() => setAll(false)}>
                    {tr ? 'Gittiklerim' : 'Visited'} · {codes.length}
                  </button>
                  <button aria-pressed={all} onClick={() => setAll(true)}>
                    {tr ? 'Tümü' : 'All'} · {world.length}
                  </button>
                  <select
                    aria-label={tr ? 'Kıta' : 'Continent'}
                    value={filter}
                    onChange={(e) => region(e.target.value)}
                  >
                    <option value="">{tr ? 'Tüm kıtalar' : 'All continents'}</option>
                    {Object.keys(continent).map((k) => (
                      <option value={k} key={k}>
                        {continent[k][l]}
                      </option>
                    ))}
                  </select>
                </div>
                {grid()}
              </section>
            )}
            {tab === 2 && (
              <>
                <div className="at-heading">
                  <h2>
                    {tr ? 'Fotoğraf albümü' : 'Photo album'} <sup>{photos.length}</sup>
                  </h2>
                </div>
                <div className="at-filters">
                  {['', ...Array.from(new Set(selections.map((p) => p.tag)))].map((k) => (
                    <button key={k} aria-pressed={tag === k} onClick={() => category(k)}>
                      {tags[k]?.[l] || (tr ? 'Tümü' : 'All')}
                    </button>
                  ))}
                </div>
                {local && (
                  <p className="at-note">
                    {tr
                      ? 'Önizleme seçkisi · Konumu belirsiz kareler haritada işaretlenmez.'
                      : 'Preview selection · Unconfirmed locations have no map pin.'}
                  </p>
                )}
                <Album frames={photos} l={l} />
              </>
            )}
            {tab === 3 && <Summary log={log} book={book} l={l} />}
          </div>
          <dialog
            ref={dialog}
            className="at-dialog at-finder"
            onClose={() => {
              show(false);
              search('');
            }}
            onClick={(e) => {
              if (e.target === dialog.current) dialog.current?.close();
            }}
          >
            {popup && (
              <section>
                <div className="at-heading">
                  <h2>{tr ? 'Yer ara' : 'Search places'}</h2>
                  <button aria-label={tr ? 'Kapat' : 'Close'} onClick={() => dialog.current?.close()}>
                    <X />
                  </button>
                </div>
                {field}
                {grid()}
              </section>
            )}
          </dialog>
        </>
      )}
      <footer className="at-wrap at-foot">
        <Link href={atlas}>
          <Compass size={18} /> Coşkun Dönge · {tr ? 'Seyir Defteri' : 'Travel Log'}
        </Link>
        <Link href={root + '#harita'}>{tr ? 'Klasik harita' : 'Classic map'} ↗</Link>
        {local && <Link href={root + '/atolye'}>{tr ? 'Yerel atölye' : 'Local studio'} ↗</Link>}
        {owner && !local && <Link href="/admin/seyir-defteri">Yönetim ↗</Link>}
        <small>Natural Earth · GeoNames · NASA Blue Marble</small>
      </footer>
    </main>
  );
}

function Summary({ log, book, l }: { log: Log; book: Book; l: Lang }) {
  const tr = l === 'tr',
    codes = ccList(log),
    photos = certified(book, log),
    trips = codes.flatMap((cc) => book[cc]?.trips || []);
  const km = trips.filter((t) => t.km != null).reduce((s, t) => s + t.km!, 0);
  const counts = (list: string[]) =>
    Object.entries(
      list.reduce<Record<string, number>>((o, k) => {
        o[k] = (o[k] || 0) + 1;
        return o;
      }, {}),
    ).sort((a, b) => b[1] - a[1]);
  const uniqueC = Array.from(new Set(codes.map((c) => byCode[c].k)));
  const extreme = [...log.places].sort((a, b) => distance(log.owner.home, b) - distance(log.owner.home, a))[0];
  const first = photos.filter((p) => p.point && p.verified);
  const metrics = [
    [codes.length + '/' + world.length, tr ? 'Ülke ve bölge' : 'Countries & territories'],
    [codes.filter((c) => byCode[c].un).length + '/193', tr ? 'BM üyesi ülke' : 'UN member states'],
    [uniqueC.length + '/7', tr ? 'Kıta' : 'Continents'],
    [Math.round((100 * codes.length) / world.length) + '%', tr ? 'Listedeki pay' : 'Of the list'],
    [
      log.places.filter((p) => p.k === 'c' && norm(byCode[p.cc]?.cap || '') === norm(p.n)).length,
      tr ? 'Başkent' : 'Capitals',
    ],
    [first.length, tr ? 'Yeri belirlenmiş kare' : 'Located frames'],
    [trips.length || '—', tr ? 'Tarihli gezi' : 'Dated trips'],
    [days(trips) || '—', tr ? 'Seyahatte geçen gün' : 'Days on the road'],
    [km ? km.toLocaleString(l) + ' km' : '—', tr ? 'Kayıtlı mesafe' : 'Recorded distance'],
  ];
  const lists: [string, string[]][] = [
    [tr ? 'Ziyaretler' : 'Visits', trips.map((t) => byCode[t.cc][l])],
    [
      tr ? 'Çekim yerleri' : 'Photo locations',
      first
        .map((f) => log.places.find((p) => p.id === f.point))
        .filter((p): p is Place => !!p)
        .map((p) => placeName(p, l)),
    ],
    [tr ? 'Makineler' : 'Cameras', photos.map((f) => f.camera || '').filter(Boolean)],
    [tr ? 'Objektifler' : 'Lenses', photos.map((f) => f.lens || '').filter(Boolean)],
    [
      tr ? 'Ulaşım' : 'Transport',
      trips.map((t) =>
        tr ? { air: 'Hava', road: 'Kara', sea: 'Deniz', walk: 'Yaya', mixed: 'Karma' }[t.mode] : t.mode,
      ),
    ],
    [tr ? 'Yıllara göre seyahat' : 'Trips by year', trips.map((t) => t.start.slice(0, 4))],
  ];
  return (
    <>
      <div className="at-heading">
        <h2>{tr ? 'Seyahat karnesi' : 'Travel statistics'}</h2>
        <a href={root + '#karne'}>{tr ? 'Ayrıntılı karne' : 'Detailed statistics'} ↗</a>
      </div>
      <div className="at-metrics">
        {metrics.map(([n, label]) => (
          <div key={label}>
            <b>{n}</b>
            {label}
          </div>
        ))}
      </div>
      <div className="at-summary">
        <section>
          <h3>{tr ? 'Kıtalar' : 'Continents'}</h3>
          {Object.keys(continent).map((k) => {
            const done = codes.filter((c) => byCode[c].k === k).length,
              total = world.filter((c) => c.k === k).length;
            return (
              <div key={k}>
                <span>{continent[k][l]}</span>
                <progress value={done} max={total} />
                {done}/{total}
              </div>
            );
          })}
        </section>
        <section>
          <h3>{tr ? 'Yol taşları' : 'Milestones'}</h3>
          <div>
            <Globe2 size={18} />
            {uniqueC.length} {tr ? 'kıta' : 'continents'}
          </div>
          {extreme && (
            <div>
              <MapPin size={18} />
              {tr ? 'Evden en uzak' : 'Farthest from home'} · {placeName(extreme, l)} ·{' '}
              {distance(log.owner.home, extreme).toLocaleString(l)} km
            </div>
          )}
          {first.length > 0 && (
            <div>
              <Camera size={18} />
              {first.length} {tr ? 'haritalanmış kare' : 'mapped photographs'}
            </div>
          )}
        </section>
        <section>
          <h3>UNESCO · {tr ? 'Dünya Mirası' : 'World Heritage'}</h3>
          <p className="at-note">
            {tr ? 'Kayıtlı duraklarla eşleşen miras alanları' : 'Heritage sites matching recorded stops'}
          </p>
          {log.places
            .filter((p) => heritageID[p.n])
            .map((p) => (
              <div key={p.id}>
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={'https://whc.unesco.org/en/list/' + heritageID[p.n] + '/'}
                >
                  {placeName(p, l)} ↗
                </a>
                <b>{byCode[p.cc][l]}</b>
              </div>
            ))}
        </section>
        {lists.map(
          ([label, values]) =>
            values.length > 0 && (
              <section key={label}>
                <h3>{label}</h3>
                {counts(values)
                  .slice(0, 6)
                  .map(([k, v]) => (
                    <div key={k}>
                      {k}
                      <b>{v}</b>
                    </div>
                  ))}
              </section>
            ),
        )}
      </div>
      <p className="at-note">
        {tr
          ? 'Boş alanlar için kesin tarih veya mesafe kaydı yok.'
          : 'Dashes mark missing date or distance records.'}
      </p>
    </>
  );
}
