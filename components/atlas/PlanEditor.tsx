'use client';
import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ArrowLeft, Plus, Trash2, ArrowUp, ArrowDown, X } from 'lucide-react';
import { atlas, world } from '@/lib/atlas/model';
import { suggestedRoute } from '@/lib/atlas/destinations';
import { countryStops } from '@/lib/atlas/countryStops';
import { hasStop, stopNames } from '@/lib/atlas/stopPlan';
import {
  calendarOrder,
  localPlanKey,
  planChange,
  sharedPlans,
  type Plan,
  type PlanList,
} from '@/lib/atlas/plans';
import './plans.css';

const countries = [...world].sort((a, b) => a.tr.localeCompare(b.tr, 'tr'));
const endpoint = '/api/seyir-defteri/atlas';
const empty = (list: PlanList = 'trip'): Plan => ({
  cc: '',
  city: '',
  month: '',
  note: '',
  share: false,
  list,
});
const sections: { list: PlanList; title: string; hint: string; add: string; item: string }[] = [
  {
    list: 'trip',
    title: 'Sıradaki yolculuklar',
    hint: 'Tarihi belli ya da yaklaşan yolculuklar. Ziyaretçiler “Coming up” başlığıyla görür.',
    add: 'Yolculuk ekle',
    item: 'Yolculuk',
  },
  {
    list: 'wish',
    title: 'Yakında görmek istediklerim',
    hint: 'Henüz tarihi olmayan, yakında görmek istediğin ülke, şehir ya da yerler. Ziyaretçiler “Wish to see soon” başlığıyla görür.',
    add: 'Görmek istediğim yeri ekle',
    item: 'İstek',
  },
];
const readLocal = () => JSON.parse(localStorage.getItem(localPlanKey) || '{"rev":0,"entries":[]}');

