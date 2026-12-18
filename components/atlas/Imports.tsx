'use client';
import { useState, useRef, useEffect } from 'react';
import { Frame, Log, byCode, distance, tags, word, picture } from '@/lib/atlas/model';
import catalog from '@/lib/atlas/portfolio.json';
import type { Photo } from '@/lib/supabase';
import { Upload, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { z } from 'zod';
const report = z.record(
  z.string().regex(/^[a-f0-9]{64}$/),
  z.object({
    tag: z.string().max(30),
    cc: z.string().max(3).optional(),
    point: z.string().max(30).nullish(),
    source: z.string().max(20).optional(),
    date: z.string().max(10).optional(),
    camera: z.string().max(100).optional(),
    lens: z.string().max(100).optional(),
    rank: z.number(),
    dark: z.boolean(),
    repeat: z.boolean(),
  }),
);
type Source = Frame & { label: string; rank?: number; issue?: string; suggested?: string; original?: File };
const fromSite: Source[] = catalog.map((x) => ({
  id: 'web-' + x.id,
  label: x.alt,
  url: 'https://res.cloudinary.com/dgiak1uhc/image/upload/' + x.src,
  tr: x.tr,
  en: x.en,
  tag: x.tag,
  cc: x.cc,
  point: x.point,
  camera: x.camera,
  date: x.date,
  settings: x.settings,
  verified: !!x.point,
  issue: x.repeat ? 'Tekrar · ' + catalog[x.repeat - 1].alt : x.reject ? 'Teknik kontrol' : undefined,
  rank: x.pick ? 1 : undefined,
}));
function cardMeta(f: Source) {
  return [f.label, f.date, f.camera, f.settings].filter(Boolean).join(' · ');
}
function Thumb({ item }: { item: Source }) {
  const [url, set] = useState('');
  useEffect(() => {
    if (item.original) {
      const u = URL.createObjectURL(item.original);
      set(u);
      return () => URL.revokeObjectURL(u);
    }
  }, [item]);
  return <img loading="lazy" alt={item.tr} src={item.original ? url || undefined : picture(item.url, 380)} />;
}
async function inspect(file: File, log: Log, ai: z.infer<typeof report>) {
  const sum = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  const id = Array.from(new Uint8Array(sum))
    .map((x) => x.toString(16).padStart(2, '0'))
    .join('');
  const row = ai[id];
  const exifr = await import('exifr');
  const metadata = await exifr
    .parse(file, {
      pick: [
        'DateTimeOriginal',
        'Model',
        'LensModel',
        'GPSLatitude',
        'GPSLongitude',
        'GPSLatitudeRef',
        'GPSLongitudeRef',
        'ExposureTime',
        'FocalLength',
        'FNumber',
        'ISO',
      ],
    })
    .catch(() => null);
  let date = row?.date,
    point = row?.point || undefined,
    cc = row?.cc,
    source = row?.source;
  const dt = metadata?.DateTimeOriginal;
  if (dt instanceof Date && Number.isFinite(dt.valueOf()))
    date = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  if (Number.isFinite(metadata?.latitude) && Number.isFinite(metadata?.longitude)) {
    const here = { n: '', cc: '', lat: metadata.latitude, lng: metadata.longitude };
    const near = log.places.map((p) => ({ p, d: distance(here, p) })).sort((a, b) => a.d - b.d)[0];
    if (near?.d < 25) {
      point = near.p.id;
      cc = near.p.cc;
      source = 'gps-nearby';
    }
  }
  const tag = tags[row?.tag] ? row.tag : 'street';
  return {
    id,
    url: '',
    original: file,
    label: file.name,
    cc,
    point,
    verified: false,
    tag,
    date,
    camera: metadata?.Model || row?.camera,
    lens: metadata?.LensModel || row?.lens,
    settings: [
      metadata?.FocalLength && metadata.FocalLength + ' mm',
      metadata?.FNumber && 'ƒ/' + metadata.FNumber,
      metadata?.ExposureTime && '1/' + Math.round(1 / metadata.ExposureTime) + ' s',
      metadata?.ISO && 'ISO ' + metadata.ISO,
    ]
      .filter(Boolean)
      .join(' · '),
    issue: row?.dark ? 'Pozlama kontrolü' : row?.repeat ? 'Olası tekrar' : undefined,
    rank: row?.rank,
    suggested: source === 'gps-nearby' ? 'GPS yakınlığı' : source === 'visual' ? 'Görsel tahmin' : undefined,
    ...word(row ? tags[tag].tr : 'Yeni kare', row ? tags[tag].en : 'New frame'),
  } as Source;
}
// A preview derivative contains no EXIF block, GPS or camera serial number.
async function derivative(file: File, local: boolean) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const max = local ? 960 : 2560,
    scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height)),
    can = document.createElement('canvas');
  can.width = Math.max(1, Math.round(bitmap.width * scale));
  can.height = Math.max(1, Math.round(bitmap.height * scale));
  can.getContext('2d')!.drawImage(bitmap, 0, 0, can.width, can.height);
  bitmap.close();
  if (local) return can.toDataURL('image/jpeg', 0.74);
  const blob = await new Promise<Blob>((ok, no) =>
    can.toBlob((b) => (b ? ok(b) : no(new Error())), 'image/jpeg', 0.9),
  );
  const { smartUploadToCloudinary } = await import('@/lib/cloudinary');
  const url = await smartUploadToCloudinary(new File([blob], 'atlas.jpg', { type: 'image/jpeg' }));
  if (!url) throw new Error('upload');
  return url;
}

