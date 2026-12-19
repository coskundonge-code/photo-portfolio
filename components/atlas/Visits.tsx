'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ChevronDown, Image, Pencil, Plus, Search, X } from 'lucide-react';
import { Book, byCode, ccList, continent, norm, Place, stops, world } from '@/lib/atlas/model';
import { travelStats } from '@/lib/atlas/statistics';
import { CityData, getCityCatalog, readVisits, saveVisit, VisitRecord } from '@/lib/atlas/visits';
import './visits.css';
import VisitChecklist from './VisitChecklist';

type City = [string, number, number, number?, string?];
type Props = {
  local: boolean;
  record: VisitRecord;
  change: (record: VisitRecord) => void;
  book: Book;
  ready: boolean;
  pending: string[];
  publishedPoints: Record<string, string[]>;
  open: (cc: string, point?: string) => void;
};

function CityForm({
  cc,
  place,
  save,
  close,
  busy,
}: {
  cc: string;
  place?: Place;
  save: (city: CityData) => void;
  close: () => void;
  busy: boolean;
}) {
  const [cities, load] = useState<City[]>();
  const [q, query] = useState('');
  const [custom, manual] = useState(!!place);
  const [choice, select] = useState<City>();
  useEffect(() => {
    let active = true;
    getCityCatalog()
      .then(({ cities }) => {
        if (active) load(cities[cc].map(([id, name, lat, lng, , alias]) => [name, lat, lng, id, alias]));
      })
      .catch(() => {
        if (active) load([]);
      });
    return () => { active = false; };
  }, [cc]);
  const matches = cities?.filter((c) => norm(c[0] + ' ' + (c[4] || '')).includes(norm(q.trim()))).slice(0, 8);
  return (
    <form
      className="vs-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        if (custom) {
          const form = new FormData(e.currentTarget);
          save({
            id: place?.id,
            n: String(form.get('city')),
            lat: Number(form.get('lat')),
            lng: Number(form.get('lng')),
          });
        } else if (choice) save({ id: place?.id, n: choice[0], lat: choice[1], lng: choice[2] });
      }}
    >
      <div className="vs-line">
        <strong>{place ? 'Şehri düzenle' : byCode[cc].tr + ' · Şehir ekle'}</strong>
        <button type="button" disabled={busy} onClick={close} aria-label="Şehir formunu kapat">
          <X size={17} />
        </button>
      </div>
      {custom ? (
        <div className="vs-fields">
          <label>
            Şehir adı
            <input
              name="city"
              autoFocus
              required
              maxLength={60}
              defaultValue={place?.n ?? choice?.[0] ?? q}
            />
          </label>
          <label>
            Enlem
            <input
              name="lat"
              type="number"
              step="any"
              min="-90"
              max="90"
              required
              defaultValue={place?.lat ?? choice?.[1]}
            />
          </label>
          <label>
            Boylam
            <input
              name="lng"
              type="number"
              step="any"
              min="-180"
              max="180"
              required
              defaultValue={place?.lng ?? choice?.[2]}
            />
          </label>
        </div>
      ) : (
        <>
          <input
            type="search"
            autoFocus
            aria-label="Şehir ara"
            placeholder={byCode[cc].tr + ' içinde şehir ara'}
            value={q}
            onChange={(e) => {
              query(e.target.value);
              select(undefined);
            }}
          />
          <div className="vs-results">
            {matches?.map((c) => (
              <button
                key={c.slice(0, 3).join('/')}
                type="button"
                aria-pressed={choice === c}
                onClick={() => select(c)}
              >
                {c[0]}{' '}
                <small>
                  {c[1]}, {c[2]}
                </small>
              </button>
            ))}
            {!cities
              ? 'Şehirler yükleniyor…'
              : !matches?.length && 'Şehir bulunamadı. Adını ve koordinatlarını elle girebilirsin.'}
          </div>
        </>
      )}
      <div className="vs-line">
        <button type="button" disabled={busy} onClick={() => manual(!custom)}>
          {custom ? 'Listeden seç' : 'Elle gir'}
        </button>
        <button type="submit" className="primary" disabled={busy || (!custom && !choice)}>
          {busy ? 'Kaydediliyor…' : place ? 'Değişiklikleri kaydet' : 'Şehri kaydet'}
        </button>
      </div>
    </form>
  );
}