export default function PlanEditor({ local = false }: { local?: boolean }) {
  const [entries, setEntries] = useState<Plan[]>([]);
  const [rev, version] = useState<number>();
  const [saving, busy] = useState(false);
  const [status, message] = useState('Planlar yükleniyor…');
  const [dirty, edit] = useState(false);
  const [undo, remember] = useState<Plan[]>();
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        let source;
        if (local) source = readLocal();
        else {
          const response = await fetch(endpoint, { cache: 'no-store' });
          if (!response.ok) throw Error();
          source = (await response.json()).planner;
        }
        const data = planChange.parse({ ...source, kind: 'plans' });
        if (!active) return;
        version(data.rev);
        const ordered = calendarOrder(data.entries);
        const params = new URLSearchParams(location.search);
        // Birkaç ülkeyi birden taslağa ekleyen bağlantı: ?ekle=CO,LK,PA:Bocas del Toro&liste=istek&goster=1
        // goster=1 olunca eklenen yerler kaydedilince sitede de görünür. Rotası boş bir satır varsa
        // aynı ülke için yeni satır açılmaz, rota o satıra yazılır.
        const batch = params.get('ekle');
        if (batch) {
          const list: PlanList = params.get('liste') === 'istek' ? 'wish' : 'trip';
          const share = params.get('goster') === '1';
          let added = 0,
            known = 0,
            shown = 0;
          for (const item of batch.split(',').slice(0, 20)) {
            const [code, ...rest] = item.split(':');
            const cc = code.trim().toUpperCase(),
              city = rest.join(':').trim().slice(0, 96);
            if (!countries.some((c) => c.c === cc)) continue;
            const stops = stopNames(city);
            const same = ordered.findIndex(
              (p) => p.cc === cc && stops.every((stop) => hasStop(p, stop)),
            );
            const blank = ordered.findIndex((p) => p.cc === cc && p.list === list && !p.city);
            const at = same >= 0 ? same : city ? blank : -1;
            if (at >= 0) {
              const row = ordered[at];
              const reveal = share && row.list === list && !row.share;
              if (same < 0) added++;
              else if (reveal) shown++;
              else known++;
              ordered[at] = { ...row, city: row.city || city, share: row.share || reveal };
            } else if (ordered.length < 100) {
              ordered.push({ ...empty(list), cc, city, share });
              added++;
            }
          }
          setEntries(ordered.length ? ordered : [empty()]);
          if (added || shown) edit(true);
          const changed = added + shown;
          message(
            (changed
              ? changed +
                (share
                  ? ' yer taslağa eklendi. Kaydet’e basınca sitede de görünür.'
                  : ' yer özel taslağa eklendi. Sitede görünmesini istediklerini işaretleyip kaydet.')
              : 'Eklenecek yeni yer yok.') + (known ? ' ' + known + ' tanesi zaten planlarındaydı.' : ''),
          );
          requestAnimationFrame(() => {
            if (active) history.replaceState(history.state, '', location.pathname);
          });
          return;
        }
        const cc = params.get('ulke');
        if (cc && countries.some((c) => c.c === cc)) {
          const stop = params.has('durak') ? countryStops[cc]?.[Number(params.get('durak'))] : null;
          const existing = ordered.findIndex((p) => p.cc === cc && (!stop || hasStop(p, stop.n)));
          if (existing >= 0) {
            message('Bu ülke zaten planlarında. Mevcut planını açtım.');
          } else if (ordered.length >= 100) {
            message('Plan sınırına ulaştın. Yeni bir ülke eklemek için önce bir satırı kaldır.');
          } else {
            ordered.push({ ...empty(), cc, city: stop?.n || suggestedRoute(cc, 'tr') });
            edit(true);
            message(
              stop
                ? 'Durağı özel taslakta düzenleyip kaydedebilirsin.'
                : 'Önerilen rota özel taslakta. Rotayı düzenleyip ay seçerek kaydedebilirsin.',
            );
          }
          setEntries(ordered.length ? ordered : [empty()]);
          const index = existing >= 0 ? existing : ordered.length - 1;
          requestAnimationFrame(() => {
            if (!active) return;
            history.replaceState(history.state, '', location.pathname);
            document.querySelectorAll<HTMLInputElement>('.plan-row input[type="month"]')[index]?.focus();
          });
          return;
        }
        setEntries(ordered.length ? ordered : [empty()]);
        message(data.entries.length ? 'Kayıtlı planlar yüklendi.' : 'İlk planını ekleyebilirsin.');
      } catch {
        if (active) message('Planlar okunamadı. Kaydetmeden önce sayfayı yenile.');
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [local]);
  useEffect(() => {
    const guard = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    if (dirty) window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [dirty]);
  function change(next: Plan[], removed = false) {
    remember(removed ? entries : undefined);
    setEntries(next);
    message('Kaydedilmemiş değişiklikler var.');
    edit(true);
  }
  function patch(i: number, data: Partial<Plan>) {
    change(entries.map((entry, j) => (i === j ? { ...entry, ...data } : entry)));
  }
  function move(i: number, j: number) {
    const next = [...entries];
    [next[i], next[j]] = [next[j], next[i]];
    change(next);
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    const data = planChange.safeParse({ kind: 'plans', entries, rev });
    if (!data.success) {
      message('Her plan için ülke seç ve varsa tarihi yıl-ay biçiminde gir.');
      return;
    }
    data.data.entries = calendarOrder(data.data.entries);
    const conflict =
      'Planlar başka bir pencerede güncellendi. Bu değişiklikler kaydedilmedi. Sayfayı yenile.';
    busy(true);
    try {
      let nextRev;
      if (local) {
        if (readLocal().rev !== rev) {
          message(conflict);
          return;
        }
        nextRev = data.data.rev + 1;
        localStorage.setItem(localPlanKey, JSON.stringify({ rev: nextRev, entries: data.data.entries }));
      } else {
        const response = await fetch(endpoint, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data.data),
        });
        if (response.status === 409) {
          message(conflict);
          return;
        }
        if (!response.ok) throw Error();
        nextRev = (await response.json()).rev;
      }
      setEntries(data.data.entries);
      version(nextRev);
      remember(undefined);
      edit(false);
      message(local ? 'Yerel önizlemeye kaydedildi. Canlı site değişmedi.' : 'Seyahat planları kaydedildi.');
    } catch {
      message('Kayıt başarısız oldu. Değişikliklerin bu ekranda duruyor.');
    } finally {
      busy(false);
    }
  }
  return (
    <main className="plan-editor" lang="tr">
      <nav>
        <a href={local ? '/seyir-defteri/atolye' : '/admin/seyir-defteri'}>
          <ArrowLeft size={17} /> Seyir Defteri
        </a>
        <Link href={atlas + '#plan'} target="_blank">
          Seyahatname’de gör <ArrowUpRight size={17} />
        </Link>
      </nav>
      <form onSubmit={save}>
        <h1>Seyahat Planım</h1>
        <p>
          {local ? 'Bu önizleme yalnızca bu tarayıcıya kaydedilir. ' : ''}İki listen var: sıradaki
          yolculukların ve yakında görmek istediklerin. Yeni satırlar özeldir. “Ziyaretçilere göster” seçtiğin
          satırlar, notlarıyla birlikte kaydettiğinde Seyahat Planı sekmesinde görünür. Kaydedince satırlar
          takvim sırasına girer; ayı belli olmayanlar en sona gelir.
        </p>
        <fieldset disabled={saving || rev === undefined}>
          {sections.map((section) => {
            const rows = entries
              .map((entry, i) => ({ entry, i }))
              .filter(({ entry }) => entry.list === section.list);
            return (
              <section
                className="plan-list"
                data-list={section.list}
                key={section.list}
                aria-labelledby={'plan-' + section.list}
              >
                <h2 id={'plan-' + section.list}>
                  {section.title} <small>{rows.length}</small>
                </h2>
                <p>{section.hint}</p>
                {rows.map(({ entry, i }, k) => {
                  const prev = rows[k - 1]?.i,
                    next = rows[k + 1]?.i;
                  const label = `${section.item} ${k + 1}`;
                  return (
                    <div className="plan-row" key={i}>
                      <div className="plan-line">
                        <strong>{label}</strong>
                        <button
                          type="button"
                          disabled={prev === undefined || entry.month !== entries[prev].month}
                          title="Aynı aydaki satırları sırala"
                          aria-label={`${label} yukarı`}
                          onClick={() => move(i, prev!)}
                        >
                          <ArrowUp size={17} />
                        </button>
                        <button
                          type="button"
                          disabled={next === undefined || entry.month !== entries[next].month}
                          title="Aynı aydaki satırları sırala"
                          aria-label={`${label} aşağı`}
                          onClick={() => move(i, next!)}
                        >
                          <ArrowDown size={17} />
                        </button>
                        <button
                          type="button"
                          aria-label={`${label} kaldır`}
                          onClick={() =>
                            change(
                              entries.filter((_, j) => j !== i),
                              true,
                            )
                          }
                        >
                          <Trash2 size={16} /> Kaldır
                        </button>
                      </div>
                      <div className="plan-fields">
                        <label>
                          Ülke
                          <select
                            required
                            value={entry.cc}
                            onChange={(e) => patch(i, { cc: e.target.value })}
                          >
                            <option value="">Ülke seç</option>
                            {countries.map((c) => (
                              <option value={c.c} key={c.c}>
                                {c.tr}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          {section.list === 'wish' ? 'Şehir veya yer' : 'Şehir veya rota'}
                          <input
                            value={entry.city}
                            maxLength={96}
                            onChange={(e) => patch(i, { city: e.target.value })}
                          />
                        </label>
                        <div className="plan-month">
                          <label>
                            {section.list === 'wish' ? 'Ay (isteğe bağlı)' : 'Planlanan ay'}
                            <input
                              type="month"
                              value={entry.month}
                              placeholder="YYYY-AA"
                              onChange={(e) => patch(i, { month: e.target.value })}
                            />
                          </label>
                          {/* Telefonun ay seçicisinde silme yok; tarih buradan kaldırılır, boş da kalabilir. */}
                          {entry.month && (
                            <button type="button" className="plan-clear" onClick={() => patch(i, { month: '' })}>
                              <X size={14} aria-hidden /> Tarihi kaldır
                            </button>
                          )}
                        </div>
                      </div>
                      <label>
                        Kısa not
                        <textarea
                          rows={2}
                          maxLength={400}
                          value={entry.note}
                          onChange={(e) => patch(i, { note: e.target.value })}
                        />
                      </label>
                      <div className="plan-line plan-options">
                        <label className="plan-share">
                          <input
                            type="checkbox"
                            checked={entry.share}
                            onChange={(e) => patch(i, { share: e.target.checked })}
                          />
                          {local ? 'Ziyaretçi önizlemesinde göster' : 'Ziyaretçilere göster'}
                        </label>
                        <button
                          type="button"
                          className="plan-move"
                          onClick={() => patch(i, { list: section.list === 'trip' ? 'wish' : 'trip' })}
                        >
                          {section.list === 'trip'
                            ? 'Görmek istediklerime taşı'
                            : 'Sıradaki yolculuklara taşı'}
                        </button>
                      </div>
                    </div>
                  );
                })}
                <div className="plan-line">
                  <button
                    type="button"
                    className="plan-add"
                    disabled={entries.length >= 100}
                    onClick={() => change([...entries, empty(section.list)])}
                  >
                    <Plus size={17} /> {section.add}
                  </button>
                </div>
              </section>
            );
          })}
          {undo && (
            <div className="plan-line">
              <button type="button" onClick={() => change(undo)}>
                Kaldırmayı geri al
              </button>
            </div>
          )}
        </fieldset>
        <footer>
          <div>
            <strong>
              {sharedPlans(entries).length} paylaşılacak · {entries.filter((p) => !p.share).length} özel
            </strong>
            <output aria-live="polite">{status}</output>
          </div>
          <button type="submit" disabled={!dirty || saving || rev === undefined}>
            {saving ? 'Kaydediliyor…' : local ? 'Önizlemeyi kaydet' : 'Değişiklikleri kaydet'}
          </button>
        </footer>
      </form>
    </main>
  );
}
