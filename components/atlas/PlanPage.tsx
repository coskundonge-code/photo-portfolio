import { useEffect, useState } from 'react';
import { ArrowUpRight, CalendarDays, Sparkles } from 'lucide-react';
import { Lang, Log, byCode, ccList, href, root } from '@/lib/atlas/model';
import { calendarOrder, type PublicPlan } from '@/lib/atlas/plans';
import { NextGoal, Neighbours } from '@/components/journey/JourneyReport';
import Destinations from './Destinations';
import './report.css';
import '@/components/journey/journey-report.css';

/** Seyahat Planı sekmesi: sıradaki yolculuklar, ülke sayısı hedefi, komşu ülkeler ve gidilmedik yerler. */
export default function PlanPage({
  log,
  l,
  local,
  owner,
  plans,
}: {
  log: Log;
  l: Lang;
  local?: boolean;
  owner?: boolean;
  plans: PublicPlan[];
}) {
  const [preview, setPreview] = useState<PublicPlan[]>();
  useEffect(() => {
    if (!local) return;
    let active = true;
    const refresh = async () => {
      const { localPlanKey, planChange, sharedPlans } = await import('@/lib/atlas/plans');
      if (!active) return;
      try {
        const stored = JSON.parse(localStorage.getItem(localPlanKey) || '{}');
        const parsed = planChange.safeParse({ ...stored, kind: 'plans' });
        setPreview(parsed.success ? sharedPlans(parsed.data.entries) : []);
      } catch {
        setPreview([]);
      }
    };
    refresh();
    window.addEventListener('storage', refresh);
    return () => {
      active = false;
      window.removeEventListener('storage', refresh);
    };
  }, [local]);
  const upcoming = calendarOrder(preview ?? plans);
  const trips = upcoming.filter((p) => p.list !== 'wish'),
    wishes = upcoming.filter((p) => p.list === 'wish');
  const editor = local ? root + '/atolye/plan' : owner ? '/admin/seyir-defteri/plan' : undefined;
  const tr = l === 'tr',
    t = (a: string, b: string) => (tr ? a : b);
  const codes = ccList(log);
  const country = (cc: string) => byCode[cc]?.[l] || cc;
  function PlanCard({ plan: { cc, city, month, note } }: { plan: PublicPlan }) {
    return (
      <article className="rp-plan">
        <img className="rp-thumb" src={'/earth/countries/t/' + cc + '.webp'} alt="" loading="lazy" />
        <div className="rp-plan-body">
          <div>
            <a href={href(cc)}>
              {country(cc)} <ArrowUpRight size={15} />
            </a>
            {month && (
              <time dateTime={month}>
                {new Date(month + '-01T12:00:00Z').toLocaleDateString(l, {
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'UTC',
                })}
              </time>
            )}
          </div>
          {city && <span>{city}</span>}
          {note && <p>{note}</p>}
          {codes.includes(cc) && <small className="rp-again">{t('Yeniden gidiyorum', 'Going back')}</small>}
        </div>
      </article>
    );
  }
  return (
    <div className="rp">
      <div className="at-heading">
        <h2>{t('Seyahat Planı', 'Travel plan')}</h2>
        {editor && (
          <a className="rp-edit" href={editor}>
            {t('Planları düzenle', 'Edit plans')} <ArrowUpRight size={15} />
          </a>
        )}
      </div>
      <div className="rp-plan-top jx">
        <div className="rp-plan-left">
          <section
            data-report="plans"
            id="plan"
            className="rp-plans"
            data-ready={!local || preview !== undefined || undefined}
          >
            <h3>
              <CalendarDays size={20} aria-hidden /> {t('Sıradaki yolculuklar', 'Coming up')}
            </h3>
            {trips.length === 0 ? (
              <p className="at-note">
                {t('Henüz paylaşılmış bir plan yok.', 'No plans have been shared yet.')}
              </p>
            ) : (
              trips.map((p, i) => <PlanCard key={i} plan={p} />)
            )}
          </section>
          {(wishes.length > 0 || editor) && (
            <section data-report="wishes" id="istek" className="rp-plans rp-wishes">
              <h3>
                <Sparkles size={20} aria-hidden /> {t('Yakında görmek istediklerim', 'Wish to see soon')}
              </h3>
              {wishes.length === 0 ? (
                <p className="at-note">
                  {t(
                    'Liste boş. “Planları düzenle”den görmek istediğin yerleri ekleyebilirsin.',
                    'The list is empty. Add places from “Edit plans”.',
                  )}
                </p>
              ) : (
                wishes.map((p, i) => <PlanCard key={i} plan={p} />)
              )}
            </section>
          )}
          <Neighbours log={log} l={l} />
        </div>
        <NextGoal log={log} l={l} plans={upcoming} />
      </div>
      <div className="rp-grid">
        <Destinations log={log} l={l} plans={upcoming} editor={editor} />
      </div>
      <p className="at-note rp-photo-note">
        {t(
          'Ülke fotoğrafları temsilidir · Wikimedia Commons · ',
          'Country photos are representative · Wikimedia Commons · ',
        )}
        <a href="/earth/countries/credits.json" target="_blank" rel="noreferrer">
          {t('Yazarlar ve lisanslar', 'Authors and licences')} ↗
        </a>
      </p>
    </div>
  );
}
