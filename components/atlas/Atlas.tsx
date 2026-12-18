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
  History,
  MapPin,
  Play,
  Pause,
} from 'lucide-react';
import { useLanguage } from '@/lib/language';
import {
  Book,
  Log,
  localVisitPreview,
  byCode,
  ccList,
  continent,
  href,
  atlas,
  root,
  order,
  cover,
  picture,
  placeName,
  norm,
  stops,
  portfolio,
  certified,
  tags,
  world,
  orderedStops,
} from '@/lib/atlas/model';
import MapView from './Map';
import Country, { Album } from './Country';
import './atlas.css';
import { TravelNav, groups, useOwnerMenu } from './TravelNav';
import Report from './Report';
import type { PublicPlan } from '@/lib/atlas/plans';
import PhotoFilm from './PhotoFilm';

type Props = { cc?: string; book: Book; log: Log; local?: boolean; plans: PublicPlan[] };
export function useLang() {
  const { language } = useLanguage();
  const [mounted, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return mounted ? language : 'tr';
}

export default function Atlas({ cc, book, log, local, plans }: Props) {
  const [visits, setVisits] = useState<Log>();
  if (local && visits) log = visits;
  const l = useLang(),
    tr = l === 'tr';
  const [tab, view] = useState(0),
    [q, search] = useState(''),
    [filter, region] = useState(''),
    [tag, category] = useState(''),
    [popup, show] = useState(false);
  const owner = useOwnerMenu(),
    [scope, setScope] = useState(false),
    [draft, loadDraft] = useState<Book>();
  const [year, chooseYear] = useState(''),
    [auto, roll] = useState(false),
    [all, setAll] = useState(false);
  useEffect(() => {
    if (cc) return;
    const follow = () => {
      const target = ['#plan', '#gidilmedik'].includes(location.hash) ? location.hash.slice(1) : '';
      const n = target ? 3 : groups.findIndex((s) => '#' + s === location.hash);
      view(Math.max(0, n));
      setScope(false);
      roll(false);
      chooseYear('');
      if (target) {
        requestAnimationFrame(() => document.getElementById(target)?.scrollIntoView());
      } else if (n >= 0) window.scrollTo({ top: 0, behavior: 'instant' });
    };
    follow();
    window.addEventListener('hashchange', follow);
    window.addEventListener('popstate', follow);
    return () => {
      window.removeEventListener('hashchange', follow);
      window.removeEventListener('popstate', follow);
    };
  }, [cc]);
  useEffect(() => {
    if (local) {
      const lang = new URLSearchParams(location.search).get('dil');
      if (lang === 'tr' || lang === 'en') useLanguage.getState().setLanguage(lang);
      else if (!localStorage.getItem('language-storage')) useLanguage.getState().setLanguage('tr');
      try {
        setVisits(localVisitPreview());
        const p = localStorage.getItem('atlas-local-public');
        if (p) loadDraft(JSON.parse(p));
      } catch {}
    }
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
        <div className="at-country-choice" key={c}>
          <a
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
          </a>
          {!popup && codes.includes(c) && (
            <a
              className="at-regional-icon"
              href={root + '#ulke-' + c.toLowerCase()}
              title={tr ? 'Bölge haritası' : 'Regional map'}
              aria-label={byCode[c][l] + (tr ? ' bölge haritası' : ' regional map')}
            >
              <MapPin size={17} />
            </a>
          )}
        </div>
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
    setScope(false);
    roll(false);
    chooseYear('');
    category('');
    const hash = i ? '#' + groups[i] : '';
    if (location.hash !== hash) history.pushState(null, '', location.pathname + location.search + hash);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  return (
    <main className="at" lang={l}>
      <TravelNav active={cc ? 'countries' : groups[tab]} l={l} owner={owner} jump={cc ? undefined : jump}>
        {!cc && tab === 0 && years.length > 0 ? (
          <button
            className="at-time"
            aria-expanded={scope}
            aria-label={tr ? 'Zaman çizelgesi' : 'Timeline'}
            title={tr ? 'Zaman çizelgesi' : 'Timeline'}
            onClick={() => {
              setScope(!scope);
              chooseYear('');
              roll(false);
            }}
          >
            <History size={17} />
            <span>{tr ? 'Zaman çizelgesi' : 'Timeline'}</span>
          </button>
        ) : cc ? (
          <a href={root + '#ulke-' + cc.toLowerCase()} aria-label={tr ? 'Bölge haritası' : 'Regional map'}>
            <MapPin size={16} />
            <span>{tr ? 'Bölge haritası' : 'Regional map'}</span>
          </a>
        ) : undefined}
      </TravelNav>
      {cc ? (
        <Country {...{ cc, book, log, l }} />
      ) : (
        <>
          {tab === 0 && (
            <>
              {scope && (
                <div className="at-wrap">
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
                          new Set([
                            ...frames.filter((f) => f.date).map((f) => f.cc!),
                            ...trips.map((t) => t.cc),
                          ]),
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
                </div>
              )}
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
                        [codes.length, tr ? 'Ülke' : 'Countries'],
                        [log.places.filter((p) => p.k === 'c').length, tr ? 'Şehir' : 'Cities'],
                        [log.places.filter((p) => p.k !== 'c').length, tr ? 'Yer' : 'Places'],
                      ].map(([n, t], i) => (
                        <button key={t} onClick={() => jump(i === 0 ? 1 : 3)}>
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
            </>
          )}
          <div className="at-wrap at-results">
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
                <Album
                  frames={frames.filter((f) => !['web-13', 'web-71'].includes(f.id)).slice(0, 6)}
                  l={l}
                />
              </>
            )}
            {tab === 1 && (
              <section>
                <div className="at-heading">
                  <h2>
                    {tr ? 'Yolculuklar' : 'Journeys'} <sup>{hits.length}</sup>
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
                <p className="at-note">
                  {tr
                    ? 'Ülke adına dokunarak geziye, sağdaki harita simgesinden bölge ayrıntılarına ulaşabilirsin.'
                    : 'Open a journey by country, or use the map icon for the regional view.'}
                </p>
                {grid()}
              </section>
            )}
            {tab === 2 && (
              <>
                <div className="at-heading">
                  <h2>
                    {tr ? 'Fotoğraf albümü' : 'Photo album'} <sup>{photos.length}</sup>
                  </h2>
                  <PhotoFilm
                    frames={photos}
                    l={l}
                    title={tr ? 'Fotoğraf seçkisi' : 'Selected photographs'}
                    label={tr ? 'Seçkiyi oynat' : 'Play selection'}
                  />
                  {owner && <a href={root + '#album'}>{tr ? 'Cihaz albümüm' : 'On this device'} ↗</a>}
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
            {tab === 3 && <Report log={log} book={book} l={l} local={local} owner={owner} plans={plans} />}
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
        <Link href={root + '#harita'}>{tr ? 'Haritam' : 'My map'} ↗</Link>
        {local && <Link href={root + '/atolye'}>{tr ? 'Yerel atölye' : 'Local studio'} ↗</Link>}
        {owner && !local && <Link href="/admin/seyir-defteri">Yönetim ↗</Link>}
        <small>Natural Earth · GeoNames · NASA Blue Marble</small>
      </footer>
    </main>
  );
}
