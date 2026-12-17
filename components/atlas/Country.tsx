'use client';
import { useEffect, useState, useRef, useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Check,
  Link2,
  MapPin,
  Play,
  Pause,
  RotateCcw,
  X,
  Expand,
  Compass,
} from 'lucide-react';
import {
  Lang,
  Log,
  Frame,
  Book,
  byCode,
  cover,
  picture,
  atlas,
  href,
  root,
  coord,
  order,
  continent,
  stops,
  placeName,
  orderedStops,
  days,
  distance,
  tags,
  emptyChapter,
} from '@/lib/atlas/model';
import MapView from './Map';
type Context = { l: Lang; book: Book; log: Log; cc: string };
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
function Trail({
  log,
  l,
  cc,
  book,
  play,
  setPlay,
}: { play: boolean; setPlay: (p: boolean) => void } & Context) {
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
  const routeTitle = real?.title || (overview ? overviewText : tr ? 'Önerilen sıra' : 'Suggested order');
  useEffect(() => {
    focus(new URLSearchParams(location.search).get('durak') || '');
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
  }, [link, route]);
  const active = Math.min(a, route.length - 1),
    pt = route[active];
  const [slide, move] = useState(0);
  const reel = pt ? ch?.frames.filter((f) => f.verified && f.point === pt.id) || [] : [];
  const [watch, watching] = useState(false);
  const upcoming =
    reel[slide + 1] ||
    ch?.frames.find((f) => f.verified && route[active + 1] && f.point === route[active + 1].id);
  useEffect(() => {
    if (watch && upcoming) {
      const img = new Image();
      img.src = picture(upcoming.url, 1440);
    }
  }, [watch, upcoming]);
  const dialog = useRef<HTMLDialogElement>(null);
  const start = () => {
    change(0);
    move(0);
    watching(true);
    setPlay(true);
    dialog.current?.showModal();
  };
  useEffect(() => {
    if (play && !watch && route.length > 0) start();
  }, [play]);
  const step = (d: number) => {
    if (d > 0 && slide + 1 < reel.length) {
      move(slide + 1);
      return;
    }
    if (d < 0 && slide > 0) {
      move(slide - 1);
      return;
    }
    if (active + d >= route.length || active + d < 0) {
      setPlay(false);
      return;
    }
    const previous =
      d < 0 ? ch?.frames.filter((f) => f.verified && f.point === route[active - 1]?.id).length : 0;
    change(active + d);
    move(Math.max(0, (previous || 0) - 1));
  };
  useEffect(() => {
    if (play && watch) {
      const timer = setTimeout(() => step(1), 3600);
      return () => clearTimeout(timer);
    }
  }, [play, watch, active, slide, route.length, setPlay]);
  if (!pt) return null;
  const go = (i: number) => {
    change(i);
    move(0);
    setPlay(false);
  };
  const img = ch?.frames.find((f) => f.verified && f.point === pt.id);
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
        {route.length > 1 && (
          <button className="at-cta" onClick={start}>
            {play ? <Pause size={16} /> : <Play size={16} />}{' '}
            {play ? (tr ? 'Duraklat' : 'Pause') : tr ? 'Geziyi oynat' : 'Play journey'}
          </button>
        )}
      </div>
      <dialog
        className="at-dialog at-film"
        ref={dialog}
        onClose={() => {
          watching(false);
          setPlay(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') step(1);
          if (e.key === 'ArrowLeft') step(-1);
        }}
      >
        {watch && (
          <>
            <div className="at-crumb">
              <span>
                {byCode[cc][l]} &nbsp; / &nbsp; {routeTitle}
              </span>
              <button aria-label={tr ? 'Kapat' : 'Close'} onClick={() => dialog.current?.close()}>
                <X />
              </button>
            </div>
            <div className={'at-screen ' + (reel[slide] ? 'has-frame' : '')}>
              <div>
                <MapView {...{ log, l, book, route, active }} onPoint={go} connect={!overview} />
              </div>
              {reel[slide] && (
                <img key={reel[slide].id} src={picture(reel[slide].url, 1440)} alt={reel[slide][l]} />
              )}
            </div>
            <div className="at-filmbar">
              <div>
                <small>
                  {active + 1} / {route.length} &nbsp; · &nbsp; {coord(pt, l)}
                </small>
                <h3>{placeName(pt, l)}</h3>
                {reel[slide] && (
                  <p>
                    {reel[slide][l]} · {slide + 1} / {reel.length}
                  </p>
                )}
              </div>
              <div>
                <button
                  aria-label={tr ? 'Önceki' : 'Previous'}
                  onClick={() => step(-1)}
                  disabled={active === 0 && !slide}
                >
                  <ChevronLeft />
                </button>
                <button
                  aria-label={play ? (tr ? 'Duraklat' : 'Pause') : tr ? 'Oynat' : 'Play'}
                  onClick={() => {
                    if (play) setPlay(false);
                    else if (active === route.length - 1 && slide + 1 >= reel.length) start();
                    else setPlay(true);
                  }}
                >
                  {play ? (
                    <Pause />
                  ) : active === route.length - 1 && slide + 1 >= reel.length ? (
                    <RotateCcw />
                  ) : (
                    <Play />
                  )}
                </button>
                <button
                  aria-label={tr ? 'Sonraki' : 'Next'}
                  disabled={active === route.length - 1 && slide + 1 >= reel.length}
                  onClick={() => step(1)}
                >
                  <ChevronRight />
                </button>
              </div>
            </div>
          </>
        )}
      </dialog>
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
            {route.map((p, i) => (
              <button key={p.id + i} aria-pressed={active === i} onClick={() => go(i)}>
                <span>{String(i + 1).padStart(2, '0')}</span>
                {placeName(p, l)}
                <ChevronRight size={18} />
              </button>
            ))}
          </div>
          {img && (
            <figure>
              <img src={picture(img.url, 600)} alt={img[l]} />
              <figcaption>{img[l]}</figcaption>
            </figure>
          )}
        </div>
      </div>
    </div>
  );
}
export default function Country(props: Context) {
  const { log, l, cc, book } = props,
    tr = l === 'tr',
    c = byCode[cc],
    ch = book[cc] || emptyChapter(),
    ph = cover(ch);
  const [copied, copy] = useState(false),
    [play, setPlay] = useState(false),
    [index, set] = useState(-1);
  const frames = ch.frames.filter((f) => !f.sample);
  const list = stops(log, cc),
    cities = list.filter((p) => p.k === 'c').length;
  const next = order.filter((k) => k !== cc && log.countries[k]);
  const sample = ph?.sample;
  return (
    <>
      <section className={'at-banner ' + (ph ? '' : 'plain')}>
        {ph && (
          <img
            alt={ph[l]}
            src={picture(ph.url, 1900)}
            style={{ objectPosition: cc === 'TR' ? '50% 36%' : cc === 'KH' ? '50% 43%' : '50% 58%' }}
          />
        )}
        <div className="at-wrap">
          <div className="at-crumb">
            <Link href={atlas}>
              <ArrowLeft size={18} />
              {tr ? 'Seyir Defteri' : 'Travel Log'}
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
              {tr ? 'yer' : 'places'}
              {frames.length > 0 && (
                <>
                  {' '}
                  &nbsp; · &nbsp; {frames.length} {tr ? 'fotoğraf' : 'photographs'}
                </>
              )}
            </p>
            {list.length > 1 && (
              <button className="at-cta" onClick={() => setPlay(true)}>
                <Play size={15} fill="currentColor" />
                {tr ? 'Geziyi oynat' : 'Play journey'}
              </button>
            )}
          </div>
          {ph &&
            (sample ? (
              <a
                className="at-byline"
                href="https://unsplash.com/photos/chureito-pagoda-and-mount-fuji-n--CMLApjfI"
              >
                {tr ? 'Temsili önizleme' : 'Sample image'} · Manuel Cosentino / Unsplash ↗
              </a>
            ) : (
              <button className="at-byline" onClick={() => set(frames.indexOf(ph))}>
                <Expand size={15} />
                {!ph.verified && (tr ? 'Konum adayı · ' : 'Provisional · ')}
                {ph[l]}
              </button>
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
            {sample && (
              <small>
                {tr
                  ? 'Duraklar kayıtlı. Bu kapak, kişisel arşivden bir fotoğraf seçilene kadar yalnızca önizlemede görünür.'
                  : 'Stops are recorded. The cover is a preview image, excluded from the portfolio.'}
              </small>
            )}
            {!ch.caption[l] && <p>{list.map((p) => placeName(p, l)).join(' · ')}</p>}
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
        <Trail key={cc} {...props} play={play} setPlay={setPlay} />
        <div className="at-heading">
          <h2>{tr ? 'Gezi defteri' : 'Travel notes'}</h2>
          <a href={root + '#ulke-' + cc.toLowerCase()}>
            {tr ? 'Bölge haritası' : 'Regional map'} <ArrowUpRight size={17} />
          </a>
        </div>
        <div className="at-metrics">
          {[
            [tr ? 'Kayıtlı durak' : 'Recorded stops', list.length],
            [tr ? 'Bölge' : 'Regions', log.cache[cc]?.slice(0, 2).join(' / ') || '—'],
            [tr ? 'Tarihli gezi' : 'Dated trips', ch.trips.length || '—'],
            [tr ? 'Seyahatte geçen gün' : 'Travel days', days(ch.trips) || '—'],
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
        {next.length > 0 && (
          <>
            <div className="at-heading">
              <h2>{tr ? 'Diğer yolculuklar' : 'More journeys'}</h2>
            </div>
            <div className="at-next">
              {next.map((n) => (
                <Link key={n} href={href(n)}>
                  {byCode[n][l]} <ArrowRight size={22} />
                </Link>
              ))}
            </div>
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
