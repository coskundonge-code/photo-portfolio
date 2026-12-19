'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Globe2, MapPin, Share2, X } from 'lucide-react';
import { Lang, Log, byCode } from '@/lib/atlas/model';
import { SHADES, journey, levelNames, percentOf } from '@/lib/atlas/journey';
import WorldShade, { useWorld } from './WorldShade';
import './journey.css';

const SEEN = 'jr-seen';
const ease = (x: number) => 1 - (1 - x) ** 3;

type Props = {
  log: Log;
  l: Lang;
  open: boolean;
  /** Her artışta sayım baştan oynar (küreden "Özet" ile geri dönüldüğünde). */
  replay: number;
  report: string;
  onClose: () => void;
  onShare: () => void;
};
export default function Intro({ log, l, open, replay, report, onClose, onShare }: Props) {
  const tr = l === 'tr',
    t = (a: string, b: string) => (tr ? a : b);
  const j = useMemo(() => journey(log), [log]);
  const world = useWorld();
  const [p, setP] = useState(1);
  const [state, setState] = useState<'wait' | 'run' | 'done'>('wait');
  const [late, setLate] = useState(false);
  const [instant, setInstant] = useState(false);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    let seen = false;
    try {
      seen = sessionStorage.getItem(SEEN) === '1';
      sessionStorage.setItem(SEEN, '1');
    } catch {}
    // Kart oturumda bir kez kendiliğinden açılır; sonraki ziyaretlerde doğrudan küre gelir.
    // "Özet" düğmesi (replay) kartı her zaman yeniden açar.
    if (seen && !replay) {
      setInstant(true);
      setP(1);
      setState('done');
      onClose();
      // Kapanış kaydırmasız olur; sonraki açılışlar yine kayarak gelir.
      const id = requestAnimationFrame(() => requestAnimationFrame(() => setInstant(false)));
      return () => cancelAnimationFrame(id);
    }
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setP(1);
      setState('done');
      return;
    }
    setP(0);
    setLate(false);
    setState('run');
    // Harita yavaş gelirse sayım onu beklemeden başlar.
    const id = window.setTimeout(() => setLate(true), 2500);
    return () => clearTimeout(id);
  }, [open, replay, onClose]);

  // Harita gelince ya da bekleme süresi dolunca bir kez başlar; ikisi de olursa yeniden başlamaz.
  const ready = !!world || late;
  useEffect(() => {
    if (state !== 'run' || !ready) return;
    let raf = 0;
    // Sayım göz takip edebilsin diye biraz ağır akar (3,6 sn).
    const start = performance.now() + 350,
      span = 3600;
    const step = (now: number) => {
      const x = Math.min(1, Math.max(0, (now - start) / span));
      setP(x);
      if (x < 1) raf = requestAnimationFrame(step);
      else setState('done');
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [state, ready]);

  useEffect(() => {
    if (!open) return;
    // Paylaşım penceresi açıkken Esc yalnız o pencereyi kapatır.
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !document.querySelector('.js-dialog[open]') && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open, onClose]);

  // Odak yalnız kullanıcı "Özet" ile açtığında karta taşınır; ilk açılışta sayfa düzeni bozulmaz.
  useEffect(() => {
    if (open && replay && state === 'done') close.current?.focus({ preventScroll: true });
  }, [open, replay, state]);

  const e = ease(p);
  const count = (n: number) => Math.round(e * n);
  const shown = count(j.countries);
  const names = levelNames(l);
  const top = j.top && byCode[j.top.cc];
  return (
    <section
      className="jr"
      data-state={state}
      data-open={open ? '' : undefined}
      data-instant={instant ? '' : undefined}
      aria-hidden={!open}
      {...(open ? {} : ({ inert: '' } as Record<string, string>))}
      aria-label={t('Seyahat özetim', 'My travel summary')}
    >
      <noscript>
        <style>{'.jr .jr-card{opacity:1!important;transform:none!important}'}</style>
      </noscript>
      <div className="jr-card">
        <button ref={close} className="jr-x" onClick={onClose} aria-label={t('Küreye geç', 'Go to the globe')}>
          <X size={20} />
        </button>
        <p className="jr-kicker">{t('Coşkun Dönge · Seyir Defteri', 'Coşkun Dönge · Travel Log')}</p>
        <p className="sr-only">
          {t(
            `${j.countries} ülke, ${j.cities} şehir, ${j.places} yer, ${j.continents.length} kıta.`,
            `${j.countries} countries, ${j.cities} cities, ${j.places} places, ${j.continents.length} continents.`,
          )}
        </p>
        <div className="jr-head" aria-hidden>
          <b className="jr-num">{shown}</b>
          <div>
            <strong>{t('ülke', shown === 1 ? 'country' : 'countries')}</strong>
            <span>
              {tr ? (
                <>
                  Dünyadaki ülkelerin <em>{percentOf(count(j.share), 'tr')}</em>
                </>
              ) : (
                <>
                  <em>{count(j.share)}%</em> of the world’s countries
                </>
              )}
            </span>
          </div>
        </div>
        <div className="jr-stage">
          <WorldShade
            world={world}
            order={j.order}
            levels={j.levels}
            shown={shown}
            label={t('Gittiğim ülkeler dünya haritasında', 'Countries I have visited on a world map')}
          />
          <dl className="jr-side" aria-hidden>
            <div>
              <dt>{t('Şehir', 'Cities')}</dt>
              <dd>{count(j.cities)}</dd>
            </div>
            <div>
              <dt>{t('Yer', 'Places')}</dt>
              <dd>{count(j.places)}</dd>
            </div>
            <div>
              <dt>{t('Kıta', 'Continents')}</dt>
              <dd>{count(j.continents.length)}</dd>
            </div>
          </dl>
        </div>
        <ul className="jr-legend" aria-label={t('Renklerin anlamı', 'Colour key')}>
          {names.map((name, i) => (
            <li key={name}>
              <i style={{ background: SHADES[i + 1] }} />
              {name}
            </li>
          ))}
        </ul>
        <div className="jr-after">
          {top && j.top && (
            <p className="jr-top">
              <MapPin size={20} strokeWidth={1.8} />
              <span>
                <small>{t('En çok gezdiğim', 'Most explored')}</small>
                <b>{top[l]}</b> · {j.top.cities} {t('şehir', j.top.cities === 1 ? 'city' : 'cities')}
              </span>
            </p>
          )}
          <div className="jr-actions">
            <button className="jr-go" onClick={onClose}>
              <Globe2 size={19} />
              {t('Küreyi keşfet', 'Explore the globe')}
            </button>
            <Link className="jr-link" href={report}>
              {t('Seyahatname', 'Travelogue')}
              <ArrowUpRight size={17} />
            </Link>
            <button className="jr-link" onClick={onShare}>
              <Share2 size={17} />
              {t('Paylaş', 'Share')}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
