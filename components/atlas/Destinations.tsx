import { useMemo, useState } from 'react';
import { ArrowUpRight, CalendarPlus, Check, Search } from 'lucide-react';
import { byCode, continent, Lang, Log, norm, root } from '@/lib/atlas/model';
import { heritageSnapshot, remainingDestinations, suggestedRoute } from '@/lib/atlas/destinations';
import type { PublicPlan } from '@/lib/atlas/plans';

const firstPage = 12;
export default function Destinations({
  log,
  l,
  plans,
  editor,
}: {
  log: Log;
  l: Lang;
  plans: PublicPlan[];
  editor?: string;
}) {
  const tr = l === 'tr';
  const t = (a: string, b: string) => (tr ? a : b);
  const [query, search] = useState('');
  const [area, region] = useState('');
  const [topic, choose] = useState('');
  const [all, expand] = useState(false);
  const remaining = useMemo(() => remainingDestinations(log), [log]);
  const q = norm(query.trim());
  const matches = remaining.filter(({ cc, topics }) => {
    const c = byCode[cc];
    return (
      (!area || c.k === area) &&
      (!topic || topics.includes(topic)) &&
      (!q ||
        norm([c.tr, c.en, cc, c.al, suggestedRoute(cc, 'tr'), suggestedRoute(cc, 'en')].join(' ')).includes(
          q,
        ))
    );
  });
  const themes = {
    a: t('Tarih ve mimari', 'History and architecture'),
    s: t('Sokak', 'Street'),
    n: t('Manzara', 'Landscape'),
    w: t('Yaban hayatı', 'Wildlife'),
  };
  const clear = () => {
    search('');
    region('');
    choose('');
    expand(false);
  };
  return (
    <section data-report="destinations" className="rp-wide rp-next" id="gidilmedik">
      <h3>
        {t('Gidilmedik Ülkeler', 'Countries yet to visit')} · {remaining.length}
      </h3>
      {!remaining.length ? (
        <p>{t('Haritadaki tüm ülkeleri gezdim.', 'I’ve visited every country on the map.')}</p>
      ) : (
        <>
          <details>
            <summary>{t('Ülkeler nasıl sıralandı?', 'How are destinations ranked?')}</summary>
            <p>
              {t(
                'Bu sıralama fotoğraf gezileri için hazırlandı. Haritada ayrı gösterilen adalar ve bölgeler de listeye dahil. Manzara, mimari, sokak yaşamı ve yaban hayatı açısından fotoğraf potansiyelini 35 puan üzerinden değerlendirdik. UNESCO Dünya Mirası alanlarının sayısı en fazla 30 puan getiriyor. İlk alanlar daha etkili, 15 alanla üst sınıra ulaşılıyor.',
                'This ranking for photography trips includes islands and territories shown separately on the map. Our assessment of scenery, architecture, street life and wildlife contributes up to 35 points. UNESCO World Heritage sites add up to 30, with diminishing returns and a cap at 15 sites.',
              )}
            </p>
            <p>
              {t(
                'Önerilen duraklar arasında New7Wonders kazananı varsa 20, yalnızca finalist varsa 10 puan ekleniyor. Lonely Planet’in 2020 seçkisinde ilk 10’a giren bir durak 15 puan getiriyor. Haritadaki uzak, özel erişimli bölgeler sonda. Seyahat öncesi güncel erişim koşullarını kontrol et.',
                'A featured New7Wonders winner adds 20 points, or a finalist alone adds 10. A stop in Lonely Planet’s 2020 top ten adds 15. Remote territories with exceptional access requirements come last. Check current access before travelling.',
              )}
            </p>
            <div className="rp-sources">
              <a href={heritageSnapshot.source} target="_blank" rel="noreferrer">
                UNESCO · {heritageSnapshot.year}
              </a>
              <a href={heritageSnapshot.license} target="_blank" rel="noreferrer">
                {t('Ülke bazında derleme', 'Country aggregates')} · CC BY-SA 4.0
              </a>
              <a href="https://world.new7wonders.com/wonders/" target="_blank" rel="noreferrer">
                New7Wonders · {t('Dünya', 'World')}
              </a>
              <a href="https://nature.new7wonders.com/wonders/" target="_blank" rel="noreferrer">
                New7Wonders · {t('Doğa', 'Nature')}
              </a>
              <a
                href="https://www.independent.co.uk/travel/news-and-advice/petra-jordan-best-travel-list-lonely-planet-b860211.html"
                target="_blank"
                rel="noreferrer"
              >
                Lonely Planet · Ultimate Travel List
              </a>
            </div>
          </details>
          <div className="rp-filters">
            <label>
              <Search size={17} />
              <input
                type="search"
                placeholder={t('Ülke veya durak ara', 'Search country or stop')}
                aria-label={t('Ülke veya durak ara', 'Search country or stop')}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </label>
            <select
              value={area}
              onChange={(e) => region(e.target.value)}
              aria-label={t('Kıta seç', 'Choose continent')}
            >
              <option value="">{t('Tüm kıtalar', 'All continents')}</option>
              {Object.entries(continent).map(([key, name]) => (
                <option key={key} value={key}>
                  {name[l]}
                </option>
              ))}
            </select>
            <select
              value={topic}
              onChange={(e) => choose(e.target.value)}
              aria-label={t('Fotoğraf konusu', 'Photography subject')}
            >
              <option value="">{t('Tüm konular', 'All subjects')}</option>
              {Object.entries(themes).map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
            {(q || area || topic) && <button onClick={clear}>{t('Temizle', 'Clear')}</button>}
          </div>
          {matches.length !== remaining.length && (
            <output>
              {matches.length} {t('sonuç · Genel sıralama korunur', 'results · Overall ranks shown')}
            </output>
          )}
          <ol className="rp-routes">
            {(all ? matches : matches.slice(0, firstPage)).map(({ cc, rank, sites, wonder, pick, photo }) => {
              const name = byCode[cc][l];
              const planned = plans.some((p) => p.cc === cc);
              const action = planned ? t('Planı aç', 'Open plan') : t('Planıma ekle', 'Add to plan');
              const hints = [
                !photo && t('Özel erişim', 'Special access'),
                wonder === 20 && 'New7Wonders',
                wonder === 10 && t('New7Wonders finalisti', 'New7Wonders finalist'),
                pick && t('Lonely Planet ilk 10', 'Lonely Planet top 10'),
                !!sites && t(sites + ' UNESCO alanı', sites + ' UNESCO ' + (sites === 1 ? 'site' : 'sites')),
              ].filter(Boolean);
              return (
                <li key={cc} value={rank} data-cc={cc}>
                  <span className="rp-rank">{String(rank).padStart(2, '0')}</span>
                  <img
                    className="rp-thumb"
                    src={'/earth/countries/t/' + cc + '.webp'}
                    alt=""
                    loading="lazy"
                  />
                  <div>
                    <a href={root + '#ulke-' + cc.toLowerCase()}>
                      {name} <ArrowUpRight size={15} />
                    </a>
                    <span>{suggestedRoute(cc, l)}</span>
                    {hints.length > 0 && <small>{hints.join(' · ')}</small>}
                  </div>
                  {editor && !!photo && (
                    <a
                      className="rp-add"
                      href={editor + '?ulke=' + cc}
                      title={action}
                      aria-label={name + ' · ' + action}
                    >
                      {planned ? <Check size={18} /> : <CalendarPlus size={18} />}
                      <span>{action}</span>
                    </a>
                  )}
                </li>
              );
            })}
          </ol>
          {matches.length > firstPage && (
            <button
              className="rp-expand"
              aria-expanded={all}
              onClick={() => {
                expand(!all);
                if (all) document.getElementById('gidilmedik')?.scrollIntoView();
              }}
            >
              {all
                ? t('İlk 12 ülkeyi göster', 'Show top 12')
                : t('Tümünü göster', 'Show all') + ' · ' + matches.length}
            </button>
          )}
        </>
      )}
    </section>
  );
}
