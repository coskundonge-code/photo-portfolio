import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Check, Landmark, Mountain, Trees, AlertTriangle, type LucideIcon } from 'lucide-react';
import { Lang, Log, byCode, ccList, continent, href, placeName, root } from '@/lib/atlas/model';
import { flags } from '@/lib/atlas/journey';
import {
  heritageMarks,
  loadSites,
  localHeritageKey,
  markedSites,
  noMarks,
  picks,
  siteLink,
  type Kind,
  type Marks,
  type Sites,
} from '@/lib/atlas/heritage';
import counts from '@/lib/atlas/heritage-counts.json';
import './report.css';
import './heritage.css';

const icons: Record<Kind, LucideIcon> = { C: Landmark, N: Trees, M: Mountain };
// Aynı şelalenin iki ülkedeki kaydı: hangi taraftan görülürse görülsün seçkide sayılır.
const twins: Record<number, number[]> = { 303: [355] };
const firstPage = 15;

/** Dünya Mirasları sekmesi: gördüğüm UNESCO alanları, kıta kıta mutlaka görülmesi gerekenler ve sıradaki ülkeler. */
export default function Heritage({
  log,
  l,
  marks = noMarks,
  local,
  owner,
}: {
  log: Log;
  l: Lang;
  marks?: Marks;
  local?: boolean;
  owner?: boolean;
}) {
  const tr = l === 'tr',
    t = (a: string, b: string) => (tr ? a : b);
  const [data, set] = useState<Sites>();
  const [fail, setFail] = useState(false);
  const [everything, expand] = useState(false);
  const [flagSet, setFlags] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    loadSites()
      .then((d) => live && set(d))
      .catch(() => live && setFail(true));
    flags().then((f) => live && setFlags(f));
    return () => {
      live = false;
    };
  }, []);
  // Yerel atölyede düzeltmeler bu tarayıcıda durur; canlı sitede sunucudan gelir.
  const [draft, setDraft] = useState<Marks>();
  useEffect(() => {
    if (!local) return;
    const read = () => {
      try {
        const parsed = heritageMarks.safeParse(JSON.parse(localStorage.getItem(localHeritageKey) || '{}'));
        setDraft(parsed.success ? parsed.data : noMarks);
      } catch {
        setDraft(noMarks);
      }
    };
    read();
    window.addEventListener('storage', read);
    return () => window.removeEventListener('storage', read);
  }, [local]);
  const fixes = draft ?? marks;
  const seen = useMemo(() => (data ? markedSites(log, data.list, fixes) : new Map()), [data, log, fixes]);
  const editor = local ? root + '/atolye/miras' : owner ? '/admin/seyir-defteri/miras' : undefined;
  const kinds = {
    C: t('Kültürel', 'Cultural'),
    N: t('Doğal', 'Natural'),
    M: t('Karma', 'Mixed'),
  };
  const country = (cc: string) => byCode[cc]?.[l] || cc;
  const flag = (cc: string) =>
    flagSet[cc] ? (
      <img
        className="rp-flag"
        src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(flagSet[cc])}
        alt=""
      />
    ) : (
      <i className="rp-flag" />
    );
  if (!data)
    return (
      <div className="hx hx-wait" aria-busy={!fail}>
        <h2>{t('Dünya Mirasları', 'World Heritage')}</h2>
        <p className="at-note">
          {fail
            ? t(
                'Miras listesi yüklenemedi. Sayfayı yenileyip tekrar dene.',
                'The heritage list could not be loaded. Please reload.',
              )
            : t('Miras listesi yükleniyor…', 'Loading the heritage list…')}
        </p>
      </div>
    );

  const codes = ccList(log),
    visited = new Set(codes);
  const byId = new Map(data.list.map((s) => [s.id, s]));
  const mine = data.list.filter((s) => seen.has(s.id));
  const perKind = (k: Kind) => mine.filter((s) => s.kind === k).length;
  const where = new Set(mine.flatMap((s) => s.cc.filter((c) => visited.has(c))));
  const endangered = mine.filter((s) => s.danger).length;
  const isSeen = (id: number) => seen.has(id) || !!twins[id]?.some((x) => seen.has(x));
  const allPicks = Object.values(picks).flat();
  const picked = allPicks.filter(([id]) => isSeen(id)).length;
  // Gittiğim ülkelerde kaçırdıklarım: en çok görülmemiş alanı olan ülkeler önce.
  const missed = codes
    .map((cc) => {
      const all = data.list.filter((s) => s.cc.includes(cc));
      return { cc, all, rest: all.filter((s) => !seen.has(s.id)) };
    })
    .filter((x) => x.rest.length)
    .sort((a, b) => b.rest.length - a.rest.length)
    .slice(0, 8);
  // Mirası en zengin, henüz gitmediğim ülkeler.
  const table = counts.counts as Record<string, number>;
  const richest = Object.entries(table)
    .filter(([cc]) => !visited.has(cc) && byCode[cc])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10);
  const most = richest[0]?.[1] || 1;

  return (
    <div className="hx rp">
      <section className="hx-hero" aria-labelledby="hx-title">
        <div>
          <p className="hx-kicker">UNESCO · {t('Dünya Mirası Listesi', 'World Heritage List')}</p>
          <h2 id="hx-title">{t('Dünya Mirasları', 'World Heritage')}</h2>
          {editor && (
            <a className="hx-edit" href={editor}>
              {t('Gördüklerimi düzenle', 'Edit sites I have seen')} <ArrowUpRight size={15} />
            </a>
          )}
          <p className="hx-lead">
            {t(
              'Gezdiğim yerlerde gördüğüm miras alanları ve sırada bekleyenler.',
              'Heritage sites I have seen on my travels, and the ones still waiting.',
            )}
          </p>
        </div>
        <div className="hx-score">
          <p>
            <b>{mine.length}</b>
            <span>/ {counts.records.toLocaleString(l)}</span>
          </p>
          <small>{t('miras alanı gördüm', 'heritage sites seen')}</small>
          <ul className="hx-kinds">
            {(['C', 'N', 'M'] as Kind[]).map((k) => {
              const I = icons[k];
              return (
                <li key={k}>
                  <I size={15} aria-hidden /> {kinds[k]} <b>{perKind(k)}</b>
                </li>
              );
            })}
            <li>
              {t('Ülke', 'Countries')} <b>{where.size}</b>
            </li>
          </ul>
        </div>
      </section>

      <section className="hx-must" aria-labelledby="hx-must-title">
        <div className="at-heading">
          <h2 id="hx-must-title">
            {t('Mutlaka görülmeli', 'Must-see')}{' '}
            <sup>
              {picked} / {allPicks.length}
            </sup>
          </h2>
        </div>
        <p className="at-note">
          {t(
            'Her kıtadan dünyanın en tanınmış miras alanları. Altın olanları gördüm; diğerleri listemde sırada.',
            'The best-known heritage sites of each continent. The golden ones I have seen; the rest are on my list.',
          )}
        </p>
        {Object.entries(picks).map(([k, list]) => {
          const done = list.filter(([id]) => isSeen(id)).length;
          return (
            <div className="hx-cont" key={k}>
              <h3>
                {continent[k][l]}
                <small>
                  {done} / {list.length}
                </small>
              </h3>
              <ul className="hx-tiles">
                {list.map(([id, nameTr, nameEn]) => {
                  const s = byId.get(id);
                  if (!s) return null;
                  const ok = isSeen(id);
                  const I = icons[s.kind];
                  return (
                    <li key={id} data-seen={ok || undefined}>
                      <a href={siteLink(id)} target="_blank" rel="noreferrer" title={s.name}>
                        <span className="hx-icon">
                          {ok ? <Check size={16} aria-hidden /> : <I size={16} aria-hidden />}
                        </span>
                        <b>{tr ? nameTr : nameEn}</b>
                        <small>
                          {s.cc.map(country).join(' · ')}
                          {ok
                            ? ' · ' + t('Gördüm', 'Seen')
                            : visited.has(s.cc[0])
                              ? ' · ' + t('Ülkesine gittim', 'Been to the country')
                              : ''}
                        </small>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </section>

      <div className="rp-grid">
        <section data-report="heritage-seen" className="rp-wide">
          <h3>
            {t('Gördüklerim', 'Seen')} · {mine.length}
          </h3>
          {mine.length ? (
            <ul className="hx-seen">
              {(everything ? mine : mine.slice(0, firstPage)).map((s) => {
                const p = seen.get(s.id);
                const I = icons[s.kind];
                return (
                  <li key={s.id}>
                    <I size={15} aria-label={kinds[s.kind]} />
                    <span>
                      <a href={siteLink(s.id)} target="_blank" rel="noreferrer">
                        {s.name} ↗
                      </a>
                      <small>
                        {p ? (
                          <>
                            <a href={href(p.cc) + '?durak=' + encodeURIComponent(p.id) + '#rota'}>
                              {placeName(p, l)}
                            </a>{' '}
                            · {country(p.cc)}
                          </>
                        ) : (
                          s.cc.map(country).join(' · ')
                        )}
                        {s.danger && (
                          <em className="hx-danger">
                            {' '}
                            · <AlertTriangle size={12} aria-hidden /> {t('Tehlike altında', 'In danger')}
                          </em>
                        )}
                      </small>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="at-note">
              {t('Henüz eşleşen bir durak yok.', 'No recorded stop matches a site yet.')}
            </p>
          )}
          {mine.length > firstPage && (
            <button className="hx-more" aria-expanded={everything} onClick={() => expand(!everything)}>
              {everything
                ? t('Daha az göster', 'Show fewer')
                : t('Tümünü göster', 'Show all') + ' · ' + mine.length}
            </button>
          )}
          {endangered > 0 && (
            <p className="at-note">
              {tr
                ? `Gördüklerimden ${endangered} tanesi UNESCO’nun tehlike altındaki miras listesinde.`
                : `${endangered} of the sites I have seen are on UNESCO’s List of World Heritage in Danger.`}
            </p>
          )}
        </section>
        <section data-report="heritage-missed">
          <h3>{t('Gittiğim ülkelerde kaçırdıklarım', 'Missed in countries I visited')}</h3>
          <ul className="hx-missed">
            {missed.map(({ cc, all, rest }) => (
              <li key={cc}>
                <details>
                  <summary>
                    {flag(cc)}
                    <span>{country(cc)}</span>
                    <b>
                      {all.length - rest.length} / {all.length}
                    </b>
                    <progress aria-hidden value={all.length - rest.length} max={all.length} />
                  </summary>
                  <ul>
                    {rest.slice(0, 12).map((s) => (
                      <li key={s.id}>
                        <a href={siteLink(s.id)} target="_blank" rel="noreferrer">
                          {s.name} ↗
                        </a>
                      </li>
                    ))}
                    {rest.length > 12 && (
                      <li className="at-note">
                        {tr ? `ve ${rest.length - 12} alan daha` : `and ${rest.length - 12} more`}
                      </li>
                    )}
                  </ul>
                </details>
              </li>
            ))}
          </ul>
          <p className="at-note">
            {t(
              'Bir ülkeye dokununca görmediğim alanlar açılır.',
              'Open a country to see the sites I have not visited yet.',
            )}
          </p>
        </section>
        <section data-report="heritage-next" className="rp-wide">
          <h3>
            {t(
              'Mirası en zengin, henüz gitmediğim ülkeler',
              'Heritage-rich countries I have not visited yet',
            )}
          </h3>
          <ol className="hx-rich">
            {richest.map(([cc, n], i) => (
              <li key={cc}>
                <a href={href(cc)}>
                  <span className="hx-rank">{i + 1}</span>
                  {flag(cc)}
                  <span>
                    <strong>{country(cc)}</strong>
                    <small>{continent[byCode[cc].k][l]}</small>
                  </span>
                  <b>{n}</b>
                  <i style={{ width: Math.round((100 * n) / most) + '%' }} aria-hidden />
                  <ArrowUpRight size={14} aria-hidden />
                </a>
              </li>
            ))}
          </ol>
        </section>
      </div>
      <p className="hx-source">
        {t('Kaynak', 'Source')}:{' '}
        <a href={data.source} target="_blank" rel="noreferrer">
          {t('UNESCO Dünya Mirası Listesi', 'UNESCO World Heritage List')}
        </a>{' '}
        ({data.year}) ·{' '}
        <a href={data.license} target="_blank" rel="noreferrer">
          CC BY-SA 4.0
        </a>
        .{' '}
        {t(
          'Gördüğüm alanlar, kayıtlı duraklarımın alanlara yakınlığından hesaplanır; seçkinin adları kısaltılmıştır.',
          'Seen sites are worked out from how close my recorded stops are; names in the must-see list are shortened.',
        )}
      </p>
    </div>
  );
}
