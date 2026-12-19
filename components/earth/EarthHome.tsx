'use client';
import { useState, useRef, useEffect, useMemo, useCallback, type ComponentProps } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Search,
  Compass,
  Move,
  Mouse,
  Info,
  X,
  ChevronRight,
} from 'lucide-react';
import { useLanguage } from '@/lib/language';
import { atlas, root, ccList, cover, Log, Book, byCode, norm, placeName, world, localVisitPreview } from '@/lib/atlas/model';
import { ATLAS_ENABLED } from '@/lib/features';
import Globe, { destination } from './Globe';
import { journey } from '@/lib/atlas/journey';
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
  // Açılış animasyonu kürenin kendisinde oynar: sayılar artarken gezdiğim ülkeler evden uzağa doğru sırayla boyanır,
  // kapak fotoğrafları en sonda belirir. Her açılışta aynı; ayrı bir kart ya da "Özet" düğmesi yok.
  const [p, setP] = useState(0);
  const [phase, setPhase] = useState<'wait' | 'run' | 'done'>('wait');
  const search = useRef<HTMLDialogElement>(null),
    credits = useRef<HTMLDialogElement>(null);
  const l = useLanguage((s) => s.language),
    tr = l === 'tr';
  const t = (a: string, b: string) => (tr ? a : b);
  const codes = useMemo(() => ccList(log), [log]);
  const order = useMemo(() => journey(log).order, [log]);
  const continents = new Set(codes.map((c) => byCode[c].k)).size;
  const cities = log.places.filter((p) => p.k === 'c').length;
  // Sayılar sırayla gelir: önce ülkeler (küre boyanırken), sonra şehirler, en son kıtalar.
  const ease = (from: number, to: number) => {
    const x = Math.min(1, Math.max(0, (p - from) / (to - from)));
    return 1 - (1 - x) ** 3;
  };
  const count = (n: number, from = 0, to = 1) => Math.round(ease(from, to) * n);
  const shown = count(order.length, 0, 0.62);
  const lit = useMemo(() => (p < 1 ? new Set(order.slice(0, shown)) : undefined), [p < 1, order, shown]);
  const start = useCallback(() => setPhase((s) => (s === 'wait' ? 'run' : s)), []);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setP(1);
      setPhase('done');
      return;
    }
    // Küre yavaş gelirse animasyon onu beklemeden başlar.
    const id = window.setTimeout(start, 2500);
    return () => clearTimeout(id);
  }, [start]);
  useEffect(() => {
    if (phase !== 'run') return;
    let raf = 0;
    const begin = performance.now() + 400,
      span = 7200;
    const step = (now: number) => {
      const x = Math.min(1, Math.max(0, (now - begin) / span));
      setP(x);
      if (x < 1) raf = requestAnimationFrame(step);
      else setPhase('done');
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [phase]);
  const stats = ATLAS_ENABLED ? atlas : root + '#karne';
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
    <Link href={stats} className="eg-stats" data-phase={phase} aria-label={t(`${codes.length} ülke, ${cities} şehir, ${continents} kıta`, `${codes.length} countries, ${cities} cities, ${continents} continents`)}>
      <span className="eg-countries" aria-hidden="true">
        <b>{count(codes.length, 0, 0.62)}</b>
        <small>{t('Ülke', 'Countries')}</small>
      </span>
      <span aria-hidden="true">
        <b>{count(cities, 0.5, 0.88)}</b>
        <small>{t('Şehir', 'Cities')}</small>
      </span>
      <span aria-hidden="true">
        <b>{count(continents, 0.82, 1)}</b>
        <small>{t('Kıta', 'Continents')}</small>
      </span>
    </Link>
  );
  return (
    <main className={'eg' + (full ? ' eg-full' : '')} lang={l}>
      <div className="eg-stars" aria-hidden="true" />
      <Globe log={log} covers={preview} l={l} full={full} toggle={() => expand(!full)} lit={lit} onReady={start} />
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
        </section>
      )}
      <div className="eg-base">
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
                {t('Seyahatler', 'Travels')} ↗
              </Link>
            </p>
          )}
        </div>
      </dialog>
    </main>
  );
}
