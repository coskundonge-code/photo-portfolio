'use client';

import { useEffect, useMemo, useState } from 'react';
import { Camera, Check, ChevronDown, Search } from 'lucide-react';
import { norm, stops, world, type Book, type Log, type Place } from '@/lib/atlas/model';
import {
  applyChoices,
  chapterPoints,
  marked,
  matchedCities,
  type Changes,
  type GazetteerRow,
  type Selection,
} from '@/lib/atlas/checklist';
import { saveVisitChanges, type VisitRecord } from '@/lib/atlas/visits';

const countries = [...world].sort((a, b) => a.tr.localeCompare(b.tr, 'tr'));
const empty: Selection = { add: [], remove: [] };
const cache = new Map<string, GazetteerRow[]>();
const number = (n: number) => n.toLocaleString('tr-TR');

function Cities({
  cc,
  places,
  locked,
  choice,
  update,
}: {
  cc: string;
  places: Place[];
  locked: Set<string>;
  choice: Selection;
  update: (next: Selection) => void;
}) {
  const [rows, load] = useState(cache.get(cc));
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const [q, search] = useState('');
  const [only, selected] = useState(false);
  const [limit, more] = useState(240);
  useEffect(() => {
    if (rows) return;
    const ctrl = new AbortController();
    fetch('/seyir-defteri/data/places/' + cc + '.json', { signal: ctrl.signal })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data: GazetteerRow[] = await r.json();
        if (ctrl.signal.aborted) return;
        cache.set(cc, data);
        load(data);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => ctrl.abort();
  }, [cc, attempt, rows]);
  const items = useMemo(() => matchedCities(rows ?? [], places), [rows, places]);
  const added = new Set(choice.add.map((row) => row[0]));
  const removed = new Set(choice.remove);
  const term = norm(q.trim());
  const list = items.filter(
    (item) =>
      (!only || (item.place ? !removed.has(item.place.id) : added.has(item.source[0]))) &&
      item.search.includes(term),
  );
  if (failed)
    return (
      <div role="alert">
        Şehirler yüklenemedi.{' '}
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
  if (!rows) return <p role="status">Şehirler yükleniyor…</p>;
  if (!items.length)
    return (
      <p>Burada kayıtlı yerleşim yok. Ülkeyi kaydettikten sonra şehir adını ve konumunu elle girebilirsin.</p>
    );
  return (
    <>
      <div className="vc-search">
        <label>
          <Search size={16} />
          <input
            type="search"
            aria-label="Şehir ara"
            placeholder={number(items.length) + ' yerleşimde ara'}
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
        {list.slice(0, limit).map(({ source, name, place, detail }) => {
          const checked = place ? !removed.has(place.id) : added.has(source[0]);
          const fixed = place && (locked.has(place.id) || !!place.also?.length || place.cc !== cc);
          return (
            <label key={place?.id ?? source[0]} className={checked ? 'is-set' : ''}>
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
                        ? choice.add.filter((row) => row[0] !== source[0])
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

function visitCount(log: Log, changes: Changes) {
  let visited = 0,
    cities = log.places.filter((p) => p.k === 'c').length;
  for (const c of countries) {
    if (marked(log, c.c, changes[c.c])) visited++;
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
  useEffect(() => {
    if (!Object.keys(changes).length) return;
    function guard(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = '';
    }
    window.addEventListener('beforeunload', guard);
    return () => window.removeEventListener('beforeunload', guard);
  }, [changes]);
  const term = norm(q.trim());
  const shown = countries.filter((c) => {
    const visited = marked(log, c.c, changes[c.c]);
    if ((filter === 'visited' && !visited) || (filter === 'changes' && !changes[c.c])) return false;
    return !term || norm([c.c, c.tr, c.en, c.al].join(' ')).includes(term);
  });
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
  return (
    <div className="vc">
      <div className="as-head">
        <h1>Ülkeler ve şehirler</h1>
        <button type="button" disabled={!!dirty.length} onClick={() => visits('')}>
          <Camera size={17} /> Ziyaretlerim ve fotoğraflar
        </button>
      </div>
      <p>
        Ülke adına dokunarak şehirleri aç. Bir şehir seçtiğinde ülkesi de işaretlenir. Farklı ülkelerdeki
        seçimlerini birlikte kaydedebilirsin.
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
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <select aria-label="Ülke filtresi" value={filter} onChange={(e) => show(e.target.value)}>
            <option value="all">Tüm ülkeler ({countries.length})</option>
            <option value="visited">Gittiklerim</option>
            <option value="changes">Değişenler ({dirty.length})</option>
          </select>
        </div>
        <div className="vc-summary" role="status">
          <strong>{visitCount(log, changes)}</strong>
          {notice && <span>{notice}</span>}
        </div>
        {!shown.length && <p>Bu filtrede ülke bulunamadı.</p>}
        {shown.map((c) => {
          const cc = c.c,
            choice = changes[cc] ?? empty,
            list = index[cc],
            visited = marked(log, cc, choice);
          const isOpen = expanded === cc;
          const count = list.filter((p) => p.k === 'c').length + choice.add.length - choice.remove.length;
          const linked =
            visited &&
            (locked.has(cc) ||
              !!log.countries[cc]?.note ||
              cc === log.owner.home.cc ||
              list.some((p) => p.k !== 'c'));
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
                  onClick={() => expand(isOpen ? '' : cc)}
                >
                  <strong>{c.tr}</strong>
                  {changes[cc] && <span className="vc-change">Değişti</span>}
                  <span>{count ? number(count) + ' şehir' : visited ? 'Gittim' : ''}</span>
                  <ChevronDown size={18} />
                </button>
              </div>
              {isOpen && (
                <div className="vc-inner">
                  <Cities
                    cc={cc}
                    places={list}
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
        })}
      </fieldset>
      <small>
        Yerleşimler{' '}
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
          <strong>{visitCount(log, changes)}</strong>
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
