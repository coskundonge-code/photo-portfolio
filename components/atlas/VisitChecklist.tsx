'use client';

import { useEffect, useMemo, useState } from 'react';
import { Camera, Check, ChevronDown, Search } from 'lucide-react';
import { byCode, continent, norm, stops, world, type Book, type Log } from '@/lib/atlas/model';
import {
  applyChoices,
  chapterPoints,
  cityKey,
  marked,
  matchedCities,
  type Changes,
  type CityRow,
  type Selection,
} from '@/lib/atlas/checklist';
import { getCityCatalog, saveVisitChanges, type CityCatalog, type VisitRecord } from '@/lib/atlas/visits';

const countries = [...world].sort((a, b) => a.tr.localeCompare(b.tr, 'tr'));
// Kıta sırası ve toplamları Seyahatname'deki kıta istatistiğiyle aynı (travelStats: Object.keys(continent)).
const continents = Object.keys(continent).map((k) => ({
  k,
  all: world.filter((c) => c.k === k).length,
}));
const empty: Selection = { add: [], remove: [] };
const number = (n: number) => n.toLocaleString('tr-TR');

function Cities({
  cc,
  items,
  locked,
  choice,
  update,
}: {
  cc: string;
  items: CityRow[];
  locked: Set<string>;
  choice: Selection;
  update: (next: Selection) => void;
}) {
  const [q, search] = useState('');
  const [only, selected] = useState(false);
  const [limit, more] = useState(240);
  const added = new Set(choice.add.map(cityKey));
  const removed = new Set(choice.remove);
  const term = norm(q.trim());
  const list = items.filter(
    (item) =>
      (!only || (item.place ? !removed.has(item.place.id) : added.has(cityKey(item.source)))) &&
      item.search.includes(term),
  );
  if (!items.length) return <p>Şehir düzeyinde doğrulanmış bir kayıt yok. Ülke adının yanındaki kutuyu işaretleyebilirsin.</p>;
  return (
    <>
      <div className="vc-search">
        <label>
          <Search size={16} />
          <input
            type="search"
            aria-label="Şehir ara"
            placeholder={number(items.length) + (cc === 'TR' ? ' ilde ara' : ' şehirde ara')}
            value={q}
            onChange={(e) => {
              search(e.target.value);
              more(240);
            }}
          />
        </label>
        <button
          type="button"
          aria-pressed={only}
          onClick={() => {
            selected(!only);
            more(240);
          }}
        >
          Seçilenler
        </button>
      </div>
      <div
        key={term + only}
        className="vc-cities"
        onScroll={(e) => {
          const el = e.currentTarget;
          if (limit < list.length && el.scrollHeight - el.scrollTop - el.clientHeight < 250)
            more(limit + 240);
        }}
      >
        {!list.length && (
          <p>
            {only
              ? 'Bu seçimde şehir yok.'
              : 'Eşleşen şehir yok. Ziyaretlerim bölümünden elle ekleyebilirsin.'}
          </p>
        )}
        {list.slice(0, limit).map(({ source, name, place, detail, grouped }) => {
          const key = cityKey(source);
          const checked = place ? !removed.has(place.id) : added.has(key);
          const fixed =
            grouped || (place && (locked.has(place.id) || !!place.also?.length || place.cc !== cc));
          return (
            <label key={key} className={checked ? 'is-set' : ''}>
              <input
                type="checkbox"
                disabled={!!fixed}
                checked={checked}
                onChange={() => {
                  if (place)
                    update({
                      ...choice,
                      remove: checked
                        ? [...choice.remove, place.id]
                        : choice.remove.filter((id) => id !== place.id),
                    });
                  else
                    update({
                      ...choice,
                      add: checked
                        ? choice.add.filter((row) => cityKey(row) !== key)
                        : [...choice.add, source],
                    });
                }}
              />
              <span>
                {name}
                {detail && <small>{detail}</small>}
                {fixed && <small>Bağlı kayıt</small>}
              </span>
            </label>
          );
        })}
        {limit < list.length && (
          <button type="button" onClick={() => more(limit + 240)}>
            Devamını göster
          </button>
        )}
      </div>
    </>
  );
}

