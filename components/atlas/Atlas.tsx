'use client';
import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { ArrowUpRight, ArrowRight, Search, X, ChevronRight, Compass, History, MapPin, Play, Pause, Share2 } from 'lucide-react';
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
  placeName,
  norm,
  stops,
  portfolio,
  certified,
  tags,
  orderedStops,
} from '@/lib/atlas/model';
import MapView from './Map';
import Country, { Album } from './Country';
import './atlas.css';
import { TravelNav, groups, hashes, tabOf, useOwnerMenu } from './TravelNav';
import Report, { PhotoFacts } from './Report';
import PlanPage from './PlanPage';
import Heritage from './Heritage';
import ShareDialog from '@/components/journey/ShareDialog';
import type { PublicPlan } from '@/lib/atlas/plans';
import type { Marks } from '@/lib/atlas/heritage';
import { countryPhoto, localCoverKey, localCoverSet, noCovers, type Covers, type StockSet } from '@/lib/atlas/covers';
import PhotoFilm from './PhotoFilm';

type Props = {
  cc?: string;
  book: Book;
  log: Log;
  local?: boolean;
  plans: PublicPlan[];
  marks?: Marks;
  covers?: Covers;
  stock?: StockSet;
};
export function useLang() {
  return useLanguage((s) => s.language);
}

