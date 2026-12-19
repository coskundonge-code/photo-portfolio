'use client';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowUpRight, Search } from 'lucide-react';
import { atlas, byCode, norm, placeName, type Log, type Place } from '@/lib/atlas/model';
import { readVisits } from '@/lib/atlas/visits';
import {
  heritageChange,
  loadSites,
  localHeritageKey,
  seenSites,
  siteLink,
  type Site,
} from '@/lib/atlas/heritage';
import './plans.css';
import './heritage.css';

const endpoint = '/api/seyir-defteri/atlas';
type View = 'seen' | 'fixed' | 'all';
const readLocal = () =>
  JSON.parse(localStorage.getItem(localHeritageKey) || '{"rev":0,"seen":[],"unseen":[]}');

/**
 * Sahibinin miras düzeltmeleri: duraklarına yakın alanlar kendiliğinden "gördüm" sayılır. Yanlış sayılanı kaldırır,
 * durağı olmayan bir alanı ekler. Kayıt planlarla aynı yoldan gider ve Dünya Mirasları sekmesinde hemen görünür.
 */
export default function HeritageEditor({ local = false }: { local?: boolean }) {
  const [list, setList] = useState<Site[]>();
  const [log, setLog] = useState<Log>();
  const [added, setAdded] = useState<Set<number>>(new Set());
  const [removed, setRemoved] = useState<Set<number>>(new Set());
  const [rev, version] = useState<number>();
  const [status, message] = useState('Miras listesi yükleniyor…');
  const [dirty, edit] = useState(false);
  const [saving, busy] = useState(false);
  const [view, show] = useState<View>('seen');
  const [q, search] = useState('');
  // Bu oturumda dokunulan satırlar, işareti değişse de görünümden kaybolmaz; geri almak kolay olsun.
  const [touched, touch] = useState<Set<number>>(new Set());
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [sites, record, source] = await Promise.all([
          loadSites(),
          readVisits(local),
          local
            ? Promise.resolve(readLocal())
            : fetch(endpoint + '?miras', { cache: 'no-store' }).then((r) => {
                if (!r.ok) throw Error();
                return r.json().then((d) => d.heritage);
              }),
        ]);
        const data = heritageChange.parse({ ...source, kind: 'heritage' });
        if (!active) return;
        setList(sites.list);
        setLog(record.data);
        setAdded(new Set(data.seen));
        setRemoved(new Set(data.unseen));
        version(data.rev);
        message('Düzeltmelerin yüklendi.');
      } catch {
        if (active)
          message('Miras listesi ya da kayıtların okunamadı. Oturumunu kontrol edip sayfayı yenile.');
      }
    })();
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
  const auto = useMemo(() => (list && log ? seenSites(log, list) : new Map<number, Place>()), [list, log]);
  const isSeen = (id: number) => (auto.has(id) && !removed.has(id)) || added.has(id);
  function toggle(id: number) {
    const a = new Set(added),
      r = new Set(removed);
    if (isSeen(id)) {
      a.delete(id);
      if (auto.has(id)) r.add(id);
    } else {
      r.delete(id);
      if (!auto.has(id)) a.add(id);
    }
    setAdded(a);
    setRemoved(r);
    touch(new Set(touched).add(id));
    edit(true);
    message('Kaydedilmemiş değişiklikler var.');
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    const body = { kind: 'heritage' as const, rev, seen: Array.from(added), unseen: Array.from(removed) };
    const data = heritageChange.safeParse(body);
    if (!data.success) return;
    const conflict =
      'Düzeltmeler başka bir pencerede güncellendi. Bu değişiklikler kaydedilmedi. Sayfayı yenile.';
    busy(true);
    try {
      let next;
      if (local) {
        if (readLocal().rev !== rev) {
          message(conflict);
          return;
        }
        next = data.data.rev + 1;
        localStorage.setItem(
          localHeritageKey,
          JSON.stringify({ rev: next, seen: data.data.seen, unseen: data.data.unseen }),
        );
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
        next = (await response.json()).rev;
      }
      version(next);
      edit(false);
      message(
        local
          ? 'Yerel önizlemeye kaydedildi. Canlı site değişmedi.'
          : 'Kaydedildi. Dünya Mirasları sekmesi güncellendi.',
      );
    } catch {
      message('Kayıt başarısız oldu. Değişikliklerin bu ekranda duruyor.');
    } finally {
      busy(false);
    }
  }
  const country = (cc: string) => byCode[cc]?.tr || cc;
  const query = norm(q.trim());
  const rows = (list || []).filter((s) => {
    if (query)
      return (
        norm(s.name).includes(query) ||
        s.cc.some((c) => norm(country(c)).includes(query) || c === q.trim().toUpperCase())
      );
    if (touched.has(s.id) && view !== 'all') return true;
    if (view === 'seen') return isSeen(s.id);
    if (view === 'fixed') return added.has(s.id) || removed.has(s.id);
    return true;
  });
  const shown = rows.slice(0, 200);
  const total = (list || []).filter((s) => isSeen(s.id)).length;
  return (
    <main className="plan-editor hx-editor" lang="tr">
      <nav>
        <a href={local ? '/seyir-defteri/atolye' : '/admin/seyir-defteri'}>
          <ArrowLeft size={17} /> Seyir Defteri
        </a>
        <Link href={atlas + '#miras'} target="_blank">
          Dünya Mirasları’nda gör <ArrowUpRight size={17} />
        </Link>
      </nav>
      <form onSubmit={save}>
        <h1>Dünya Mirasları</h1>
        <p>
          {local ? 'Bu önizleme yalnızca bu tarayıcıya kaydedilir. ' : ''}Duraklarına yakın miras alanları
          kendiliğinden “gördüm” sayılır. Yanlış sayılanın işaretini kaldır, durağı olmayan ama gördüğün alanı
          arayıp işaretle, sonra kaydet.
        </p>
        <div className="hx-tools">
          <label className="hx-find">
            <Search size={17} aria-hidden />
            <input
              type="search"
              value={q}
              placeholder="Miras alanı ya da ülke ara"
              aria-label="Miras alanı ya da ülke ara"
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <div className="hx-views" role="group" aria-label="Gösterilen alanlar">
            {(
              [
                ['seen', 'Gördüklerim · ' + total],
                ['fixed', 'Düzelttiklerim · ' + (added.size + removed.size)],
                ['all', 'Tümü · ' + (list?.length ?? 0)],
              ] as [View, string][]
            ).map(([k, label]) => (
              <button
                type="button"
                key={k}
                aria-pressed={!query && view === k}
                onClick={() => {
                  search('');
                  show(k);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <fieldset disabled={saving || rev === undefined}>
          <ul className="hx-pick">
            {shown.map((s) => {
              const p = auto.get(s.id);
              const note = added.has(s.id)
                ? 'Elle eklendi'
                : removed.has(s.id)
                  ? 'Elle kaldırıldı'
                  : p
                    ? 'Durağa yakın: ' + placeName(p, 'tr')
                    : '';
              return (
                <li key={s.id} data-seen={isSeen(s.id) || undefined}>
                  <label>
                    <input
                      type="checkbox"
                      value={s.id}
                      checked={isSeen(s.id)}
                      onChange={() => toggle(s.id)}
                    />
                    <span>
                      <b>{s.name}</b>
                      <small>
                        {s.cc.map(country).join(' · ')}
                        {note && ' · ' + note}
                      </small>
                    </span>
                  </label>
                  <a
                    href={siteLink(s.id)}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={s.name + ' UNESCO sayfası'}
                  >
                    <ArrowUpRight size={16} />
                  </a>
                </li>
              );
            })}
          </ul>
          {rows.length > shown.length && (
            <p className="hx-more-note">
              {rows.length - shown.length} alan daha var. Aradığını bulmak için adını ya da ülkesini yaz.
            </p>
          )}
          {list && !rows.length && <p>Eşleşen miras alanı yok.</p>}
        </fieldset>
        <footer>
          <div>
            <strong>
              {total} gördüğüm alan · {added.size} eklenen · {removed.size} kaldırılan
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
