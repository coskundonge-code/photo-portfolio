'use client';
import { useState, useRef, useEffect, useMemo, useCallback, type ComponentProps } from 'react';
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
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '@/lib/language';
import { atlas, root, ccList, cover, Log, Book, byCode, norm, placeName, world, localVisitPreview } from '@/lib/atlas/model';
import { ATLAS_ENABLED } from '@/lib/features';
import Globe, { destination } from './Globe';
import Intro from '@/components/journey/Intro';
import ShareDialog from '@/components/journey/ShareDialog';
import './earth.css';

type PhotoCredit = { author: string; file: string; terms: string; license: string };
function PhotoCredits({ l }: { l: 'tr' | 'en' }) {
  const [items, setItems] = useState<Record<string, PhotoCredit>>();
  const tr = l === 'tr';
  return (
    <details
      className="eg-credit"
      onToggle={(e) => {
        if (e.currentTarget.open && !items)
          fetch('/earth/countries/credits.json')
            .then((r) => r.json())
            .then(setItems)
            .catch(() => setItems({}));
      }}
    >
      <summary>{tr ? 'Temsili fotoğraflar ve lisanslar' : 'Sample photos and licences'}</summary>
      <p>
        {tr
          ? 'Wikimedia Commons görselleri boyutlandırılıp WebP biçimine dönüştürüldü. Her görsel kendi lisansıyla sunulur.'
          : 'Wikimedia Commons images resized and converted to WebP. Each image retains its original licence.'}
      </p>
      {items &&
        Object.keys(items)
          .sort((a, b) => byCode[a][l].localeCompare(byCode[b][l], l))
          .map((cc) => {
            const p = items[cc];
            return (
              <div key={cc}>
                <b>{byCode[cc][l]}</b> ·{' '}
                <a
                  href={'https://commons.wikimedia.org/wiki/File:' + p.file}
                  target="_blank"
                  rel="noreferrer"
                >
                  {p.author}
                </a>{' '}
                ·{' '}
                <a target="_blank" rel="noreferrer" href={p.terms}>
                  {p.license}
                </a>
              </div>
            );
          })}
      <a href="/earth/countries/credits.json" target="_blank" rel="noreferrer">
        {tr ? 'Kaynak dosyası' : 'Source list'} ↗
      </a>
    </details>
  );
}
type Covers = ComponentProps<typeof Globe>['covers'];
export default function EarthHome({ log, covers, local }: { log: Log; covers: Covers; local: boolean }) {
  const [full, expand] = useState(false);
  const [preview, setPreview] = useState(covers);
  const [visits, setVisits] = useState<Log>();
  if (local && visits) log = visits;
  const [q, type] = useState('');
  // Açılış kartı oturumdaki ilk ziyarette gelir (Intro karar verir); küre arkada hazır bekler.
  const [intro, showIntro] = useState(true);
  const [replay, setReplay] = useState(0);
  const [sharing, share] = useState(false);
  const search = useRef<HTMLDialogElement>(null),
    credits = useRef<HTMLDialogElement>(null);
  const l = useLanguage((s) => s.language),
    tr = l === 'tr';
  const t = (a: string, b: string) => (tr ? a : b);
  const codes = useMemo(() => ccList(log), [log]);
  const continents = new Set(codes.map((c) => byCode[c].k)).size;
  const cities = log.places.filter((p) => p.k === 'c').length;
  const stats = ATLAS_ENABLED ? atlas + '#stats' : root + '#karne',
    trips = ATLAS_ENABLED ? atlas + '#countries' : root + '#ulkeler';
  useEffect(() => {
    const preferred = new URLSearchParams(location.search).get('dil');
    if (preferred === 'tr' || preferred === 'en') useLanguage.getState().setLanguage(preferred);
    if (local) {
      try {
        setVisits(localVisitPreview());
        const draft = JSON.parse(localStorage.getItem('atlas-local-public') || '{}') as Book;
        setPreview({
          ...covers,
          ...Object.fromEntries(Object.entries(draft).map(([cc, ch]) => [cc, cover(ch)])),
        });
      } catch {}
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !search.current?.open && !credits.current?.open && !document.querySelector('.js-dialog[open]'))
        expand(false);
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [local, covers]);
  const closeIntro = useCallback(() => showIntro(false), []);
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
  const totals = (
    <Link href={stats} className="eg-stats">
      <span>
        <b>{continents}</b>
        <small>{t('Kıta', 'Continents')}</small>
      </span>
      <span className="eg-countries">
        <b>{codes.length}</b>
        <small>{t('Ülke', 'Countries')}</small>
      </span>
      <span>
        <b>{cities}</b>
        <small>{t('Şehir', 'Cities')}</small>
      </span>
    </Link>
  );
  return (
    <main className={'eg' + (full ? ' eg-full' : '')} lang={l}>
      <div className="eg-stars" aria-hidden="true" />
      <Globe log={log} covers={preview} l={l} full={full} toggle={() => expand(!full)} />
      {full ? (
        totals
      ) : (
        <section className="eg-title">
          <div className="eg-kicker">
            <Compass size={22} strokeWidth={1.25} />
            <i />
            {tr ? 'FOTOĞRAF ATLASI' : 'PHOTOGRAPHIC ATLAS'}
          </div>
          <h1>
            {t('Seyir', 'Travel')} <em>{t('Defteri', 'Log')}</em>
          </h1>
          {totals}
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
              {t('Seyahatname', 'Travelogue')}
            </Link>
            <button
              className="eg-summary"
              onClick={() => {
                setReplay((n) => n + 1);
                showIntro(true);
              }}
            >
              <Sparkles size={17} />
              {t('Özet', 'Summary')}
            </button>
          </div>
        </section>
      )}
      <Intro
        log={log}
        l={l}
        open={intro}
        replay={replay}
        report={stats}
        onClose={closeIntro}
        onShare={() => share(true)}
      />
      <ShareDialog log={log} l={l} open={sharing} onClose={() => share(false)} />
      <div className="eg-base">
        <Link href={root + '#harita'}>
          <MapIcon size={17} strokeWidth={1.6} />
          {t('Detaylı harita', 'Detailed map')}
          <ArrowUpRight size={14} />
        </Link>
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
              <Link key={item.url + i} href={item.url} prefetch={false} onClick={() => search.current?.close()}>
                {item.title}
                <small>{item.caption}</small>
                <ChevronRight size={16} />
              </Link>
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
              'Altın renkli alanlar gezdiğim ülkeleri gösterir. Fotoğrafı görmek için ülkenin üzerine gelin. Ülke sayfasını açmak için bir kez tıklayın.',
              'Gold marks the countries I visited. Hover for a photo. Click once to open the country page.',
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
          <PhotoCredits l={l} />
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
