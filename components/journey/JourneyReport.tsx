'use client';
import { useEffect, useMemo, useState } from 'react';
import { Share2 } from 'lucide-react';
import { travelStats } from '@/lib/atlas/statistics';
import {
  alphabet,
  continentName,
  flags,
  initials,
  journey,
  levelNames,
  nextGoal,
  percentOf,
  possessive,
  roundTrips,
  SHADES,
  travellerType,
} from '@/lib/atlas/journey';
import { byCode, ccList, href, Lang, Log } from '@/lib/atlas/model';
import type { PublicPlan } from '@/lib/atlas/plans';
import WorldShade, { useWorld } from './WorldShade';
import CountryCloseup from './CountryCloseup';
import ShareDialog from './ShareDialog';
import './journey-report.css';

const EARTH = 40075,
  MOON = 384400;

function Ring({ value, label, sub }: { value: number; label: string; sub: string }) {
  const r = 42,
    c = 2 * Math.PI * r,
    v = Math.max(0, Math.min(1, value));
  return (
    <figure className="jx-ring">
      <svg viewBox="0 0 100 100" aria-hidden>
        <circle r={r} cx="50" cy="50" />
        <circle r={r} cx="50" cy="50" data-on strokeDasharray={`${v * c} ${c}`} />
      </svg>
      <figcaption>
        <b>{label}</b>
        <span>{sub}</span>
      </figcaption>
    </figure>
  );
}

const MONTHS = {
  tr: ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};