function visitCount(log: Log, changes: Changes, counts: Record<string, number>) {
  let visited = 0,
    cities = 0;
  for (const c of countries) {
    if (marked(log, c.c, changes[c.c])) visited++;
    cities += counts[c.c];
    const change = changes[c.c];
    if (change) cities += change.add.length - change.remove.length;
  }
  return number(visited) + ' ülke · ' + number(cities) + ' şehir';
}

type Props = {
  record: VisitRecord;
  local: boolean;
  change: (next: VisitRecord) => void;
  ready: boolean;
  book: Book;
  publishedPoints: Record<string, string[]>;
  pending: string[];
  visits: (cc: string) => void;
};
export default function VisitChecklist({
  record,
  local,
  change,
  book,
  ready,
  visits,
  pending,
  publishedPoints,
}: Props) {
  const log = record.data;
  const [expanded, expand] = useState('');
  const [q, search] = useState('');
  const [filter, show] = useState('all');
  const [changes, set] = useState<Changes>({});
  const [busy, wait] = useState(false);
  const [notice, tell] = useState('');
  const [error, alert] = useState('');
  const [confirm, review] = useState(false);
  const [catalog, setCatalog] = useState<CityCatalog>();
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const [folds, fold] = useState<Record<string, boolean>>({});
  useEffect(() => {
    let active = true;
    getCityCatalog().then(
      (data) => {
        if (active) setCatalog(data);
      },
      () => {
        if (active) fail(true);
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);
  const dirty = Object.keys(changes);
  const locked = useMemo(() => {
    const fixed = new Set<string>();
    for (const [cc, ch] of Object.entries(book)) {
      fixed.add(cc);
      for (const id of chapterPoints(ch)) fixed.add(id);
    }
    for (const [cc, ids] of Object.entries(publishedPoints)) {
      fixed.add(cc);
      for (const id of ids) fixed.add(id);
    }
    for (const p of log.places) {
      if (pending.includes(p.cc) || (p.cc === log.owner.home.cc && norm(p.n) === norm(log.owner.home.n)))
        fixed.add(p.id);
    }
    return fixed;
  }, [book, log, pending, publishedPoints]);
  const index = useMemo(() => Object.fromEntries(countries.map(({ c }) => [c, stops(log, c)])), [log]);
  const matched = useMemo(() => {
    if (!catalog) return {};
    return Object.fromEntries(
      countries.map(({ c }) => [
        c,
        matchedCities(catalog.cities[c], index[c], c === 'TR' ? catalog.provinceOf : undefined),
      ]),
    );
  }, [catalog, index]);
  const counts = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(matched).map(([cc, rows]) => [cc, rows.filter((row) => row.place).length]),
      ),
    [matched],
  );
  useEffect(() => {
    if (!Object.keys(changes).length) return;
    function guard(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = '';
    }
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [changes]);
  if (failed)
    return (
      <div role="alert">
        Şehir listesi yüklenemedi.{' '}
        <button
          onClick={() => {
            fail(false);
            retry(attempt + 1);
          }}
        >
          Tekrar dene
        </button>
      </div>
    );
  if (!catalog) return <p role="status">Şehirler yükleniyor…</p>;
  const summary = visitCount(log, changes, counts);
  const groupedVisits =
    log.places.filter((p) => p.k === 'c').length > Object.values(counts).reduce((n, v) => n + v, 0);
  const term = norm(q.trim());
  const shown = countries.filter((c) => {
    const visited = marked(log, c.c, changes[c.c]);
    if ((filter === 'visited' && !visited) || (filter === 'changes' && !changes[c.c])) return false;
    return !term || norm([c.c, c.tr, c.en, c.al].join(' ')).includes(term);
  });
  // Kıtalar kapalı başlar. Aramada ve "Değişenler" filtresinde eşleşenler, açık ülkenin kıtası her zaman açık.
  const target = byCode[expanded]?.k ?? '';
  const auto = !!term || filter === 'changes';
  const groups = continents
    .map(({ k, all }) => ({
      k,
      all,
      v: countries.filter((c) => c.k === k && marked(log, c.c, changes[c.c])).length,
      list: shown.filter((c) => c.k === k),
    }))
    .filter((g) => g.list.length);
  const removed = dirty.flatMap((cc) => {
    const ids = changes[cc].remove;
    const names = index[cc].filter((p) => ids.includes(p.id)).map((p) => p.n);
    if (!marked(log, cc, changes[cc])) names.push(countries.find((c) => c.c === cc)!.tr);
    return names;
  });
  function update(cc: string, choice: Selection) {
    const next = { ...changes };
    if (
      !choice.add.length &&
      !choice.remove.length &&
      marked(log, cc, choice) === (log.countries[cc]?.s === 'v')
    )
      delete next[cc];
    else next[cc] = choice;
    set(next);
    review(false);
    tell('');
    alert('');
  }
  async function save() {
    if (!dirty.length || busy) return;
    if (removed.length && !confirm) {
      review(true);
      return;
    }
    wait(true);
    alert('');
    try {
      const data = applyChoices(log, changes, locked);
      change(await saveVisitChanges(record, local, data, dirty));
      set({});
      review(false);
      show('all');
      tell(
        local
          ? 'Seçimler yerel önizlemeye kaydedildi.'
          : 'Seçimler kaydedildi. Harita ve Seyahatname güncellendi.',
      );
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Kayıt başarısız. Seçimlerin korunuyor.');
    } finally {
      wait(false);
    }
  }
  function countryRow(c: (typeof countries)[number]) {
    const cc = c.c,
      choice = changes[cc] ?? empty,
      list = index[cc],
      visited = marked(log, cc, choice);
    const isOpen = expanded === cc;
    const count = counts[cc] + choice.add.length - choice.remove.length;
    const linked =
      visited &&
      (locked.has(cc) ||
        !!log.countries[cc]?.note ||
        cc === log.owner.home.cc ||
        list.length > counts[cc]);
    const hint = linked
      ? 'Bağlı kayıtları olan ülke korunuyor.'
      : count
        ? 'Ülke seçimini kaldırmak için önce şehirlerin işaretlerini kaldır.'
        : '';
    return (
      <div key={cc} className={'vc-country' + (isOpen ? ' expanded' : '')}>
        <div className="vc-line">
          <label title={hint || c.tr}>
            <input
              aria-label={c.tr + ' ziyaret edildi'}
              checked={visited}
              type="checkbox"
              disabled={!!hint || (!ready && visited && log.countries[cc]?.s === 'v')}
              onChange={() => update(cc, { ...choice, country: !visited })}
            />
          </label>
          <button
            className="vc-open"
            type="button"
            aria-expanded={isOpen}
            onClick={() => {
              expand(isOpen ? '' : cc);
              // Açılan ülkenin kıtası, ülke sonradan kapansa da açık kalır.
              if (!isOpen) fold({ ...folds, [c.k]: true });
            }}
          >
            <strong>{c.tr}</strong>
            {changes[cc] && <span className="vc-change">Değişti</span>}
            <span>
              {cc === 'TR'
                ? count + ' / 81 il'
                : count
                  ? number(count) + ' şehir'
                  : visited
                    ? 'Gittim'
                    : ''}
            </span>
            <ChevronDown size={18} />
          </button>
        </div>
        {isOpen && (
          <div className="vc-inner">
            <Cities
              cc={cc}
              items={matched[cc]}
              choice={choice}
              locked={locked}
              update={(choice) => update(cc, choice)}
            />
            <div className="vs-line">
              <small>{hint || 'Ülkeyi şehir seçmeden de işaretleyebilirsin.'}</small>
              {log.countries[cc]?.s === 'v' && !dirty.length && (
                <button onClick={() => visits(cc)}>
                  <Camera size={16} /> Fotoğraf ve şehir düzenle
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="vc">
      <div className="as-head">
        <h1>Ülkeler ve şehirler</h1>
        <button type="button" disabled={!!dirty.length} onClick={() => visits('')}>
          <Camera size={17} /> Ziyaretlerim ve fotoğraflar
        </button>
      </div>
      <p>
        Kıta adına dokunarak ülkeleri, ülke adına dokunarak şehirleri aç. Bir şehir seçtiğinde ülkesi de
        işaretlenir. Farklı ülkelerdeki seçimlerini birlikte kaydedebilirsin.
      </p>
      <fieldset disabled={busy}>
        <div className="vc-search">
          <label>
            <Search size={17} />
            <input
              type="search"
              aria-label="Ülke ara"
              placeholder="Ülke ara"
              value={q}
              onChange={(e) => {
                search(e.target.value);
                fold(target ? { [target]: true } : {});
              }}
            />
          </label>
          <select
            aria-label="Ülke filtresi"
            value={filter}
            onChange={(e) => {
              show(e.target.value);
              fold(target ? { [target]: true } : {});
            }}
          >
            <option value="all">Tüm ülkeler ({countries.length})</option>
            <option value="visited">Gittiklerim</option>
            <option value="changes">Değişenler ({dirty.length})</option>
          </select>
        </div>
        <div className="vc-summary" role="status">
          <strong>{summary}</strong>
          {groupedVisits && !notice && (
            <small>Türkiye’de her il bir kez sayılır. Diğer durakların Ziyaretlerim bölümünde korunur.</small>
          )}
          {notice && <span>{notice}</span>}
        </div>
        {!shown.length && <p>Bu filtrede ülke bulunamadı.</p>}
        {groups.map(({ k, all, v, list }) => {
          const opened = k === target || (folds[k] ?? auto);
          return (
            <div className="vs-cont" key={k} data-continent={k}>
              <h2 className="vs-cont-title">
                <button
                  type="button"
                  className="vs-cont-toggle"
                  aria-expanded={opened}
                  aria-controls={'vc-cont-' + k}
                  onClick={() => {
                    if (opened && k === target) expand('');
                    fold({ ...folds, [k]: !opened });
                  }}
                >
                  <strong>{continent[k].tr}</strong>
                  <span className="vs-cont-count">
                    <b>{v}</b> / {all} ülke
                  </span>
                  <ChevronDown size={18} />
                  <span className="vs-cont-meter" aria-hidden="true">
                    <span style={{ width: (all ? (v / all) * 100 : 0) + '%' }} />
                  </span>
                </button>
              </h2>
              <div className="vs-cont-list" id={'vc-cont-' + k} hidden={!opened}>
                {list.map(countryRow)}
              </div>
            </div>
          );
        })}
      </fieldset>
      <small>
        Şehirler{' '}
        <a href="/seyir-defteri/data/visit-cities.json" download>
          Veri
        </a>{' '}
        ·{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          © OpenStreetMap katkıcıları
        </a>
        ,{' '}
        <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer">
          Overture Maps Foundation
        </a>{' '}
        ·{' '}
        <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">
          ODbL 1.0
        </a>{' '}
        ·{' '}
        <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">
          GeoNames
        </a>{' '}
        ·{' '}
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>{' '}
        · Türkçe adlarla düzenlendi.
      </small>
      {!!dirty.length && (
        <div className="vc-save">
          {error && <div role="alert">{error}</div>}
          {confirm && (
            <div role="alert">
              Ziyaret listesinden çıkarılacak kayıtlar ({removed.length}) · {removed.join(', ')}
            </div>
          )}
          <strong>{summary}</strong>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              set({});
              review(false);
              alert('');
              show('all');
            }}
          >
            Vazgeç
          </button>
          <button
            type="button"
            className="primary"
            disabled={busy || (!ready && !!removed.length)}
            onClick={save}
          >
            <Check size={16} />
            {busy ? 'Kaydediliyor…' : confirm ? 'Çıkarmayı onayla ve kaydet' : 'Seçimleri kaydet'}
          </button>
        </div>
      )}
    </div>
  );
}
