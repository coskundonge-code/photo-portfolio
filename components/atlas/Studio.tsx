'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronUp,
  ChevronDown,
  Compass,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react';
import {
  Book,
  Chapter,
  Lang,
  Frame,
  Trip,
  atlas,
  emptyChapter,
  ccList,
  byCode,
  stops,
  tags,
  picture,
  placeName,
  word,
  defaults,
  initial,
  order,
} from '@/lib/atlas/model';
import { publicChapter, change } from '@/lib/atlas/validation';
import { readVisits, VisitRecord } from '@/lib/atlas/visits';
import { chapterPoints } from '@/lib/atlas/checklist';
import { getPhotos, Photo } from '@/lib/supabase';
import Country from './Country';
import Imports from './Imports';
import Visits from './Visits';
import './atlas.css';
import './studio.css';

const endpoint = '/api/seyir-defteri/atlas';
const draftKey = 'atlas-local-draft',
  publicKey = 'atlas-local-public';
const tasks = ['Seçki', 'Arşiv', 'Anlatı', 'Geziler', 'Önizleme'];
type Revision = Record<string, number>;
const baseBook = defaults(false);
function saveLocal(key: string, cc: string, ch: Chapter) {
  const prior = JSON.parse(localStorage.getItem(key) || '{}');
  localStorage.setItem(key, JSON.stringify({ ...prior, [cc]: ch }));
}
function newTrip(cc: string): Trip {
  return { id: crypto.randomUUID(), cc, title: '', start: '', end: '', mode: 'mixed', stops: [] };
}
export default function Studio({ local = false }: { local?: boolean }) {
  const [record, setRecord] = useState<VisitRecord>(),
    [directory, showDirectory] = useState(true),
    [target, setTarget] = useState<string>(),
    [loadError, setLoadError] = useState(''),
    [attempt, retry] = useState(0),
    [book, update] = useState<Book>(baseBook),
    [publishedPoints, protectPublished] = useState<Record<string, string[]>>({}),
    [version, revise] = useState<Revision>({});
  const [cc, setCC] = useState('KH'),
    [tab, view] = useState(0),
    [lang, language] = useState<Lang>('tr'),
    [extras, photos] = useState<Photo[]>([]);
  const [state, status] = useState('Yükleniyor…'),
    [working, busy] = useState(false),
    [ready, setReady] = useState(false);
  const [pending, flag] = useState<string[]>([]),
    [toCheck, setCheck] = useState(false),
    [processing, setProcessing] = useState(false);
  const log = record?.data ?? initial;
  const ch = book[cc] || emptyChapter(),
    places = stops(log, cc);
  const confirmed = publicChapter(ch),
    active = ch.frames.filter((f) => f.verified).length;
  const codes = ccList(log).sort((a, b) => byCode[a].tr.localeCompare(byCode[b].tr, 'tr'));
  useEffect(() => {
    let active = true;
    readVisits(local)
      .then((r) => {
        if (active) setRecord(r);
      })
      .catch(() => {
        if (active) setLoadError('Ülkeler yüklenemedi. Oturumunu ve bağlantını kontrol et.');
      });
    return () => {
      active = false;
    };
  }, [local, attempt]);
  useEffect(() => {
    let live = true;
    async function load() {
      try {
        if (local) {
          const saved = JSON.parse(localStorage.getItem(draftKey) || '{}');
          const published: Book = JSON.parse(localStorage.getItem(publicKey) || '{}');
          protectPublished(Object.fromEntries(Object.entries(published).map(([cc, ch]) => [cc, chapterPoints(ch)])));
          update({ ...baseBook, ...saved });
          status('Yalnızca bu tarayıcıda · Canlı kayıt kapalı');
          setReady(true);
          return;
        }
        const [rs, archive] = await Promise.all([fetch(endpoint, { cache: 'no-store' }), getPhotos()]);
        if (!live) return;
        if (!rs.ok) throw new Error();
        const drafts: Book = {},
          versions: Revision = {};
        const data = await rs.json();
        protectPublished(data.publishedPoints);
        for (const row of data.rows) {
          drafts[row.cc] = row.content;
          versions[row.cc] = row.rev;
        }
        photos(archive);
        update({ ...baseBook, ...drafts });
        revise(versions);
        setReady(true);
        status('Kayıt bağlantısı hazır');
      } catch {
        status('Kayıt bağlantısı açılamadı. Yönetici oturumunu ve atlas şemasını kontrol et.');
      }
    }
    load();
    return () => {
      live = false;
    };
  }, [local]);
  useEffect(() => {
    const protect = (e: BeforeUnloadEvent) => {
      if (pending.length || processing) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [pending, processing]);
  function edit(changes: Partial<Chapter>) {
    update((prev) => ({ ...prev, [cc]: { ...(prev[cc] || emptyChapter()), ...changes } }));
    flag((old) => Array.from(new Set([...old, cc])));
    status('Kaydedilmemiş değişiklikler');
    setCheck(false);
  }
  const patch = (i: number, v: Partial<Frame>) =>
    edit({ frames: ch.frames.map((f, n) => (n === i ? { ...f, ...v } : f)) });
  const trip = (i: number, v: Partial<Trip>) =>
    edit({ trips: ch.trips.map((t, k) => (k === i ? { ...t, ...v } : t)) });
  const move = (i: number, d: number) => {
    const frames = [...ch.frames];
    frames.splice(i + d, 0, ...frames.splice(i, 1));
    edit({ frames });
  };
  function openWorkshop(country: string, point?: string) {
    setCC(country);
    setCheck(false);
    setTarget(point);
    view(point === undefined ? 0 : 1);
    showDirectory(false);
    window.scrollTo(0, 0);
  }
  function add(list: Frame[]) {
    const frames = [...ch.frames];
    for (const f of list) {
      const index = frames.findIndex((x) => f.id === x.id || f.url === x.url);
      if (target === undefined) {
        if (index < 0) frames.push(f);
      } else {
        // Manual assignments keep the original caption, crop and id, even for an existing photo.
        const assigned = { ...(frames[index] ?? f), point: target || undefined, verified: false };
        if (index < 0) frames.push(assigned);
        else frames[index] = assigned;
      }
    }
    edit({ frames, cover: ch.cover || frames[0]?.id || '' });
    if (target !== undefined) {
      setTarget(undefined);
      view(0);
      window.scrollTo(0, 0);
    }
  }
  async function save(publish = false) {
    busy(true);
    try {
      const body = { cc, rev: version[cc] || 0, publish, chapter: ch };
      const checked = change.safeParse(
        local
          ? {
              ...body,
              chapter: {
                ...ch,
                frames: ch.frames.map((f) =>
                  f.url.startsWith('data:image/jpeg;')
                    ? { ...f, url: 'https://res.cloudinary.com/dgiak1uhc/image/upload/' + f.id + '.jpg' }
                    : f,
                ),
              },
            }
          : body,
      );
      if (!checked.success) {
        status('Geziye başlık, geçmiş tarihler ve en az bir durak gir. Fotoğraf alanlarını da kontrol et.');
        return;
      }
      if (local) {
        saveLocal(draftKey, cc, ch);
        if (publish) saveLocal(publicKey, cc, confirmed);
      } else {
        const r = await fetch(endpoint, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        if (r.status === 409) {
          status('Başka bir cihazda kayıt değişmiş. Yerel taslak korunuyor, yeni sürümün üzerine yazılmadı.');
          return;
        }
        if (!r.ok) throw new Error();
        const saved = await r.json();
        revise((v) => ({ ...v, [cc]: saved.rev }));
      }
      if (publish) protectPublished((prev) => ({ ...prev, [cc]: chapterPoints(confirmed) }));
      flag((old) => old.filter((k) => k !== cc));
      setCheck(false);
      status(
        publish
          ? local
            ? 'Yerel önizleme güncellendi. Canlı siteye gönderilmedi.'
            : 'Onaylanan seçki yayımlandı.'
          : 'Taslak kaydedildi.',
      );
    } catch {
      status(
        local
          ? 'Yerel tarayıcı alanı dolu. Daha küçük bir seçki ile dene.'
          : 'Kayıt başarısız. Değişiklikler ekranda korunuyor.',
      );
    } finally {
      busy(false);
    }
  }
  return (
    <div className="as-studio" lang="tr">
      <header>
        <span className="as-logo">
          <Compass size={25} /> SEYİR DEFTERİ
        </span>
        <Link href={local ? '/seyir-defteri/atolye/fotograflar' : '/admin/seyir-defteri/fotograflar'}>
          Fotoğrafların ülkeleri
        </Link>
        <Link href={local ? '/seyir-defteri/atolye/plan' : '/admin/seyir-defteri/plan'}>Seyahat Planım</Link>
        <Link href={local ? '/seyir-defteri/atolye/miras' : '/admin/seyir-defteri/miras'}>Dünya Mirasları</Link>
        <Link href={local ? '/seyir-defteri/atolye/kapaklar' : '/admin/seyir-defteri/kapaklar'}>
          Ülke ve şehir fotoğrafları
        </Link>
        <Link href={atlas} target="_blank">
          Atlası aç <ArrowUpRight size={16} />
        </Link>
      </header>
      {!record && (
        <section role="status">
          {loadError || 'Ülkeler yükleniyor…'}
          {loadError && (
            <button
              onClick={() => {
                setLoadError('');
                retry((n) => n + 1);
              }}
            >
              Tekrar dene
            </button>
          )}
        </section>
      )}
      {record && (
        <section hidden={!directory}>
          {!ready && <output>{state}</output>}
          <Visits {...{ local, record, book, ready, pending, publishedPoints }} change={setRecord} open={openWorkshop} />
        </section>
      )}
      <section hidden={directory}>
        <button
          className="as-return"
          disabled={working || processing}
          onClick={() => {
            setTarget(undefined);
            setCheck(false);
            showDirectory(true);
            window.scrollTo(0, 0);
          }}
        >
          <ArrowLeft size={17} /> Ülkeler ve şehirler
        </button>
        <div className="as-head">
          <h1>{local ? 'Yerel atölye' : 'Fotoğraf atölyesi'}</h1>
          <select
            value={cc}
            aria-label="Ülke seç"
            disabled={working || processing}
            onChange={(e) => {
              openWorkshop(e.target.value);
            }}
          >
            {[...order.filter((k) => codes.includes(k)), ...codes.filter((k) => !order.includes(k))].map(
              (k) => (
                <option key={k} value={k}>
                  {byCode[k].tr}
                  {pending.includes(k) ? ' *' : ''}
                </option>
              ),
            )}
          </select>
        </div>
        <div className="as-status">
          <span>
            {ch.frames.length} fotoğraf · {active} onaylı · {ch.trips.length} gezi
          </span>
          <output>{state}</output>
        </div>
        <div className="as-nav">
          {tasks.map((t, i) => (
            <button
              key={t}
              disabled={processing}
              aria-pressed={tab === i}
              onClick={() => {
                view(i);
                setCheck(false);
              }}
            >
              {t}
            </button>
          ))}
        </div>
        {tab === 0 && (
          <>
            <p>
              Ülke onayı verilen kareler seçkide yer alır. Haritada görünmesi için kayıtlı bir durak da seç.
              Konumu değiştirince tekrar onay gerekir.
            </p>
            {!ch.frames.length && (
              <button onClick={() => view(1)}>
                <ImageIcon size={17} />
                Arşivden ekle
              </button>
            )}
            <div className="as-selection">
              {ch.frames.map((f, i) => (
                <article key={f.id}>
                  <img loading="lazy" src={picture(f.url, 480)} alt={f.tr} />
                  <div>
                    <div className="as-row">
                      <button aria-pressed={ch.cover === f.id} onClick={() => edit({ cover: f.id })}>
                        {ch.cover === f.id ? 'Kapak' : 'Kapak yap'}
                      </button>
                      <button aria-label="Yukarı taşı" disabled={!i} onClick={() => move(i, -1)}>
                        <ChevronUp size={16} />
                      </button>
                      <button
                        aria-label="Aşağı taşı"
                        disabled={i === ch.frames.length - 1}
                        onClick={() => move(i, 1)}
                      >
                        <ChevronDown size={16} />
                      </button>
                      <button
                        aria-label="Seçkiden çıkar"
                        title="Asıl fotoğraf silinmez"
                        onClick={() => {
                          const frames = ch.frames.filter((x) => x.id !== f.id);
                          edit({ frames, cover: f.id === ch.cover ? frames[0]?.id || '' : ch.cover });
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <input
                      aria-label="Türkçe başlık"
                      value={f.tr}
                      placeholder="Türkçe başlık"
                      onChange={(e) => patch(i, { tr: e.target.value })}
                    />
                    <input
                      aria-label="İngilizce başlık"
                      value={f.en}
                      placeholder="İngilizce başlık"
                      onChange={(e) => patch(i, { en: e.target.value })}
                    />
                    <div className="as-row">
                      <select
                        aria-label="Konu"
                        value={f.tag}
                        onChange={(e) => patch(i, { tag: e.target.value })}
                      >
                        {Object.entries(tags).map(([k, t]) => (
                          <option value={k} key={k}>
                            {t.tr}
                          </option>
                        ))}
                      </select>
                      <select
                        aria-label="Fotoğraf konumu"
                        value={f.point || ''}
                        onChange={(e) => patch(i, { point: e.target.value || undefined, verified: false })}
                      >
                        <option value="">Yalnız ülke</option>
                        {places.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.n}
                          </option>
                        ))}
                      </select>
                    </div>
                    <small>{[f.date, f.camera, f.lens, f.settings].filter(Boolean).join(' · ')}</small>
                    <label>
                      <input
                        type="checkbox"
                        checked={!!f.verified}
                        onChange={(e) => patch(i, { verified: e.target.checked })}
                      />
                      {f.verified ? 'Konum onaylı' : 'Konumu onayla'}
                    </label>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
        <div hidden={tab !== 1}>
          {target !== undefined && (
            <div className="as-target">
              <strong>
                {byCode[cc].tr} · {places.find((p) => p.id === target)?.n || 'Yalnız ülke'}
              </strong>
              <span>
                Seçtiğin kareler bu konuma bağlanır. Seçkideki karelerin önceki konumu değişir. Yayından önce
                konumu onayla.
              </span>
            </div>
          )}
          <Imports
            {...{ local, cc, log, extras, add, setProcessing, target }}
            frames={ch.frames}
            saving={working}
          />
        </div>
        {tab === 2 && (
          <>
            <p>İki dilde kısa notlarını yaz. Düzenlenmemiş kişisel bilgi veya özel plan ekleme.</p>
            {(['caption', 'favorite', 'returnTo'] as const).map((k, i) => (
              <div key={k}>
                <h2>{['Gezi yazısı', 'Unutamadığım an', 'Yeniden gitsem'][i]}</h2>
                <div className="as-pair">
                  {(['tr', 'en'] as const).map((x) => (
                    <label key={x}>
                      {x === 'tr' ? 'Türkçe' : 'İngilizce'}
                      <textarea
                        maxLength={2000}
                        rows={4}
                        value={ch[k][x]}
                        onChange={(e) => edit({ [k]: { ...ch[k], [x]: e.target.value } })}
                      />
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <button
              onClick={() =>
                edit({
                  caption: word(
                    places.map((p) => p.n).join(' · '),
                    places.map((p) => placeName(p, 'en')).join(' · '),
                  ),
                })
              }
              disabled={!!ch.caption.tr || !!ch.caption.en}
            >
              Boş anlatıya durakları ekle
            </button>
          </>
        )}
        {tab === 3 && (
          <>
            <p>
              Tarihi kesinleşmiş gezileri ekle. Sıralama harita oynatıcısına ve istatistiklere yansır. Gelecek
              planların için <Link href="/seyir-defteri#planlar">özel planlar bölümünü</Link> kullan.
            </p>
            {ch.trips.map((t, i) => (
              <article className="as-trip" key={t.id}>
                <div className="as-row">
                  <input
                    placeholder="Gezi adı"
                    value={t.title}
                    onChange={(e) => trip(i, { title: e.target.value })}
                  />
                  <label>
                    Başlangıç
                    <input
                      type="date"
                      max={new Date().toISOString().slice(0, 10)}
                      value={t.start}
                      onChange={(e) => trip(i, { start: e.target.value })}
                    />
                  </label>
                  <label>
                    Bitiş
                    <input
                      type="date"
                      max={new Date().toISOString().slice(0, 10)}
                      min={t.start}
                      value={t.end}
                      onChange={(e) => trip(i, { end: e.target.value })}
                    />
                  </label>
                  <label>
                    Ulaşım
                    <select
                      value={t.mode}
                      onChange={(e) => trip(i, { mode: e.target.value as Trip['mode'] })}
                    >
                      {Object.entries({
                        mixed: 'Karma',
                        road: 'Kara',
                        air: 'Uçak',
                        sea: 'Deniz',
                        walk: 'Yürüyüş',
                      }).map(([v, n]) => (
                        <option key={v} value={v}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Mesafe (km)
                    <input
                      type="number"
                      min="1"
                      placeholder="İsteğe bağlı"
                      value={t.km || ''}
                      onChange={(e) => trip(i, { km: Number(e.target.value) || undefined })}
                    />
                  </label>
                </div>
                <div className="as-row">
                  {places.map((p) => (
                    <button key={p.id} onClick={() => trip(i, { stops: [...t.stops, p.id] })}>
                      + {p.n}
                    </button>
                  ))}
                </div>
                <p>
                  {t.stops.map((id) => places.find((p) => p.id === id)?.n).join(' → ') ||
                    'İzlediğin sırayla duraklara dokun.'}
                </p>
                <div className="as-row">
                  <button disabled={!t.stops.length} onClick={() => trip(i, { stops: t.stops.slice(0, -1) })}>
                    Son durağı çıkar
                  </button>
                  <button onClick={() => edit({ trips: ch.trips.filter((x) => x.id !== t.id) })}>
                    Geziyi taslaktan çıkar
                  </button>
                </div>
              </article>
            ))}
            <button className="primary" onClick={() => edit({ trips: [...ch.trips, newTrip(cc)] })}>
              + Gezi ekle
            </button>
          </>
        )}
        {tab === 4 && (
          <>
            <div className="as-row">
              <button onClick={() => language(lang === 'tr' ? 'en' : 'tr')}>
                {lang === 'tr' ? 'English' : 'Türkçe'}
              </button>
              <span>Yalnızca onaylı fotoğraflar görünür.</span>
            </div>
            <div className="at">
              <Country key={cc} l={lang} cc={cc} log={log} book={{ ...book, [cc]: confirmed }} />
            </div>
          </>
        )}
        <div className="as-save">
          <span role="status">
            {toCheck
              ? byCode[cc].tr +
                ' · ' +
                active +
                ' fotoğraf, ' +
                ch.trips.length +
                ' gezi ve iki dilde notlar ' +
                (local ? 'yerel önizlemeye eklenecek.' : 'herkese açılacak.')
              : state}
          </span>
          {toCheck ? (
            <>
              <button onClick={() => setCheck(false)}>Vazgeç</button>
              <button className="primary" disabled={working} onClick={() => save(true)}>
                {local ? 'Yerel kaydı uygula' : 'Yayını onayla'}
              </button>
            </>
          ) : (
            <>
              <button onClick={() => save(false)} disabled={working || processing || !ready}>
                Taslağı kaydet
              </button>
              <button
                className="primary"
                onClick={() => {
                  view(4);
                  setCheck(true);
                  window.scrollTo(0, 0);
                }}
                disabled={working || processing || !ready}
              >
                {local ? 'Önizlemeye aktar' : 'Yayın öncesi kontrol'}
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