export default function Atlas({ cc, book, log, local, plans, marks, covers = noCovers, stock }: Props) {
  const [visits, setVisits] = useState<Log>();
  if (local && visits) log = visits;
  // Yerel atölyede fotoğraf seçimleri bu tarayıcıda durur; canlı sitede sunucudan gelir.
  const [picked, setPicked] = useState<Covers>();
  useEffect(() => {
    if (!local) return;
    const read = () => {
      try {
        const parsed = localCoverSet.safeParse(JSON.parse(localStorage.getItem(localCoverKey) || '{}'));
        setPicked(parsed.success ? parsed.data : noCovers);
      } catch {
        setPicked(noCovers);
      }
    };
    read();
    window.addEventListener('storage', read);
    return () => window.removeEventListener('storage', read);
  }, [local]);
  if (picked) covers = picked;
  const l = useLang(),
    tr = l === 'tr';
  const [tab, view] = useState(0),
    [q, search] = useState(''),
    [tag, category] = useState(''),
    [popup, show] = useState(false),
    [sharing, share] = useState(false);
  const owner = useOwnerMenu(),
    [scope, setScope] = useState(false),
    [draft, loadDraft] = useState<Book>();
  const [year, chooseYear] = useState(''),
    [auto, roll] = useState(false);
  useEffect(() => {
    if (cc) return;
    const follow = () => {
      const n = tabOf(location.hash);
      view(n);
      setScope(false);
      roll(false);
      chooseYear('');
      // Eski "gidilmedik ülkeler" bağlantısı Seyahat Planı sekmesinde o bölüme iner.
      if (location.hash === '#gidilmedik')
        requestAnimationFrame(() => document.getElementById('gidilmedik')?.scrollIntoView());
      else window.scrollTo({ top: 0, behavior: 'instant' });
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
  const hits = codes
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
  const grid = () => (
    <div className="at-directory">
      {hits.map(({ c, ps, match }) => (
        <div className="at-country-choice" key={c}>
          <a href={href(c) + (match.length === 1 ? '?durak=' + encodeURIComponent(match[0].id) + '#rota' : '')}>
            <span className="at-code">{c}</span>
            <span>
              <strong>{byCode[c][l]}</strong>
              <small>
                {match.length
                  ? match.map((p) => placeName(p, l)).join(' · ')
                  : [
                      continent[byCode[c].k][l],
                      ps.length + ' ' + (tr ? 'durak' : ps.length === 1 ? 'stop' : 'stops'),
                    ].join(' · ')}
              </small>
            </span>
            <ChevronRight size={16} />
          </a>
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
    view(i);
    setScope(false);
    roll(false);
    chooseYear('');
    category('');
    const hash = hashes[i];
    if (location.hash !== hash) history.pushState(null, '', location.pathname + location.search + hash);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  const toList = () => document.getElementById('rp-by-continent')?.scrollIntoView({ behavior: 'smooth' });
  return (
    <main className="at" lang={l}>
      <TravelNav active={cc ? 'countries' : groups[tab]} l={l} owner={owner} jump={cc ? undefined : jump} />
      {cc ? (
        <Country {...{ cc, book, log, l, covers, stock }} editor={owner || local} local={local} />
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
                      {tr ? 'Seyahatler' : 'Travels'}
                    </div>
                    <h1>
                      {tr ? 'Gezdiğim' : 'Countries'} <em>{tr ? 'Ülkeler' : 'I’ve visited'}</em>
                    </h1>
                    <div className="at-counts">
                      {[
                        [codes.length, tr ? 'Ülke' : 'Countries'],
                        [log.places.filter((p) => p.k === 'c').length, tr ? 'Şehir' : 'Cities'],
                        [log.places.filter((p) => p.k !== 'c').length, tr ? 'Yer' : 'Places'],
                      ].map(([n, t]) => (
                        <button key={t} onClick={toList}>
                          <b>{n}</b>
                          {t}
                        </button>
                      ))}
                    </div>
                    <button
                      className="at-search"
                      onClick={() => {
                        search('');
                        show(true);
                        dialog.current?.showModal();
                      }}
                    >
                      <Search size={18} />
                      {tr ? 'Ülke, şehir veya yer ara' : 'Find a country, city or place'}
                      <ArrowRight size={17} />
                    </button>
                    <div className="at-acts">
                      <button className="at-share" onClick={() => share(true)}>
                        <Share2 size={16} />
                        {tr ? 'Resim olarak paylaş' : 'Share as image'}
                      </button>
                      {years.length > 0 && (
                        <button
                          className="at-time"
                          aria-expanded={scope}
                          onClick={() => {
                            setScope(!scope);
                            chooseYear('');
                            roll(false);
                            window.scrollTo({ top: 0 });
                          }}
                        >
                          <History size={16} />
                          {tr ? 'Yıllara göre' : 'By year'}
                        </button>
                      )}
                    </div>
                  </div>
                  <MapView {...{ log, book, l, year }} years={yearCountries} />
                </div>
              </section>
            </>
          )}
          <div className="at-wrap at-results">
            {tab === 0 && <Report log={log} book={book} l={l} />}
            {tab === 1 && (
              <>
                {chapters.length > 0 && (
                  <>
                    <div className="at-heading">
                      <h2>
                        {tr ? 'Fotoğraflı yolculuklar' : 'Photo journeys'} <sup>{chapters.length}</sup>
                      </h2>
                    </div>
                    <div className="at-cards">
                      {chapters.map((c, i) => {
                        const ph = countryPhoto(c, book[c], covers, undefined, 900);
                        return (
                          <Link key={c} className="at-card" href={href(c)}>
                            {ph && (
                              <img
                                src={ph.src}
                                alt={ph.frame?.[l] || byCode[c][l]}
                                loading={i > 5 ? 'lazy' : undefined}
                                style={{ objectPosition: c === 'TR' && ph.frame ? '50% 35%' : 'center' }}
                              />
                            )}
                            <div className="at-label">
                              <span>{String(i + 1).padStart(2, '0')}</span>
                              <span>
                                {c === 'TR'
                                  ? tr
                                    ? 'Avrupa ve Asya'
                                    : 'Europe and Asia'
                                  : continent[byCode[c].k][l]}
                              </span>
                              {ph && !ph.own ? (
                                <span>{tr ? 'Temsili' : 'Sample'}</span>
                              ) : (
                                ph?.frame &&
                                !ph.frame.verified && <span>{tr ? 'Konum adayı' : 'Provisional'}</span>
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
                  </>
                )}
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
                <PhotoFacts log={log} book={book} l={l} />
              </>
            )}
            {tab === 2 && <Heritage log={log} l={l} marks={marks} local={local} owner={owner} />}
            {tab === 3 && <PlanPage log={log} l={l} local={local} owner={owner} plans={plans} />}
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
          <ShareDialog log={log} l={l} open={sharing} onClose={() => share(false)} />
        </>
      )}
      <footer className="at-wrap at-foot">
        <Link href={atlas}>
          <Compass size={18} /> Coşkun Dönge · {tr ? 'Seyahatler' : 'Travels'}
        </Link>
        {local && <Link href={root + '/atolye'}>{tr ? 'Yerel atölye' : 'Local studio'} ↗</Link>}
        {owner && !local && <Link href="/admin/seyir-defteri">Yönetim ↗</Link>}
        <small>Natural Earth · GeoNames{tab === 2 && !cc ? ' · UNESCO' : ''}</small>
      </footer>
    </main>
  );
}