export default function Visits({ local, record, change, book, ready, pending, publishedPoints, open }: Props) {
  const [checklist, showChecklist] = useState(true);
  const { data: log } = record;
  const [expanded, expand] = useState('');
  const [q, search] = useState('');
  const [adding, add] = useState(false);
  const [country, choose] = useState('');
  const [editing, edit] = useState<Place | 'new'>();
  const [busy, wait] = useState(false);
  const [message, notify] = useState('');
  const [error, warn] = useState('');
  const [folds, fold] = useState<Record<string, boolean>>({});
  const row = useRef<HTMLDivElement>(null);
  const conts = useMemo(() => travelStats(log).conts, [log]);
  const codes = ccList(log).sort((a, b) => byCode[a].tr.localeCompare(byCode[b].tr, 'tr'));
  const available = world.filter((c) => !codes.includes(c.c)).sort((a, b) => a.tr.localeCompare(b.tr, 'tr'));
  const term = norm(q.trim());
  const shown = codes.filter((cc) =>
    norm(
      [cc, byCode[cc].tr, byCode[cc].en, byCode[cc].al, ...stops(log, cc).map((p) => p.n)].join(' '),
    ).includes(term),
  );
  // Açık ülkenin kıtası her zaman açık; arama sırasında eşleşen kıtalar kendiliğinden açılır.
  const target = byCode[expanded]?.k ?? '';
  const groups = conts
    .map((t) => {
      const cities = new Set<string>();
      for (const cc of codes)
        if (byCode[cc].k === t.k) for (const p of stops(log, cc)) if (p.k === 'c') cities.add(p.id);
      return { ...t, cities: cities.size, list: shown.filter((cc) => byCode[cc].k === t.k) };
    })
    .filter((g) => g.list.length);
  function reveal(cc: string) {
    expand(cc);
    // Açılan ülkenin kıtası, ülke sonradan kapansa da açık kalır.
    if (cc) fold((f) => ({ ...f, [byCode[cc].k]: true }));
  }
  function reset() {
    edit(undefined);
    add(false);
    choose('');
    warn('');
    notify('');
  }
  async function store(cc: string, city?: CityData) {
    if (busy) return;
    wait(true);
    warn('');
    try {
      change(await saveVisit(record, local, cc, city));
      reset();
      reveal(cc);
      search('');
      notify((city?.n || byCode[cc].tr) + (city?.id ? ' güncellendi.' : ' eklendi.'));
      requestAnimationFrame(() => row.current?.scrollIntoView({ block: 'start' }));
    } catch (e) {
      warn(e instanceof Error ? e.message : 'Kayıt başarısız. Tekrar dene.');
    } finally {
      wait(false);
    }
  }
  async function reload() {
    wait(true);
    try {
      change(await readVisits(local));
      reset();
    } catch {
      warn('Liste yüklenemedi. Bağlantını kontrol et.');
    } finally {
      wait(false);
    }
  }
  if (checklist)
    return (
      <div className="vs">
        <VisitChecklist
          {...{ local, record, change, book, ready, pending, publishedPoints }}
          visits={(cc) => {
            reset();
            fold({});
            reveal(cc);
            search(cc ? byCode[cc].tr : '');
            showChecklist(false);
            window.scrollTo(0, 0);
          }}
        />
      </div>
    );
  const failure = error && (
    <div role="alert" className="vs-line">
      {error}
      <button disabled={busy} onClick={reload}>
        Listeyi yenile
      </button>
    </div>
  );
  function countryRow(cc: string) {
    const c = byCode[cc];
    const list = stops(log, cc).sort((a, b) => a.k.localeCompare(b.k) || a.n.localeCompare(b.n, 'tr'));
    const cities = list.filter((p) => p.k === 'c').length;
    const frames = book[cc]?.frames ?? [];
    const isOpen = expanded === cc;
    return (
      <div className="vs-country" key={cc} ref={isOpen ? row : undefined} data-country={cc}>
        <button
          className="vs-toggle"
          aria-expanded={isOpen}
          disabled={busy}
          onClick={() => {
            reset();
            reveal(isOpen ? '' : cc);
          }}
        >
          <span className="vs-code">{cc}</span>
          <strong>
            {c.tr}
            {pending.includes(cc) && ' *'}
          </strong>
          <span className="vs-count">
            {cities} şehir{list.length > cities && ' · ' + (list.length - cities) + ' yer'}
          </span>
          {ready && (
            <span className="vs-count">
              <Camera size={16} /> {frames.length}
            </span>
          )}
          <ChevronDown size={18} />
        </button>
        {isOpen && (
          <div className="vs-body">
            {message && <output>{message}</output>}
            <div className="vs-line">
              <button
                className="primary"
                disabled={busy}
                onClick={() => {
                  reset();
                  edit('new');
                }}
              >
                <Plus size={16} />
                Şehir ekle
              </button>
              <button disabled={busy || !ready} onClick={() => open(cc, '')}>
                <Camera size={16} />
                Ülkeye fotoğraf ekle
              </button>
              <button disabled={busy || !ready} onClick={() => open(cc)}>
                <Image size={16} />
                Fotoğraf atölyesi
              </button>
            </div>
            {editing && (
              <CityForm
                key={editing === 'new' ? 'new' : editing.id}
                cc={cc}
                place={editing === 'new' ? undefined : editing}
                busy={busy}
                close={reset}
                save={(city) => store(cc, city)}
              />
            )}
            {failure}
            {!cities && !editing && <p>Henüz şehir eklenmedi.</p>}
            {list.map((p) => (
              <div className="vs-place" key={p.id}>
                <span>
                  {p.n}
                  {p.k !== 'c' && <small> · Yer</small>}
                </span>
                {p.k === 'c' && p.cc === cc && (
                  <button
                    aria-label={p.n + ' şehrini düzenle'}
                    title="Şehri düzenle"
                    disabled={busy}
                    onClick={() => {
                      reset();
                      edit(p);
                      requestAnimationFrame(() => row.current?.scrollIntoView({ block: 'start' }));
                    }}
                  >
                    <Pencil size={15} />
                  </button>
                )}
                <button
                  aria-label={p.n + ' için fotoğraf ekle'}
                  disabled={busy || !ready}
                  onClick={() => open(cc, p.id)}
                >
                  <Camera size={16} />
                  {frames.filter((f) => f.point === p.id).length || ''} Fotoğraf ekle
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="vs">
      <div className="as-head">
        <h1>Ziyaretlerim</h1>
        <button type="button" disabled={busy} onClick={() => showChecklist(true)}>
          Tüm ülkeler ve şehirler
        </button>
        <button
          className="primary"
          aria-expanded={adding}
          disabled={busy || !available.length}
          onClick={() => {
            reset();
            expand('');
            add(!adding);
          }}
        >
          <Plus size={17} /> Ülke ekle
        </button>
      </div>
      <p>
        {local
          ? 'Yerel önizleme · Bu tarayıcıya kaydedilir.'
          : 'Kaydettiğin ülkeler ve şehirler haritada görünür.'}{' '}
        Fotoğraf eklemek isteğe bağlı.
      </p>
      {adding && (
        <div className="vs-form">
          <div className="vs-line">
            <select
              autoFocus
              aria-label="Yeni ülke"
              value={country}
              onChange={(e) => choose(e.target.value)}
              disabled={busy}
            >
              <option value="">Gittiğin ülkeyi seç</option>
              {available.map((c) => (
                <option key={c.c} value={c.c}>
                  {c.tr}
                </option>
              ))}
            </select>
            <button disabled={busy} onClick={reset}>
              Vazgeç
            </button>
            <button className="primary" disabled={!country || busy} onClick={() => store(country)}>
              {busy ? 'Kaydediliyor…' : 'Ülkeyi kaydet'}
            </button>
          </div>
          {failure}
        </div>
      )}
      <div className="vs-line vs-toolbar">
        <strong>
          {codes.length} ülke · {log.places.filter((p) => p.k === 'c').length} şehir
        </strong>
        <label>
          <Search size={17} />
          <input
            type="search"
            aria-label="Ülke veya şehir ara"
            placeholder="Ülke veya şehir ara"
            value={q}
            disabled={busy}
            onChange={(e) => {
              search(e.target.value);
              fold({});
              reset();
              expand('');
            }}
          />
        </label>
      </div>
      {!shown.length && <p>{q ? 'Kayıt bulunamadı.' : 'İlk ülkeni ekleyerek başla.'}</p>}
      {groups.map(({ k, all, v, cities: places, list: group }) => {
        const opened = k === target || (folds[k] ?? !!term);
        return (
          <div className="vs-cont" key={k} data-continent={k}>
            <h2 className="vs-cont-title">
              <button
                type="button"
                className="vs-cont-toggle"
                aria-expanded={opened}
                aria-controls={'vs-cont-' + k}
                disabled={busy}
                onClick={() => {
                  if (opened && k === target) {
                    reset();
                    expand('');
                  }
                  fold({ ...folds, [k]: !opened });
                }}
              >
                <strong>{continent[k].tr}</strong>
                <span className="vs-cont-count">
                  <b>{v}</b> / {all} ülke
                </span>
                <span className="vs-cont-count">{places} şehir</span>
                <ChevronDown size={18} />
                <span className="vs-cont-meter" aria-hidden="true">
                  <span style={{ width: (all ? (v / all) * 100 : 0) + '%' }} />
                </span>
              </button>
            </h2>
            <div className="vs-cont-list" id={'vs-cont-' + k} hidden={!opened}>
              {group.map(countryRow)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