export default function JourneyReport({ log, l, plans = [] }: { log: Log; l: Lang; plans?: PublicPlan[] }) {
  const tr = l === 'tr',
    t = (a: string, b: string) => (tr ? a : b);
  const j = useMemo(() => journey(log), [log]);
  const o = useMemo(() => travelStats(log), [log]);
  const world = useWorld();
  const [sharing, share] = useState(false);
  const [flagSet, setFlags] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    flags().then((f) => live && setFlags(f));
    return () => {
      live = false;
    };
  }, []);
  if (!j.countries) return null;

  const fmt = (n: number, d = 0) => n.toLocaleString(l, { maximumFractionDigits: d, minimumFractionDigits: 0 });
  const pct = (n: number, d: number) => {
    const v = d ? (100 * n) / d : 0;
    const s = fmt(v > 0 && v < 10 ? Math.round(v * 10) / 10 : Math.round(v), 1);
    return tr ? '%' + s : s + '%';
  };
  const type = travellerType(j.continents.length, l);
  const names = levelNames(l);
  const km = roundTrips(log);
  const span = (hours: number) => {
    const day = hours / 24;
    if (hours < 48) return `${fmt(hours)} ${t('saat', 'hours')}`;
    if (day < 60) return `${fmt(day)} ${t('gün', 'days')}`;
    if (day < 730) return `${fmt(day / 30.4, 1)} ${t('ay', 'months')}`;
    return `${fmt(day / 365, 1)} ${t('yıl', 'years')}`;
  };
  const speeds: [string, number][] = [
    [t('Uçakla', 'By plane'), 900],
    [t('Arabayla', 'By car'), 100],
    [t('Bisikletle', 'By bike'), 20],
    [t('Yürüyerek', 'On foot'), 5],
  ];
  const goal = nextGoal(j.countries);
  const letters = alphabet(l);
  const have = initials(log, l);
  const got = letters.filter((x) => have.has(x)).length;
  const levelCount = (k: number) => Object.values(j.levels).filter((v) => v === k).length;
  const neighbours = o.nb.slice(0, 12);
  // Hedefe giden yol: önce paylaşılan planlar, sonra gittiğim ülkelere en çok komşu olanlar.
  const seen = new Set(ccList(log));
  const candidates: { cc: string; note: string }[] = [];
  for (const p of plans) {
    if (seen.has(p.cc) || candidates.some((c) => c.cc === p.cc) || !byCode[p.cc]) continue;
    const [y, m] = (p.month || '').split('-').map(Number);
    const when = y && m ? `${MONTHS[l][m - 1]} ${y}` : '';
    candidates.push({ cc: p.cc, note: t('Planlı', 'Planned') + (when ? ' · ' + when : '') });
  }
  for (const [cc, k] of o.nb) {
    if (candidates.length >= 3) break;
    if (candidates.some((c) => c.cc === cc)) continue;
    candidates.push({
      cc,
      note: tr ? `Gittiğim ${k} ülkeye komşu` : `Borders ${k} countr${k === 1 ? 'y' : 'ies'} I visited`,
    });
  }
  const flagImg = (cc: string) =>
    flagSet[cc] ? (
      <img className="jx-flag" src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(flagSet[cc])} alt="" />
    ) : (
      <span className="jx-flag jx-flag-empty">{cc}</span>
    );

  return (
    <section className="jx" aria-labelledby="jx-title">
      <h3 id="jx-title" className="jx-title">
        {t('Seyahat raporum', 'My travel report')}
      </h3>
      <div className="jx-grid">
        <article className="jx-card jx-hero">
          <p className="jx-kicker">{t('Bugüne kadar', 'So far')}</p>
          <div className="jx-hero-head">
            <b className="jx-big">{j.countries}</b>
            <div>
              <strong>{t('ülke', j.countries === 1 ? 'country' : 'countries')}</strong>
              <span>
                {tr ? (
                  <>
                    Dünyadaki ülkelerin <em>{percentOf(j.share, l)}</em>
                  </>
                ) : (
                  <>
                    <em>{percentOf(j.share, l)}</em> of the world’s countries
                  </>
                )}
              </span>
            </div>
          </div>
          <WorldShade
            world={world}
            order={j.order}
            levels={j.levels}
            shown={j.order.length}
            label={t('Gittiğim ülkeler haritada', 'Countries I have visited on the map')}
            className="jx-map"
          />
          <div className="jx-hero-foot">
            <dl>
              <div>
                <dt>{t('Şehir', 'Cities')}</dt>
                <dd>{j.cities}</dd>
              </div>
              <div>
                <dt>{t('Yer', 'Places')}</dt>
                <dd>{j.places}</dd>
              </div>
              <div>
                <dt>{t('Kıta', 'Continents')}</dt>
                <dd>{j.continents.length}</dd>
              </div>
            </dl>
            <button className="jx-share" onClick={() => share(true)}>
              <Share2 size={17} />
              {t('Görsel olarak paylaş', 'Share as image')}
            </button>
          </div>
          <ul className="jx-legend" aria-label={t('Renklerin anlamı', 'Colour key')}>
            {names.map((n, k) => (
              <li key={n}>
                <i style={{ background: SHADES[k + 1] }} />
                {n} <b>{levelCount(k + 1)}</b>
              </li>
            ))}
          </ul>
        </article>

        <article className="jx-card jx-type">
          <p className="jx-label">{t('Gezgin tipim', 'My traveller type')}</p>
          <h4>{type.title}</h4>
          <p>{type.text}</p>
          <ul className="jx-chips">
            {j.continents.map((k) => (
              <li key={k}>{continentName(k, l)}</li>
            ))}
          </ul>
        </article>

        <article className="jx-card jx-world">
          <p className="jx-label">{t('Dünya ve ben', 'The world and me')}</p>
          <div className="jx-rings">
            <Ring value={o.n / (o.all || 1)} label={pct(o.n, o.all)} sub={t('ülkeler', 'countries')} />
            <Ring value={o.area / (o.areaAll || 1)} label={pct(o.area, o.areaAll)} sub={t('kara yüzölçümü', 'land area')} />
            <Ring value={o.pop / (o.popAll || 1)} label={pct(o.pop, o.popAll)} sub={t('dünya nüfusu', 'world population')} />
          </div>
        </article>

        <article className="jx-card jx-goal">
          <p className="jx-label">{t('Sonraki hedefim', 'My next goal')}</p>
          <p className="jx-goal-num">
            <b>{goal}</b> {t('ülke', 'countries')}
          </p>
          <div className="jx-bar" aria-hidden>
            <span style={{ width: `${Math.round((100 * j.countries) / goal)}%` }} />
          </div>
          <p className="jx-muted">
            {tr
              ? `${goal - j.countries} ülke kaldı · şu an ${j.countries}`
              : `${goal - j.countries} to go · now ${j.countries}`}
          </p>
          {candidates.length > 0 && (
            <>
              <p className="jx-label jx-sub">{t('Sıradaki adaylar', 'Next candidates')}</p>
              <ul className="jx-cands">
                {candidates.slice(0, 3).map(({ cc, note }) => (
                  <li key={cc}>
                    <a href={href(cc)}>
                      {flagImg(cc)}
                      <span>
                        <b>{byCode[cc][l]}</b>
                        <small>{note}</small>
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
        </article>

        <article className="jx-card jx-km">
          <p className="jx-label">{t('Kilometre defteri', 'Distance log')}</p>
          <p className="jx-km-big">
            <b>{fmt(Math.round(km / 1000) * 1000)}</b> km
          </p>
          <p className="jx-muted">
            {t(
              'Evden her ülkeye kuş uçuşu gidip dönseydim',
              'Flying home and back to every country, as the crow flies',
            )}
          </p>
          <ul className="jx-facts">
            <li>
              <b>{fmt(km / EARTH, 1)}×</b> {t('Dünya’nın çevresi', 'around the Earth')}
            </li>
            <li>
              {km >= MOON ? (
                <>
                  <b>{fmt(km / MOON, 1)}×</b> {t('Dünya ile Ay arası', 'the Earth–Moon distance')}
                </>
              ) : (
                <>
                  <b>{pct(km, MOON)}</b> {t('Dünya ile Ay arasının', 'of the way to the Moon')}
                </>
              )}
            </li>
          </ul>
          <p className="jx-label jx-sub">{t('Durmadan gitseydim', 'Non-stop, it would take')}</p>
          <ul className="jx-speeds">
            {speeds.map(([label, v]) => (
              <li key={label}>
                <span>{label}</span>
                <b>{span(km / v)}</b>
              </li>
            ))}
          </ul>
        </article>

        <article className="jx-card jx-abc">
          <p className="jx-label">{t('Harf harf ülkelerim', 'Countries letter by letter')}</p>
          <p className="jx-muted">
            {tr
              ? `Gittiğim ülkelerin baş harfleri · ${letters.length} harften ${got}’${possessive(got)}`
              : `Initials of the countries I visited · ${got} of ${letters.length} letters`}
          </p>
          <ol className="jx-letters">
            {letters.map((x) => (
              <li key={x} data-on={have.has(x) || undefined}>
                {x}
              </li>
            ))}
          </ol>
        </article>

        {neighbours.length > 0 && (
          <article className="jx-card jx-near">
            <p className="jx-label">{t('Sınırın öte yanı', 'Just across the border')}</p>
            <p className="jx-muted">
              {tr
                ? `Gittiğim ülkelere sınırı olan ama henüz görmediğim ${o.nb.length} ülke`
                : `${o.nb.length} countries next to ones I have visited, still waiting`}
            </p>
            <ul className="jx-near-list">
              {neighbours.map(([cc]) => (
                <li key={cc}>
                  <a href={href(cc)}>
                    {flagImg(cc)}
                    {byCode[cc]?.[l] || cc}
                  </a>
                </li>
              ))}
            </ul>
          </article>
        )}

        <CountryCloseup log={log} l={l} j={j} />
      </div>
      <ShareDialog log={log} l={l} open={sharing} onClose={() => share(false)} />
    </section>
  );
}
