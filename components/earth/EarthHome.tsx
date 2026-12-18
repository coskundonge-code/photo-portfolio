'use client';
import { useState, useRef, useEffect, useMemo, type ComponentProps } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  BarChart3,
  Search,
  Compass,
  Map as MapIcon,
  Move,
  Mouse,
  Info,
  X,
  ChevronRight,
  Route,
} from 'lucide-react';
import { useLanguage } from '@/lib/language';
import { atlas, root, ccList, cover, Log, Book, byCode, norm, placeName, world } from '@/lib/atlas/model';
import { ATLAS_ENABLED } from '@/lib/features';
import Globe, { destination } from './Globe';
import './earth.css';

type Covers = ComponentProps<typeof Globe>['covers'];
export default function EarthHome({ log, covers, local }: { log: Log; covers: Covers; local: boolean }) {
  const [ready, mount] = useState(false),
    [full, expand] = useState(false);
  const [preview, setPreview] = useState(covers);
  const [q, type] = useState('');
  const search = useRef<HTMLDialogElement>(null),
    credits = useRef<HTMLDialogElement>(null);
  const lang = useLanguage((s) => s.language),
    l = ready ? lang : 'tr',
    tr = l === 'tr';
  const t = (a: string, b: string) => (tr ? a : b);
  const codes = useMemo(() => ccList(log), [log]);
  const continents = new Set(codes.map((c) => byCode[c].k)).size;
  const cities = log.places.filter((p) => p.k === 'c' && codes.includes(p.cc)).length;
  const stats = ATLAS_ENABLED ? atlas + '#stats' : root + '#karne',
    trips = ATLAS_ENABLED ? atlas + '#countries' : root + '#ulkeler';
  useEffect(() => {
    mount(true);
    const preferred = new URLSearchParams(location.search).get('dil');
    if (preferred === 'tr' || preferred === 'en') useLanguage.getState().setLanguage(preferred);
    if (local) {
      try {
        const draft = JSON.parse(localStorage.getItem('atlas-local-public') || '{}') as Book;
        setPreview({
          ...covers,
          ...Object.fromEntries(Object.entries(draft).map(([cc, ch]) => [cc, cover(ch)])),
        });
      } catch {}
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !search.current?.open && !credits.current?.open) expand(false);
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [local, covers]);
  const query = norm(q.trim());
  const hits = useMemo(() => {
    const countries = world
      .filter((c) => (!query ? codes.includes(c.c) : norm([c.tr, c.en, c.al, c.c].join(' ')).includes(query)))
      .sort(
        (a, b) => Number(codes.includes(b.c)) - Number(codes.includes(a.c)) || a[l].localeCompare(b[l], l),
      )
      .map((c) => ({
        title: c[l],
        caption: codes.includes(c.c) ? t('Yolculuk', 'Journey') : t('Ülke haritası', 'Country map'),
        url: destination(c.c, codes.includes(c.c)),
      }));
    const places = query
      ? log.places
          .filter((p) => codes.includes(p.cc) && norm(p.n + ' ' + placeName(p, 'en')).includes(query))
          .map((p) => ({
            title: placeName(p, l),
            caption: byCode[p.cc][l],
            url: destination(p.cc, true, p.id),
          }))
      : [];
    return [...countries, ...places];
  }, [query, codes, log, l]);
  return (
    <main className={'eg' + (full ? ' eg-full' : '')} lang={l}>
      <div className="eg-stars" aria-hidden="true" />
      <Globe log={log} covers={preview} l={l} full={full} toggle={() => expand(!full)} />
      {!full && (
        <section className="eg-title">
          <div className="eg-kicker">
            <Compass size={22} strokeWidth={1.25} />
            <i />
            {tr ? 'FOTOĞRAF ATLASI' : 'PHOTOGRAPHIC ATLAS'}
          </div>
          <h1>
            {t('Seyir', 'Travel')} <em>{t('Defteri', 'Log')}</em>
          </h1>
          <Link href={stats} className="eg-stats">
            <span>
              <b>{continents}</b>
              {t('Kıta', 'Continents')}
            </span>
            <span>
              <b>{codes.length}</b>
              {t('Ülke ve bölge', 'Countries & regions')}
            </span>
            <span>
              <b>{cities}</b>
              {t('Şehir', 'Cities')}
            </span>
          </Link>
          <button
            className="eg-find"
            onClick={() => {
              type('');
              search.current?.showModal();
            }}
          >
            <Search size={18} strokeWidth={1.65} />
            {t('Ülke, şehir veya yer ara', 'Find a country, city or place')}
            <ArrowUpRight size={17} />
          </button>
          <div className="eg-jump">
            <Link href={trips}>
              <Route size={17} />
              {t('Yolculuklar', 'Journeys')}
            </Link>
            <Link href={stats}>
              <BarChart3 size={17} />
              {t('Karnem', 'My stats')}
            </Link>
          </div>
        </section>
      )}
      <div className="eg-base">
        <a href={root + '#harita'}>
          <MapIcon size={17} strokeWidth={1.6} />
          {t('Detaylı harita', 'Detailed map')}
          <ArrowUpRight size={14} />
        </a>
        <div className="eg-hint">
          <Move size={15} />
          {t('Sürükle ve döndür', 'Drag to rotate')}
          <i />
          <Mouse size={15} />
          {t('Tekerlekle yakınlaş', 'Scroll to zoom')}
        </div>
        <button
          aria-label={t('Harita bilgileri', 'Map information')}
          onClick={() => credits.current?.showModal()}
        >
          <Info size={17} />
        </button>
      </div>
      <dialog
        ref={search}
        className="eg-dialog"
        aria-label={t('Yer ara', 'Search places')}
        onClick={(e) => {
          if (e.target === search.current) search.current.close();
        }}
      >
        <div>
          <header>
            <Search size={20} />
            <input
              autoFocus
              type="search"
              value={q}
              aria-label={t('Yer ara', 'Search places')}
              placeholder={t('Ülke, şehir veya yer ara', 'Search places')}
              onChange={(e) => type(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') search.current?.querySelector<HTMLAnchorElement>('a')?.click();
              }}
            />
            <button onClick={() => search.current?.close()} aria-label={t('Kapat', 'Close')}>
              <X size={19} />
            </button>
          </header>
          <div className="eg-hits">
            {hits.map((item, i) => (
              <a key={item.url + i} href={item.url}>
                {item.title}
                <small>{item.caption}</small>
                <ChevronRight size={16} />
              </a>
            ))}
            {!hits.length && <p>{t('Eşleşen yer bulunamadı.', 'No places found.')}</p>}
          </div>
        </div>
      </dialog>
      <dialog
        className="eg-dialog"
        ref={credits}
        aria-label={t('Harita bilgileri', 'Map information')}
        onClick={(e) => {
          if (e.target === credits.current) credits.current.close();
        }}
      >
        <div>
          <header>
            {t('Harita bilgileri', 'Map information')}
            <button onClick={() => credits.current?.close()} aria-label={t('Kapat', 'Close')}>
              <X size={19} />
            </button>
          </header>
          <p>
            {t(
              'Küreyi sürükleyin. Fare tekerleğiyle veya iki parmakla yakınlaşın. Geziyi açmak için bir ülkeye ya da işarete dokunun.',
              'Drag to rotate. Scroll or pinch to zoom. Tap a country or marker to explore.',
            )}
          </p>
          <p>
            {t(
              'Altın noktalar ziyaret edilen yerleri gösterir. Kapaklar ülke seçkisidir.',
              'Gold points indicate visited places. Covers represent country selections.',
            )}
          </p>
          <p>
            NASA Earth Observatory ·{' '}
            <a href="https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/">
              Blue Marble
            </a>{' '}
            · <a href="https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/">Black Marble</a>
            <br />
            Natural Earth · GeoNames
          </p>
          {ATLAS_ENABLED && (
            <p>
              <Link href={atlas}>
                {t('Fotoğraf atlası ve zaman çizelgesi', 'Photo atlas and timeline')} ↗
              </Link>
            </p>
          )}
        </div>
      </dialog>
    </main>
  );
}
