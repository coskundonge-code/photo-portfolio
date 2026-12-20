'use client';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowUpRight, EyeOff, ImagePlus, RotateCcw, Search, Upload, X } from 'lucide-react';
import {
  byCode,
  ccList,
  defaults,
  emptyChapter,
  href,
  norm,
  picture,
  placeName,
  portfolio,
  stops,
  type Book,
  type Log,
  type Place,
} from '@/lib/atlas/model';
import { readVisits } from '@/lib/atlas/visits';
import {
  cloud,
  countryPhoto,
  coverChange,
  localCoverKey,
  localCoverSet,
  noCovers,
  stockSet,
  stopPhoto,
  type Choice,
  type Covers,
  type Credit,
  type Shown,
  type StockEntry,
} from '@/lib/atlas/covers';
import { derivative } from '@/lib/atlas/upload';
import './plans.css';
import './heritage.css';
import './covers.css';

const endpoint = '/api/seyir-defteri/atlas';
type Target = { kind: 'countries' | 'places'; id: string; name: string };
type Pickable = { url: string; title: string };
const readLocal = () => {
  const raw = JSON.parse(localStorage.getItem(localCoverKey) || '{}');
  return { ...localCoverSet.parse(raw), rev: Number(raw.rev) || 0 };
};

/**
 * Sahibinin ülke ve şehir fotoğrafları: her ülke ve durak için bir fotoğraf seçer, bilgisayardan yükler, temsilî
 * fotoğrafa döner ya da o yeri fotoğrafsız bırakır. Kayıt planlarla aynı yoldan gider ve sayfada hemen görünür.
 */
