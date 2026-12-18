'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Compass, Sparkles } from 'lucide-react';
import { Book, byCode, ccList, defaults, picture, atlas } from '@/lib/atlas/model';
import { publicChapter } from '@/lib/atlas/validation';
import { readVisits } from '@/lib/atlas/visits';
import { PhotoItem, applyChoices, photoItems, placedIn, suggestFor } from '@/lib/atlas/photoCountries';
import { getPhotos } from '@/lib/supabase';
import './atlas.css';
import './studio.css';
import './photo-countries.css';

// Galerideki her fotoğrafa çekildiği ülkeyi seçme ekranı. "Kaydet ve yayımla" ile seçilen ülkenin
// bölümüne fotoğraf onaylı olarak eklenir; ülke sayfası ve ana sayfadaki küre kendiliğinden dolar.
// Kayıt, atölyenin kullandığı yoldan geçer (/api/seyir-defteri/atlas, ülke başına sürüm denetimi).
const endpoint = '/api/seyir-defteri/atlas';
const draftKey = 'atlas-local-draft',
  publicKey = 'atlas-local-public';
type Filter = 'open' | 'all' | 'placed';
type Load = 'loading' | 'ready' | 'error';

export default function PhotoCountries({ local = false }: { local?: boolean }) {
  const [load, setLoad] = useState<Load>('loading');
  const [attempt, retry] = useState(0);
  const [visited, setVisited] = useState<string[]>([]);
  const [book, setBook] = useState<Book>({});
  const [versions, setVersions] = useState<Record<string, number>>({});
  const [items, setItems] = useState<PhotoItem[]>([]);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<Filter>('open');
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState('');

  useEffect(() => {
    let live = true;
    (async () => {
      setLoad('loading');
      try {
        const [record, photos] = await Promise.all([readVisits(local), getPhotos().catch(() => [])]);
        const drafts: Book = {};
        const revs: Record<string, number> = {};
        if (local) Object.assign(drafts, JSON.parse(localStorage.getItem(draftKey) || '{}'));
        else {
          const r = await fetch(endpoint, { cache: 'no-store' });
          if (!r.ok) throw new Error();
          const data = await r.json();
          for (const row of data.rows) {
            drafts[row.cc] = row.content;
            revs[row.cc] = row.rev;
          }
        }
        if (!live) return;
        setVisited(ccList(record.data).sort((a, b) => byCode[a].tr.localeCompare(byCode[b].tr, 'tr')));
        setBook({ ...defaults(false), ...drafts });
        setVersions(revs);
        setItems(photoItems(photos));
        setLoad('ready');
      } catch {
        if (live) setLoad('error');
      }
    })();
    return () => {
      live = false;
    };
  }, [local, attempt]);

  const visitedSet = useMemo(() => new Set(visited), [visited]);
  const rows = useMemo(
    () =>
      items.map((item) => {
        const placed = placedIn(book, item.key);
        return { item, placed, current: placed[0] || '', hint: placed.length ? undefined : suggestFor(book, item, visitedSet) };
      }),
    [items, book, visitedSet],
  );
  const pending = rows.filter((r) => r.item.key in choices && choices[r.item.key] !== r.current);
  const openCount = rows.filter((r) => !r.current).length;
  const hinted = rows.filter((r) => !r.current && r.hint && !(r.item.key in choices) && r.item.addable);
  const shown = rows.filter((r) =>
    filter === 'all' ? true : filter === 'placed' ? !!r.current : !r.current || r.item.key in choices,
  );

  function choose(key: string, cc: string) {
    setNote('');
    setChoices((old) => ({ ...old, [key]: cc }));
  }

  async function save() {
    if (!pending.length) return;
    setSaving(true);
    setNote('Kaydediliyor…');
    const wanted = Object.fromEntries(pending.map((r) => [r.item.key, choices[r.item.key]]));
    const { book: next, touched } = applyChoices(book, items, wanted);
    // Gidilmemiş bir ülkenin bölümü yayımlanamaz (ziyaretçi zaten görmez); yalnızca onayı kalkan kare oradadır.
    const targets = touched.filter((cc) => visitedSet.has(cc));
    const done: string[] = [];
    let problem = '';
    for (const cc of targets) {
      const chapter = next[cc];
      if (local) {
        const merge = (key: string, value: unknown) =>
          localStorage.setItem(key, JSON.stringify({ ...JSON.parse(localStorage.getItem(key) || '{}'), [cc]: value }));
        merge(draftKey, chapter);
        merge(publicKey, publicChapter(chapter));
        done.push(cc);
        continue;
      }
      try {
        const r = await fetch(endpoint, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cc, rev: versions[cc] || 0, publish: true, chapter }),
        });
        if (r.status === 409) {
          problem = `${byCode[cc].tr} başka bir cihazda değişmiş. Sayfayı yenileyip seçimleri tekrar kaydedin.`;
          break;
        }
        if (!r.ok) {
          problem = `${byCode[cc].tr} kaydedilemedi. Oturumunuzu ve bağlantınızı kontrol edin.`;
          break;
        }
        const saved = await r.json();
        setVersions((v) => ({ ...v, [cc]: saved.rev }));
        done.push(cc);
      } catch {
        problem = 'Bağlantı kesildi. Kaydedilmeyen seçimler ekranda duruyor.';
        break;
      }
    }
    // Kaydedilen ülkeler ekrana işlenir; seçimi kaydedilmiş fotoğraflar "bekleyen" listesinden çıkar.
    const merged = { ...book, ...Object.fromEntries(done.map((cc) => [cc, next[cc]])) };
    setBook(merged);
    setChoices((old) =>
      Object.fromEntries(Object.entries(old).filter(([key, cc]) => (placedIn(merged, key)[0] || '') !== cc)),
    );
    setSaving(false);
    setNote(
      problem ||
        (done.length
          ? `Kaydedildi ve yayımlandı: ${done.map((cc) => byCode[cc].tr).join(', ')}.`
          : 'Değişiklik yok.'),
    );
  }

  return (
    <div className="as-studio pc" lang="tr">
      <header>
        <span className="as-logo">
          <Compass size={25} /> SEYİR DEFTERİ
        </span>
        <Link href={local ? '/seyir-defteri/atolye' : '/admin/seyir-defteri'}>Fotoğraf atölyesi</Link>
        <Link href={atlas} target="_blank">
          Atlası aç <ArrowUpRight size={16} />
        </Link>
      </header>
      <section>
        <div className="as-head">
          <h1>Fotoğrafların ülkeleri</h1>
        </div>
        <p>
          Her fotoğraf için çekildiği ülkeyi seçin, sonra <strong>Kaydet ve yayımla</strong>’ya basın. Fotoğraf o
          ülkenin sayfasında ve ana sayfadaki kürede görünür. Ülkesini değiştirirseniz eski ülkeden kalkar; hiçbir
          fotoğraf silinmez. Kapak, sıra ve başlıkları <em>Fotoğraf atölyesi</em>nden düzenleyebilirsiniz.
        </p>

        {load === 'loading' && <output className="pc-note">Yükleniyor…</output>}
        {load === 'error' && (
          <div className="pc-note" role="alert">
            Fotoğraflar ya da ülkeler yüklenemedi. Yönetici oturumunuzu ve bağlantınızı kontrol edin.{' '}
            <button onClick={() => retry((n) => n + 1)}>Tekrar dene</button>
          </div>
        )}

        {load === 'ready' && (
          <>
            <div className="as-nav pc-tabs" role="group" aria-label="Fotoğrafları süz">
              <button aria-pressed={filter === 'open'} onClick={() => setFilter('open')}>
                Ülkesi seçilmemiş ({openCount})
              </button>
              <button aria-pressed={filter === 'placed'} onClick={() => setFilter('placed')}>
                Ülkesi seçilmiş ({rows.length - openCount})
              </button>
              <button aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
                Tümü ({rows.length})
              </button>
              {hinted.length > 0 && (
                <button
                  className="pc-hints"
                  onClick={() => {
                    setNote('');
                    setChoices((old) => ({ ...old, ...Object.fromEntries(hinted.map((r) => [r.item.key, r.hint!])) }));
                  }}
                >
                  <Sparkles size={15} /> Önerilerin hepsini seç ({hinted.length})
                </button>
              )}
            </div>
            {hinted.length > 0 && (
              <p className="pc-small">
                Öneriler fotoğrafların önceki seçkisinden gelir ve yanlış olabilir. Önerileri seçmek bir şey
                yayımlamaz; kontrol edip kaydetmeniz gerekir.
              </p>
            )}

            {!shown.length && <p className="pc-note">Bu listede fotoğraf yok.</p>}
            <ul className="pc-grid">
              {shown.map(({ item, current, placed, hint }) => {
                const value = item.key in choices ? choices[item.key] : current;
                const changed = value !== current;
                const label = item.title.tr || item.title.en || 'Adsız fotoğraf';
                return (
                  <li key={item.key} className={changed ? 'pc-changed' : current ? 'pc-placed' : ''}>
                    <img loading="lazy" src={picture(item.url, 420)} alt={label} />
                    <div>
                      <strong>{label}</strong>
                      <select
                        aria-label={`${label}: ülke`}
                        value={value}
                        disabled={!item.addable || saving}
                        onChange={(e) => choose(item.key, e.target.value)}
                      >
                        <option value="">Ülke seçilmedi</option>
                        {visited.map((cc) => (
                          <option key={cc} value={cc}>
                            {byCode[cc].tr}
                          </option>
                        ))}
                      </select>
                      {!item.addable && <small>Bu fotoğrafın adresi atlasa uygun değil.</small>}
                      {!current && !changed && hint && item.addable && (
                        <button className="pc-hint" onClick={() => choose(item.key, hint)}>
                          Öneri: {byCode[hint].tr}
                        </button>
                      )}
                      <small className="pc-state">
                        {changed
                          ? value
                            ? 'Kaydedilmedi'
                            : 'Ülkeden kaldırılacak'
                          : current
                            ? `Onaylı${placed.length > 1 ? ` · ayrıca ${placed.slice(1).map((c) => byCode[c]?.tr || c).join(', ')}` : ''}`
                            : ''}
                      </small>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      {load === 'ready' && (
        <div className="pc-bar" role="region" aria-label="Kaydet">
          <output>{note || (pending.length ? `${pending.length} fotoğrafta değişiklik var` : 'Değişiklik yok')}</output>
          <div>
            <button
              disabled={!pending.length || saving}
              onClick={() => {
                setChoices({});
                setNote('');
              }}
            >
              Vazgeç
            </button>
            <button className="primary" disabled={!pending.length || saving} onClick={save}>
              {saving ? 'Kaydediliyor…' : 'Kaydet ve yayımla'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
