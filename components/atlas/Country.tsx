'use client';
import { useEffect, useState, useRef, useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Check,
  Link2,
  MapPin,
  Map as MapIcon,
  X,
  Expand,
  Compass,
  ImagePlus,
} from 'lucide-react';
import {
  Lang,
  Log,
  Frame,
  Book,
  byCode,
  picture,
  atlas,
  href,
  root,
  coord,
  continent,
  stops,
  placeName,
  orderedStops,
  distance,
  tags,
  emptyChapter,
  type Place,
  type Chapter,
} from '@/lib/atlas/model';
import { commons, countryPhoto, stopPhoto, type Covers, type Shown, type StockSet } from '@/lib/atlas/covers';
import MapView from './Map';
import PhotoFilm from './PhotoFilm';
type Context = {
  l: Lang;
  book: Book;
  log: Log;
  cc: string;
  covers?: Covers;
  stock?: StockSet;
  editor?: boolean;
  local?: boolean;
};
/** Temsilî fotoğrafın künyesi: yazar ve lisans Wikimedia Commons sayfasına bağlanır. */
function Credit({ photo, l }: { photo: Shown; l: Lang }) {
  const c = photo.credit;
  const label = l === 'tr' ? 'Temsili fotoğraf' : 'Representative photo';
  if (!c?.file) return <>{label} · Wikimedia Commons</>;
  return (
    <>
      {label} ·{' '}
      <a href={commons(c.file)} target="_blank" rel="noreferrer">
        {c.author || 'Wikimedia Commons'}
      </a>{' '}
      ·{' '}
      <a href={c.terms} target="_blank" rel="noreferrer">
        {c.license}
      </a>
    </>
  );
}
export function Viewer({
  frames,
  index,
  set,
  l,
}: {
  frames: Frame[];
  index: number;
  set: (i: number) => void;
  l: Lang;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const frame = frames[index],
    tr = l === 'tr';
  const step = (d: number) => set((index + d + frames.length) % frames.length);
  useEffect(() => {
    const d = ref.current;
    if (frame && !d?.open) d?.showModal();
    if (!frame && d?.open) d?.close();
  }, [frame]);
  return (
    <dialog
      className="at-dialog at-viewer"
      ref={ref}
      onClose={() => set(-1)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') step(-1);
        if (e.key === 'ArrowRight') step(1);
      }}
    >
      {frame && (
        <>
          <div className="at-vbar">
            <span>
              {index + 1} / {frames.length}
            </span>
            <button aria-label={tr ? 'Kapat' : 'Close'} onClick={() => set(-1)}>
              <X />
            </button>
          </div>
          <div className="at-format">
            <button
              disabled={frames.length === 1}
              aria-label={tr ? 'Önceki' : 'Previous'}
              onClick={() => step(-1)}
            >
              <ChevronLeft />
            </button>
            <img src={picture(frame.url, 2000)} alt={frame[l]} />
            <button disabled={frames.length === 1} aria-label={tr ? 'Sonraki' : 'Next'} onClick={() => step(1)}>
              <ChevronRight />
            </button>
          </div>
          <div className="at-caption">
            <h3>{frame[l]}</h3>
            {frame.point && frame.cc && frame.verified && (
              <a
                className="at-photo-link"
                href={href(frame.cc) + '?durak=' + encodeURIComponent(frame.point) + '#rota'}
              >
                <MapPin size={15} />
                {tr ? 'Haritada gör' : 'Show on map'}
              </a>
            )}
            <p>
              {[
                frame.cc && byCode[frame.cc]?.[l],
                !frame.verified && (tr ? 'Konum teyit bekliyor' : 'Unconfirmed location'),
                frame.date,
                frame.camera,
                frame.lens,
                frame.settings,
              ]
                .filter(Boolean)
                .join('   ·   ')}
            </p>
          </div>
        </>
      )}
    </dialog>
  );
}
export function Album({ frames, l }: { frames: Frame[]; l: Lang }) {
  const [index, set] = useState(-1);
  return (
    <>
      <div className="at-album">
        {frames.map((f, i) => (
          <button key={f.id} onClick={() => set(i)}>
            <img loading="lazy" src={picture(f.url, 840)} alt={f[l]} />
            <div>
              <span>{f[l]}</span>
              <Expand size={16} />
            </div>
            <small>
              {[
                f.cc && byCode[f.cc][l],
                tags[f.tag]?.[l],
                !f.verified && (l === 'tr' ? 'Konum adayı' : 'Provisional'),
              ]
                .filter(Boolean)
                .join('   /   ')}
            </small>
          </button>
        ))}
      </div>
      <Viewer {...{ frames, index, set, l }} />
    </>
  );
}
const stopEvent = 'atlas-stop';
/** Seyir notları kutusunda şehirler ve yerler fotoğraflı kartlarla görünür; kart durağı haritada açar. */
function PlaceCards({ list, ch, covers, stock, l, log, cc }: { list: Place[]; ch?: Chapter } & Context) {
  if (!list.length) return null;
  // Önerilen gezi sırası esas; kendi fotoğrafı olan duraklar öne, şehirler yerlerden önce gelir.
  const order = orderedStops(log, cc),
    base = [...order, ...list.filter((p) => !order.some((o) => o.id === p.id))],
    rank = (p: Place) => (stopPhoto(p, ch, covers, stock)?.own ? 0 : 2) + (p.k === 'c' ? 0 : 1);
  const tr = l === 'tr',
    sorted = base.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i).map((x) => x.p),
    shown = sorted.length > 6 ? sorted.slice(0, 5) : sorted,
    more = sorted.length - shown.length;
  return (
    <ul className="at-placecards">
      {shown.map((p) => {
        const img = stopPhoto(p, ch, covers, stock);
        return (
          <li key={p.id}>
            <button
              onClick={() => {
                window.dispatchEvent(new CustomEvent(stopEvent, { detail: p.id }));
                document.getElementById('rota')?.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              {img ? (
                <img src={img.src} alt="" loading="lazy" />
              ) : (
                <i>
                  <MapPin size={22} strokeWidth={1.4} />
                </i>
              )}
              <span>{placeName(p, l)}</span>
            </button>
          </li>
        );
      })}
      {more > 0 && (
        <li>
          <a href="#rota" className="at-placemore">
            <b>+{more}</b>
            {tr ? 'durak daha' : 'more stops'}
          </a>
        </li>
      )}
    </ul>
  );
}
function Trail({ log, l, cc, book, covers, stock }: Context) {
  const [a, change] = useState(0),
    [trip, pick] = useState(''),
    tr = l === 'tr';
  const ch = book[cc],
    real = ch?.trips.find((t) => t.id === trip);
  const [link, focus] = useState('');
  const allStops = useMemo(() => stops(log, cc), [log, cc]);
  const suggested = useMemo(() => orderedStops(log, cc), [log, cc]);
  const extra = allStops.length > suggested.length;
  const overview =
    trip === 'all' ||
    (!trip && extra && !!link && allStops.some((p) => p.id === link) && !suggested.some((p) => p.id === link));
  const overviewText = tr ? 'Tüm duraklar' : 'All stops';
  const [ping, again] = useState(0);
  useEffect(() => {
    focus(new URLSearchParams(location.search).get('durak') || '');
    // Seyir notlarındaki fotoğraflı kartlar durağı buradan açar.
    const open = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (typeof id !== 'string') return;
      pick('');
      focus(id);
      again((n) => n + 1);
    };
    window.addEventListener(stopEvent, open);
    return () => window.removeEventListener(stopEvent, open);
  }, []);
  const route = useMemo(() => {
    if (overview) return allStops;
    return real ? orderedStops(log, cc, real.stops) : suggested;
  }, [log, cc, real, overview, allStops, suggested]);
  useEffect(() => {
    if (link)
      change(
        Math.max(
          route.findIndex((p) => p.id === link),
          0,
        ),
      );
  }, [link, route, ping]);
  const active = Math.min(a, route.length - 1),
    pt = route[active];
  if (!pt) return null;
  const go = change;
  const img = stopPhoto(pt, ch, covers, stock);
  const distanceKm = route.reduce((s, p, i) => (i > 0 ? s + distance(route[i - 1], p) : 0), 0);
  return (
    <div className="at-trail" id="rota">
      <div className="at-heading">
        <h2>
          {tr ? 'Duraklar' : 'Stops'} <sup>{route.length}</sup>
        </h2>
        {(extra || !!ch?.trips.length) && (
          <select
            value={overview ? 'all' : trip}
            aria-label={tr ? 'Gezi seç' : 'Choose a trip'}
            onChange={(e) => {
              focus('');
              pick(e.target.value);
              go(0);
            }}
          >
            <option value="">{tr ? 'Önerilen sıra' : 'Suggested order'}</option>
            {extra && (
              <option value="all">
                {overviewText} · {allStops.length}
              </option>
            )}
            {ch?.trips.map((t) => (
              <option value={t.id} key={t.id}>
                {t.title} · {t.start}
              </option>
            ))}
          </select>
        )}
        <a className="at-region" href={root + '#ulke-' + cc.toLowerCase()}>
          <MapIcon size={16} />
          {tr ? 'Bölge haritası' : 'Regional map'}
          <ArrowUpRight size={16} />
        </a>
      </div>
      <div className="at-routebody">
        <div className="at-routecanvas">
          <MapView {...{ log, l, book, route, active }} onPoint={go} connect={!overview} />
          <div className="at-coord" aria-live="polite">
            {coord(pt, l)}
          </div>
        </div>
        <div className="at-stoplist">
          <small>
            {real
              ? real.start + ' — ' + real.end
              : overview
                ? overviewText
                : tr
                  ? 'Önerilen gezi sırası'
                  : 'Suggested viewing order'}
            {!overview &&
              route.length > 1 &&
              '  ·  ' +
                (real?.km || distanceKm).toLocaleString(l) +
                ' km ' +
                (real?.km ? '' : tr ? 'kuş uçuşu' : 'straight-line')}
          </small>
          <div>
            {route.map((p, i) => {
              const thumb = stopPhoto(p, ch, covers, stock)?.thumb;
              return (
                <button key={p.id + i} aria-pressed={active === i} onClick={() => go(i)}>
                  <span>{String(i + 1).padStart(2, '0')}</span>
                  {thumb ? (
                    <img className="at-stopthumb" src={thumb} alt="" loading="lazy" />
                  ) : (
                    <i className="at-stopthumb" />
                  )}
                  {placeName(p, l)}
                  <ChevronRight size={18} />
                </button>
              );
            })}
          </div>
          {img && (
            <figure className="at-stopphoto">
              <img src={img.src} alt={img.frame?.[l] || placeName(pt, l)} />
              <figcaption>
                <b>{img.frame?.[l] || placeName(pt, l)}</b>
                {!img.own && (
                  <small>
                    <Credit photo={img} l={l} />
                  </small>
                )}
              </figcaption>
            </figure>
          )}
        </div>
      </div>
    </div>
  );
}
export default function Country(props: Context) {
  const { log, l, cc, book, covers, stock, editor, local } = props,
    tr = l === 'tr',
    c = byCode[cc],
    ch = book[cc] || emptyChapter(),
    shown = countryPhoto(cc, ch, covers, stock?.country),
    ph = shown?.frame;
  const [copied, copy] = useState(false),
    [index, set] = useState(-1);
  const frames = ch.frames.filter((f) => !f.sample);
  const list = stops(log, cc),
    cities = list.filter((p) => p.k === 'c').length;
  return (
    <>
      <section className={'at-banner ' + (shown ? '' : 'plain')}>
        {shown && (
          <img
            alt={ph?.[l] || c[l]}
            src={shown.src}
            style={{
              objectPosition: !ph ? '50% 50%' : cc === 'TR' ? '50% 36%' : cc === 'KH' ? '50% 43%' : '50% 58%',
            }}
          />
        )}
        <div className="at-wrap">
          <div className="at-crumb">
            <Link href={atlas}>
              <ArrowLeft size={18} />
              {tr ? 'Seyahatler' : 'Travels'}
            </Link>
            <button
              aria-label={tr ? 'Bağlantıyı kopyala' : 'Copy link'}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(location.origin + href(cc));
                  copy(true);
                  setTimeout(() => copy(false), 2200);
                } catch {
                  window.location.hash = 'paylas';
                  copy(false);
                }
              }}
            >
              {copied ? <Check size={18} /> : <Link2 size={18} />}
              {copied ? (tr ? 'Kopyalandı' : 'Copied') : tr ? 'Paylaş' : 'Share'}
            </button>
            {editor && (
              <a
                className="at-photos-edit"
                href={(local ? root + '/atolye/kapaklar' : '/admin/seyir-defteri/kapaklar') + '?ulke=' + cc}
              >
                <ImagePlus size={18} />
                {tr ? 'Fotoğrafları düzenle' : 'Edit photos'}
              </a>
            )}
          </div>
          <div className="at-title">
            <div className="at-micro">
              <Compass strokeWidth={1.3} size={22} />
              <i />
              {cc === 'TR' ? (tr ? 'Avrupa ve Asya' : 'Europe and Asia') : continent[c.k][l]} &nbsp; / &nbsp;{' '}
              {c.c}
            </div>
            <h1>{c[l]}</h1>
            <p>
              {cities} {tr ? 'şehir' : cities === 1 ? 'city' : 'cities'} &nbsp; · &nbsp; {list.length - cities}{' '}
              {tr ? 'yer' : list.length - cities === 1 ? 'place' : 'places'}
              {frames.length > 0 && (
                <>
                  {' '}
                  &nbsp; · &nbsp; {frames.length} {tr ? 'fotoğraf' : frames.length === 1 ? 'photograph' : 'photographs'}
                </>
              )}
            </p>
            <div className="at-actions">
              <PhotoFilm frames={frames} l={l} title={c[l]} label={tr ? 'Geziyi oynat' : 'Play journey'} />
              {list.length > 0 && (
                <a href="#rota" className="at-cta at-route-jump">
                  <MapIcon size={16} />
                  {tr ? 'Rotayı gör' : 'View route'}
                </a>
              )}
            </div>
          </div>
          {shown &&
            (ph ? (
              <button className="at-byline" onClick={() => set(frames.indexOf(ph))}>
                <Expand size={15} />
                {!ph.verified && (tr ? 'Konum adayı · ' : 'Provisional · ')}
                {ph[l]}
              </button>
            ) : (
              !shown.own && (
                <p className="at-byline at-credit">
                  <Credit photo={shown} l={l} />
                </p>
              )
            ))}
        </div>
      </section>
      <div className="at-wrap at-country">
        <div className="at-story">
          <div>
            <div className="at-micro">{tr ? 'Seyir notları' : 'Field notes'}</div>
            <h2>
              {(
                {
                  KH: wording('Suyun aynasında', 'In the mirror of water'),
                  TR: wording('Bakır, taş ve su', 'Copper, stone and water'),
                  JP: wording('Fuji’nin iki yanı', 'Both sides of Fuji'),
                  BR: wording('Kıyının çizgisi', 'The coastline'),
                } as Record<string, string>
              )[cc] || c[l]}
            </h2>
          </div>
          <div>
            {ch.caption[l] && <p>{ch.caption[l]}</p>}
            {log.countries[cc]?.note && <p>{log.countries[cc].note}</p>}
            {ch.favorite[l] && (
              <p>
                <b>{tr ? 'Unutamadığım an' : 'Favorite memory'} · </b>
                {ch.favorite[l]}
              </p>
            )}
            {ch.returnTo[l] && (
              <p>
                <b>{tr ? 'Yeniden gitsem' : 'Next time'} · </b>
                {ch.returnTo[l]}
              </p>
            )}
            {frames.some((f) => !f.verified) && (
              <small>
                {tr
                  ? 'Seçkide konumu onay bekleyen fotoğraflar var. Bu kareler haritada işaretlenmedi.'
                  : 'Provisional photographs are excluded from the map until confirmed.'}
              </small>
            )}
            <PlaceCards {...props} list={list} ch={book[cc]} />
          </div>
        </div>
        {cc === 'KH' && ['web-9', 'web-11', 'web-13'].every((id) => frames.some((f) => f.id === id)) && (
          <div className="at-triptych">
            {['web-9', 'web-11', 'web-13'].map((id, i) => {
              const k = frames.findIndex((f) => f.id === id);
              return (
                <button key={id} onClick={() => set(k)}>
                  <img src={picture(frames[k].url, 840)} alt={frames[k][l]} />
                  <span>
                    0{i + 1} &nbsp; / &nbsp; {frames[k][l]}
                  </span>
                </button>
              );
            })}
          </div>
        )}
        <Trail key={cc} {...props} />
        <div className="at-heading">
          <h2>{tr ? 'Gezi defteri' : 'Travel notes'}</h2>
          <a href={atlas}>
            {tr ? 'Gezdiğim Ülkeler' : 'Countries I have visited'} <ArrowUpRight size={17} />
          </a>
        </div>
        <div className="at-metrics">
          {[
            [tr ? 'Kayıtlı durak' : 'Recorded stops', list.length],
            [tr ? 'Bölge' : 'Regions', log.cache[cc]?.slice(0, 2).join(' / ') || '—'],
          ].map(([key, val]) => (
            <div key={key}>
              <b>{val}</b>
              {key}
            </div>
          ))}
        </div>
        <p className="at-allstops">{list.map((p) => placeName(p, l)).join('   ·   ')}</p>
        {!!frames.length && (
          <>
            <div className="at-heading">
              <h2>
                {tr ? 'Fotoğraflar' : 'Photographs'} <sup>{frames.length}</sup>
              </h2>
            </div>
            <Album {...{ frames, l }} />
          </>
        )}
      </div>
      <Viewer {...{ frames, index, set, l }} />
    </>
  );
  function wording(a: string, b: string) {
    return tr ? a : b;
  }
}