export default function CoverEditor({ local = false }: { local?: boolean }) {
  const [log, setLog] = useState<Log>();
  const [book, setBook] = useState<Book>({});
  const [covers, setCovers] = useState<Covers>(noCovers);
  const [rev, version] = useState<number>();
  const [gallery, setGallery] = useState<Pickable[]>([]);
  const [catalog, setCatalog] = useState<{
    places: Record<string, StockEntry>;
    credits: Record<string, Credit>;
  }>({
    places: {},
    credits: {},
  });
  const [cc, choose] = useState('');
  const [status, message] = useState('Fotoğraflar yükleniyor…');
  const [dirty, edit] = useState(false);
  const [saving, busy] = useState(false);
  const [target, aim] = useState<Target>();
  const [q, search] = useState('');
  const [uploading, upload] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [record, source, places, credits, photos] = await Promise.all([
          readVisits(local),
          local
            ? Promise.resolve(null)
            : fetch(endpoint, { cache: 'no-store' }).then((r) => {
                if (!r.ok) throw Error();
                return r.json();
              }),
          fetch('/earth/places.json').then((r) => (r.ok ? r.json() : {})),
          fetch('/earth/countries/credits.json').then((r) => (r.ok ? r.json() : {})),
          local
            ? Promise.resolve(portfolio.map((f) => ({ url: f.url, title: f.tr })))
            : import('@/lib/supabase').then(({ getPhotos }) =>
                getPhotos().then((list) =>
                  list.map((p) => ({
                    url: p.url,
                    title: [p.title, p.projects?.title].filter(Boolean).join(' · '),
                  })),
                ),
              ),
        ]);
        let chapters: Book = defaults(local);
        let data;
        if (local) {
          chapters = { ...chapters, ...JSON.parse(localStorage.getItem('atlas-local-public') || '{}') };
          data = readLocal();
        } else {
          for (const row of source.rows) chapters[row.cc] = row.content;
          data = coverChange.parse({ ...source.covers, kind: 'covers' });
        }
        if (!active) return;
        const codes = ccList(record.data);
        const asked = new URLSearchParams(location.search).get('ulke')?.toUpperCase() || '';
        setLog(record.data);
        setBook(chapters);
        setCatalog({ places, credits });
        setGallery(photos.filter((p: Pickable) => cloud.test(p.url) || (local && p.url.startsWith('/'))));
        setCovers({ countries: data.countries, places: data.places });
        version(data.rev);
        choose(codes.includes(asked) ? asked : codes.includes('JP') ? 'JP' : codes[0] || '');
        message('Seçimlerin yüklendi.');
      } catch {
        if (active) message('Kayıtların okunamadı. Oturumunu kontrol edip sayfayı yenile.');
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
  const codes = useMemo(
    () => (log ? ccList(log).sort((a, b) => byCode[a].tr.localeCompare(byCode[b].tr, 'tr')) : []),
    [log],
  );
  const stock = useMemo(
    () => (log && cc ? stockSet(log, cc, catalog.places, catalog.credits) : { places: {} }),
    [log, cc, catalog],
  );
  const list = useMemo(() => {
    const all = log && cc ? stops(log, cc) : [];
    return [...all.filter((p) => p.k === 'c'), ...all.filter((p) => p.k !== 'c')];
  }, [log, cc]);
  function set(t: Target, value: Choice | undefined) {
    setCovers((prev) => {
      const next = { ...prev[t.kind] };
      if (value) next[t.id] = value;
      else delete next[t.id];
      return { ...prev, [t.kind]: next };
    });
    edit(true);
    message('Kaydedilmemiş değişiklikler var.');
  }
  function open(t: Target) {
    aim(t);
    search('');
    dialog.current?.showModal();
  }
  function pick(url: string) {
    if (target) set(target, { url });
    dialog.current?.close();
  }
  async function send(file?: File) {
    if (!file || !target) return;
    upload(true);
    message('Fotoğraf hazırlanıyor…');
    try {
      pick(await derivative(file, local));
      message(local ? 'Fotoğraf bu önizlemeye eklendi.' : 'Fotoğraf yüklendi. Kaydetmeyi unutma.');
    } catch {
      message('Fotoğraf yüklenemedi. Başka bir dosya dene.');
    } finally {
      upload(false);
    }
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    const data = coverChange.safeParse({ kind: 'covers', rev, ...covers });
    const conflict =
      'Seçimler başka bir pencerede güncellendi. Bu değişiklikler kaydedilmedi. Sayfayı yenile.';
    if (!local && !data.success) {
      message('Kayıt biçimi geçersiz. Sayfayı yenileyip yeniden dene.');
      return;
    }
    busy(true);
    try {
      let next: number;
      if (local) {
        if (readLocal().rev !== rev) {
          message(conflict);
          return;
        }
        next = (rev || 0) + 1;
        localStorage.setItem(localCoverKey, JSON.stringify({ rev: next, ...covers }));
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
          : 'Kaydedildi. Ülke sayfası güncellendi.',
      );
    } catch {
      message('Kayıt başarısız oldu. Değişikliklerin bu ekranda duruyor.');
    } finally {
      busy(false);
    }
  }
  const query = norm(q.trim());
  const choices = gallery.filter((p) => !query || norm(p.title).includes(query)).slice(0, 120);
  const ch = book[cc] || emptyChapter();
  const own = Object.keys(covers.countries).length + Object.keys(covers.places).length;
  const card = (t: Target, photo: Shown | undefined, choice: Choice | undefined, sub: string) => {
    const source =
      choice && 'hide' in choice
        ? 'Gizli · bu yerde fotoğraf gösterilmiyor'
        : choice
          ? 'Senin seçtiğin fotoğraf'
          : photo?.frame
            ? 'Seyir defterindeki fotoğrafın'
            : photo
              ? 'Temsili · Wikimedia Commons' + (photo.credit?.author ? ' · ' + photo.credit.author : '')
              : 'Fotoğraf yok';
    return (
      <li
        key={t.kind + t.id}
        className="cv-card"
        data-kind={t.kind}
        data-id={t.id}
        data-source={
          choice ? ('hide' in choice ? 'hidden' : 'own') : photo?.own ? 'book' : photo ? 'stock' : 'none'
        }
      >
        <div className="cv-photo">
          {photo ? <img src={photo.src} alt="" loading="lazy" /> : <EyeOff aria-hidden size={26} />}
        </div>
        <div className="cv-body">
          <b>{t.name}</b>
          <small>{sub}</small>
          <small className="cv-source">{source}</small>
          <div className="cv-acts">
            <button type="button" onClick={() => open(t)}>
              <ImagePlus size={16} /> Fotoğraf seç
            </button>
            {choice && (
              <button type="button" onClick={() => set(t, undefined)}>
                <RotateCcw size={16} /> {'hide' in choice ? 'Yeniden göster' : 'Seçimi kaldır'}
              </button>
            )}
            {!(choice && 'hide' in choice) && (photo || choice) && (
              <button type="button" onClick={() => set(t, { hide: true })}>
                <EyeOff size={16} /> Gizle
              </button>
            )}
          </div>
        </div>
      </li>
    );
  };
  return (
    <main className="plan-editor hx-editor cv-editor" lang="tr">
      <nav>
        <a href={local ? '/seyir-defteri/atolye' : '/admin/seyir-defteri'}>
          <ArrowLeft size={17} /> Seyir Defteri
        </a>
        {cc && (
          <a href={href(cc)} target="_blank" rel="noreferrer">
            {byCode[cc].tr} sayfasında gör <ArrowUpRight size={17} />
          </a>
        )}
      </nav>
      <form onSubmit={save}>
        <h1>Ülke ve şehir fotoğrafları</h1>
        <p>
          {local ? 'Bu önizleme yalnızca bu tarayıcıya kaydedilir. ' : ''}Her ülke ve durak bir fotoğrafla
          görünür. Kendi fotoğrafın yoksa temsili bir Wikimedia Commons fotoğrafı kullanılır. Galerinden ya da
          bilgisayarından fotoğraf seç, istemediğini gizle, sonra kaydet.
        </p>
        <div className="hx-tools">
          <label className="cv-country">
            Ülke
            <select value={cc} onChange={(e) => choose(e.target.value)} disabled={!codes.length}>
              {codes.map((c) => {
                const n =
                  (covers.countries[c] ? 1 : 0) + stops(log!, c).filter((p) => covers.places[p.id]).length;
                return (
                  <option key={c} value={c}>
                    {byCode[c].tr} · {stops(log!, c).length} durak{n ? ' · ' + n + ' seçim' : ''}
                  </option>
                );
              })}
            </select>
          </label>
        </div>
        <fieldset disabled={saving || rev === undefined || !cc}>
          {cc && (
            <>
              <h2 className="cv-heading">Ülke kapağı</h2>
              <ul className="cv-grid cv-cover">
                {card(
                  { kind: 'countries', id: cc, name: byCode[cc].tr },
                  countryPhoto(cc, ch, covers, stock.country, 900),
                  covers.countries[cc],
                  'Ülke sayfasının üstünde, kartlarda ve ana sayfadaki kürede görünür.',
                )}
              </ul>
              <h2 className="cv-heading">
                Şehirler ve yerler <small>{list.length}</small>
              </h2>
              <ul className="cv-grid">
                {list.map((p: Place) =>
                  card(
                    { kind: 'places', id: p.id, name: placeName(p, 'tr') },
                    stopPhoto(p, ch, covers, stock, 600),
                    covers.places[p.id],
                    p.k === 'c' ? 'Şehir' : 'Yer',
                  ),
                )}
              </ul>
            </>
          )}
        </fieldset>
        <footer>
          <div>
            <strong>{own} elle seçim</strong>
            <output aria-live="polite">{status}</output>
          </div>
          <button type="submit" disabled={!dirty || saving || rev === undefined}>
            {saving ? 'Kaydediliyor…' : local ? 'Önizlemeyi kaydet' : 'Değişiklikleri kaydet'}
          </button>
        </footer>
      </form>
      <dialog ref={dialog} className="cv-dialog" aria-label="Fotoğraf seç" onClose={() => aim(undefined)}>
        <header>
          <b>{target?.name} için fotoğraf</b>
          <button type="button" aria-label="Kapat" onClick={() => dialog.current?.close()}>
            <X size={18} />
          </button>
        </header>
        <div className="cv-dtools">
          <label className="cv-upload">
            <Upload size={16} /> {uploading ? 'Yükleniyor…' : 'Bilgisayardan yükle'}
            <input
              type="file"
              accept="image/*"
              disabled={uploading}
              onChange={(e) => {
                send(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          <label className="hx-find">
            <Search size={17} aria-hidden />
            <input
              type="search"
              value={q}
              placeholder="Galeride ara"
              aria-label="Galeride ara"
              onChange={(e) => search(e.target.value)}
            />
          </label>
        </div>
        <ul className="cv-gallery">
          {choices.map((p) => (
            <li key={p.url}>
              <button type="button" onClick={() => pick(p.url)} title={p.title}>
                <img src={picture(p.url, 320)} alt={p.title} loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
        {!choices.length && <p>Galeride eşleşen fotoğraf yok.</p>}
        {gallery.length > choices.length && !query && (
          <p className="hx-more-note">
            Galerinde {gallery.length} fotoğraf var. Aradığını bulmak için adını yaz.
          </p>
        )}
      </dialog>
    </main>
  );
}