export default function Imports({
  cc,
  local,
  log,
  frames,
  extras,
  add,
  setProcessing,
  saving,
  target,
}: {
  target?: string;
  setProcessing: (value: boolean) => void;
  saving: boolean;
  cc: string;
  local: boolean;
  log: Log;
  frames: Frame[];
  extras: Photo[];
  add: (list: Frame[]) => void;
}) {
  const [filter, choose] = useState('pick'),
    [page, to] = useState(0),
    [q, search] = useState(''),
    [files, put] = useState<Source[]>([]);
  const [chosen, mark] = useState<string[]>([]),
    [message, tell] = useState(''),
    [working, busy] = useState(false);
  const ai = useRef<z.infer<typeof report>>({}),
    cancel = useRef(false);
  const [group, groupBy] = useState('all');
  useEffect(() => {
    mark([]);
    to(0);
    search('');
    if (target !== undefined) choose('all');
  }, [cc, target]);
  const site: Source[] = [
    ...fromSite,
    ...extras
      .filter(
        (f) =>
          !fromSite.some((s) => s.url === f.url) &&
          /^https:\/\/res\.cloudinary\.com\/dgiak1uhc\/image\/upload\//.test(f.url),
      )
      .map((f) => ({
        id: 'db-' + f.id,
        label: f.title || 'Portföy',
        url: f.url,
        tr: f.title || 'Portföy',
        en: f.title || 'Portfolio',
        tag: 'street',
      })),
  ];
  const list =
    filter === 'files'
      ? files.filter(
          (f) =>
            group === 'all' || (group === 'country' ? f.cc === cc : group === 'unknown' ? !f.cc : !!f.issue),
        )
      : site;
  const filtered = list.filter(
    (f) =>
      (filter === 'pick'
        ? !!f.rank
        : filter === 'issue'
          ? !!f.issue
          : filter === 'country'
            ? f.cc === cc
            : filter === 'free'
              ? !f.cc && !f.issue
              : true) &&
      [f.tr, f.label, f.en, f.camera, f.cc, tags[f.tag]?.tr]
        .join(' ')
        .toLocaleLowerCase('tr')
        .includes(q.toLocaleLowerCase('tr')),
  );
  const showing = filtered.slice(page * 12, page * 12 + 12);
  const existing = (f: Source) => frames.find((k) => k.id === f.id || k.url === f.url);
  const existsAlready = (f: Source) => {
    const old = existing(f);
    return !!old && (target === undefined || (old.point || '') === target);
  };
  const candidates =
    filter === 'files'
      ? filtered
          .filter((x) => !x.issue && x.rank != null && (!x.cc || x.cc === cc) && !existsAlready(x))
          .slice(0, 12)
      : [];
  const select = (id: string) => mark((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  const tabs = [
    ['pick', 'Seçki · ' + site.filter((x) => x.rank).length],
    ['all', 'Portföy · ' + site.length],
    ['country', byCode[cc].tr + ' adayları'],
    ['free', 'Konumsuz'],
    ['issue', 'Kontrol · ' + site.filter((f) => f.issue).length],
    ['files', 'Yeni dosyalar · ' + files.length],
  ];
  async function ingest(input: FileList | null) {
    if (!input?.length) return;
    cancel.current = false;
    setProcessing(true);
    busy(true);
    const next: Source[] = [],
      seen = new Set<string>();
    let failed = 0,
      repeats = 0;
    for (const file of Array.from(input)) {
      if (cancel.current) break;
      if (!/\.(jpe?g|webp|png|avif)$/i.test(file.name)) {
        failed++;
        continue;
      }
      try {
        const row = await inspect(file, log, ai.current);
        if (seen.has(row.id)) {
          repeats++;
          continue;
        }
        next.push(row);
        seen.add(row.id);
      } catch {
        failed++;
      }
      if (next.length % 10 === 0) tell(next.length + ' / ' + input.length + ' incelendi');
    }
    put(next.sort((a, b) => Number(!!a.issue) - Number(!!b.issue) || (b.rank ?? -100) - (a.rank ?? -100)));
    to(0);
    mark([]);
    search('');
    choose('files');
    groupBy('all');
    busy(false);
    setProcessing(false);
    tell(
      `${next.length} ayrı dosya · ${repeats} birebir tekrar · ${failed} desteklenmeyen veya okunamayan dosya`,
    );
  }
  async function insert() {
    cancel.current = false;
    busy(true);
    setProcessing(true);
    const rows = [...site, ...files].filter((x) => chosen.includes(x.id));
    if (rows.filter((x) => !existing(x)).length + frames.length > 600) {
      tell('Bir ülkenin seçkisi en fazla 600 kare olabilir.');
      busy(false);
      setProcessing(false);
      return;
    }
    const done: Frame[] = [];
    let failed = 0;
    for (const x of rows) {
      if (cancel.current) break;
      const { original, label, issue, rank, suggested, ...frame } = x;
      try {
        const prior = existing(x);
        if (prior) {
          done.push(prior);
          continue;
        }
        const url = original ? await derivative(original, local) : x.url;
        const point =
          x.cc === cc && log.places.some((p) => p.id === x.point && p.cc === cc) ? x.point : undefined;
        done.push({ ...frame, url, cc, point, verified: !!point && !!x.verified });
      } catch {
        failed++;
      }
    }
    if (done.length) add(done);
    mark([]);
    busy(false);
    setProcessing(false);
    tell(done.length + ' kare taslağa eklendi.' + (failed ? ' Okunamayan dosya sayısı ' + failed : ''));
  }
  return (
    <div className="as-import">
      <div className="as-head">
        <h2>Arşivden seç</h2>
        <span>{filtered.length} kayıt</span>
      </div>
      <p>
        Önce isteğe bağlı yapay zekâ listesini, sonra fotoğrafları seç. Görsel tahminler ve en yakın GPS
        durakları onaylanana kadar haritaya çıkmaz.
      </p>
      <div className="as-row">
        <label className="as-file">
          AI listesi · JSON
          <input
            type="file"
            accept=".json"
            disabled={working}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              try {
                ai.current = report.parse(JSON.parse(await f.text()));
                tell(Object.keys(ai.current).length + ' analiz yüklendi. Eşleştirme için fotoğrafları seç.');
              } catch {
                tell('Analiz dosyası geçersiz.');
              }
            }}
          />
        </label>
        <label className="as-file">
          <Upload size={15} /> Fotoğraf seç
          <input
            type="file"
            disabled={working}
            multiple
            accept="image/jpeg,image/png,image/avif,image/webp"
            onChange={(e) => ingest(e.target.files)}
          />
        </label>
        {working && <button onClick={() => (cancel.current = true)}>İşlemi durdur</button>}
      </div>
      {!local && (
        <p>
          Yeni dosyaları taslağa aktardığında GPS bilgileri temizlenmiş kopyalar Cloudinary’ye yüklenir.
          Bağlantıyı bilenler görüntüleyebilir.
        </p>
      )}
      <span role="status">{message}</span>
      <div className="as-row">
        {tabs.map(([k, t]) => (
          <button
            key={k}
            aria-pressed={filter === k}
            onClick={() => {
              choose(k);
              to(0);
              mark([]);
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {filter === 'files' && (
        <div className="as-row">
          <select
            value={group}
            aria-label="Dosyaları süz"
            onChange={(e) => {
              groupBy(e.target.value);
              to(0);
              mark([]);
            }}
          >
            <option value="all">Tüm dosyalar</option>
            <option value="country">{byCode[cc].tr} adayları</option>
            <option value="unknown">Konum bulunamadı</option>
            <option value="issues">Kontrol gerekenler</option>
          </select>
          {candidates.length > 0 && (
            <button disabled={working} onClick={() => mark(candidates.map((x) => x.id))}>
              AI sırasıyla ilk {candidates.length} kareyi seç
            </button>
          )}
          {files.length > 0 && (
            <small>
              Ülke değiştirince dosyalar bu sekmede kalır. Tekrar ve pozlama uyarıları toplu seçimin
              dışındadır.
            </small>
          )}
        </div>
      )}
      <input
        placeholder="Fotoğraf adı, konu veya makine ara"
        value={q}
        onChange={(e) => {
          search(e.target.value);
          to(0);
        }}
      />
      <div className="as-contact">
        {showing.map((f) => {
          const exists = existsAlready(f);
          return (
            <button
              key={f.id}
              onClick={() => select(f.id)}
              disabled={exists || working}
              aria-pressed={chosen.includes(f.id)}
            >
              <Thumb item={f} />
              <b>{f.tr}</b>
              <small>
                {f.issue ||
                  [
                    f.point
                      ? log.places.find((p) => p.id === f.point)?.n
                      : f.cc
                        ? byCode[f.cc]?.tr
                        : 'Konum yok',
                    f.suggested || (!f.verified && f.cc ? 'Aday' : ''),
                    tags[f.tag]?.tr,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
              </small>
              <small>{cardMeta(f)}</small>
              {(existing(f) || chosen.includes(f.id)) && (
                <span>
                  <Check size={16} />
                  {exists ? 'Eklendi' : chosen.includes(f.id) ? 'Seçildi' : 'Konumu değiştir'}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="as-row">
        <button aria-label="Önceki sayfa" onClick={() => to(page - 1)} disabled={!page}>
          <ChevronLeft size={15} />
        </button>
        {page + 1} / {Math.max(1, Math.ceil(filtered.length / 12))}
        <button
          aria-label="Sonraki sayfa"
          onClick={() => to(page + 1)}
          disabled={filtered.length <= (page + 1) * 12}
        >
          <ChevronRight size={15} />
        </button>
        <button disabled={!chosen.length || working} onClick={() => mark([])}>
          Seçimi temizle
        </button>
        <button className="primary" disabled={working || saving || !chosen.length} onClick={insert}>
          Taslağa ekle · {chosen.length}
        </button>
      </div>
    </div>
  );
}
