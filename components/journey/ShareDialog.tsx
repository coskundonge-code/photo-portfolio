'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Link2, Share2, X } from 'lucide-react';
import { Lang, Log, byCode } from '@/lib/atlas/model';
import { MINT, SHADES, journey, percentOf, type Journey } from '@/lib/atlas/journey';
import { MAP_H, MAP_W, smallDots, useWorld, type World } from './WorldShade';
import './journey.css';

export type Format = 'story' | 'square' | 'wide';
const SIZE: Record<Format, [number, number]> = { story: [1080, 1920], square: [1080, 1080], wide: [1600, 900] };
const SANS = '"DM Sans", system-ui, sans-serif',
  SERIF = '"Cormorant Garamond", Georgia, serif';

type Pen = CanvasRenderingContext2D & { letterSpacing?: string };
function text(g: Pen, s: string, x: number, y: number, font: string, color: string, spacing = '0px') {
  g.font = font;
  g.fillStyle = color;
  if ('letterSpacing' in g) g.letterSpacing = spacing;
  g.fillText(s, x, y);
  const w = g.measureText(s).width;
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  return w;
}
function drawMap(g: Pen, w: World, j: Journey, x: number, y: number, width: number) {
  const s = width / MAP_W;
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.lineJoin = 'round';
  g.strokeStyle = '#0b0b0b';
  g.lineWidth = 1.15 / s;
  for (const shape of w.shapes) {
    const p = new Path2D(shape.d);
    const lv = j.levels[shape.cc];
    g.fillStyle = lv ? SHADES[lv] : SHADES[0];
    g.fill(p);
    g.stroke(p);
  }
  g.lineWidth = 1.6 / s;
  for (const d of smallDots(w, j.order)) {
    g.beginPath();
    g.arc(d.x, d.y, 6, 0, Math.PI * 2);
    g.fillStyle = SHADES[j.levels[d.cc] || 1];
    g.fill();
    g.stroke();
  }
  g.restore();
  return (width * MAP_H) / MAP_W;
}

async function render(format: Format, j: Journey, w: World, l: Lang) {
  const tr = l === 'tr',
    t = (a: string, b: string) => (tr ? a : b);
  await Promise.all(
    [`700 100px ${SANS}`, `500 40px ${SANS}`, `500 100px ${SERIF}`, `italic 500 60px ${SERIF}`].map((f) =>
      document.fonts.load(f).catch(() => []),
    ),
  );
  const [W, H] = SIZE[format];
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d') as Pen;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b0b0b');
  bg.addColorStop(0.62, '#141414');
  bg.addColorStop(1, '#1f1f1f');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W / 2, 0, 0, W / 2, 0, W * 0.85);
  glow.addColorStop(0, 'rgba(243, 203, 146, 0.1)');
  glow.addColorStop(1, 'rgba(243, 203, 146, 0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);
  g.textBaseline = 'alphabetic';

  const white = '#ffffff',
    soft = 'rgba(255,255,255,0.72)',
    dim = 'rgba(255,255,255,0.6)';
  const unit = t('ülke', j.countries === 1 ? 'country' : 'countries');
  const kicker = t('COŞKUN DÖNGE · SEYİR DEFTERİ', 'COŞKUN DÖNGE · TRAVEL LOG');
  const shareLine = (x: number, y: number, size: number) => {
    const p = percentOf(j.share, l);
    if (tr) {
      const a = text(g, 'Dünyadaki ülkelerin ', x, y, `400 ${size}px ${SANS}`, soft);
      text(g, p, x + a, y, `700 ${size}px ${SANS}`, MINT);
    } else {
      const a = text(g, p, x, y, `700 ${size}px ${SANS}`, MINT);
      text(g, ' of the world’s countries', x + a, y, `400 ${size}px ${SANS}`, soft);
    }
  };
  const counters = (x: number, y: number, size: number, gap: number, row: boolean) => {
    const items: [number, string][] = [
      [j.cities, t('ŞEHİR', 'CITIES')],
      [j.places, t('YER', 'PLACES')],
      [j.continents.length, t('KITA', 'CONTINENTS')],
    ];
    items.forEach(([n, label], i) => {
      const cx = row ? x + i * gap : x,
        cy = row ? y : y + i * gap;
      text(g, String(n), cx, cy, `500 ${Math.round(size * 1.12)}px ${SERIF}`, white);
      text(g, label, cx, cy + size * 0.48, `700 ${Math.round(size * 0.3)}px ${SANS}`, dim, '3px');
    });
  };
  const topLine = (x: number, y: number, size: number, center = false) => {
    if (!j.top) return;
    const name = byCode[j.top.cc][l];
    const rest = ` · ${j.top.cities} ${t('şehir', j.top.cities === 1 ? 'city' : 'cities')}`;
    g.font = `700 ${size}px ${SANS}`;
    const wName = g.measureText(name).width;
    g.font = `400 ${size}px ${SANS}`;
    const wRest = g.measureText(rest).width;
    const left = center ? x - (wName + wRest + size * 1.1) / 2 : x;
    // konum işareti
    g.save();
    g.strokeStyle = MINT;
    g.lineWidth = size * 0.11;
    const px = left + size * 0.4,
      py = y - size * 0.62;
    g.beginPath();
    g.arc(px, py, size * 0.28, Math.PI * 0.85, Math.PI * 2.15);
    g.lineTo(px, py + size * 0.55);
    g.closePath();
    g.stroke();
    g.beginPath();
    g.arc(px, py, size * 0.09, 0, Math.PI * 2);
    g.stroke();
    g.restore();
    const tx = left + size * 1.1;
    text(g, t('EN ÇOK GEZDİĞİM', 'MOST EXPLORED'), tx, y - size * 1.05, `700 ${Math.round(size * 0.42)}px ${SANS}`, MINT, '3px');
    text(g, name, tx, y, `700 ${size}px ${SANS}`, white);
    text(g, rest, tx + wName, y, `400 ${size}px ${SANS}`, soft);
  };
  const signature = (x: number, y: number, size: number, align: CanvasTextAlign) => {
    g.textAlign = align;
    text(g, 'Coşkun Dönge', x, y, `italic 500 ${size}px ${SERIF}`, white);
    text(g, 'coskundonge.com', x, y + size * 0.62, `700 ${Math.round(size * 0.36)}px ${SANS}`, dim, '2px');
    g.textAlign = 'left';
  };

  if (format === 'square') {
    const pad = 76;
    text(g, kicker, pad, 112, `700 26px ${SANS}`, MINT, '5px');
    const nw = text(g, String(j.countries), pad - 6, 352, `500 300px ${SERIF}`, MINT, '-6px');
    text(g, unit, pad + nw + 26, 262, `500 84px ${SERIF}`, white);
    shareLine(pad + nw + 30, 328, 36);
    const mh = drawMap(g, w, j, pad, 410, W - pad * 2);
    counters(pad, 410 + mh - 150, 54, 88, false);
    topLine(pad, H - 84, 42);
    signature(W - pad, H - 104, 56, 'right');
  } else if (format === 'story') {
    const pad = 84;
    text(g, kicker, pad, 220, `700 30px ${SANS}`, MINT, '6px');
    text(g, t('Bugüne kadar gezdiğim', 'So far I have explored'), pad, 312, `700 56px ${SANS}`, white);
    text(g, String(j.countries), pad - 8, 620, `500 380px ${SERIF}`, MINT, '-8px');
    text(g, unit, pad, 720, `500 100px ${SERIF}`, white);
    shareLine(pad, 792, 40);
    const mh = drawMap(g, w, j, pad - 20, 860, W - (pad - 20) * 2);
    counters(pad, 860 + mh + 110, 76, 300, true);
    topLine(pad, 860 + mh + 250, 46);
    signature(W / 2, H - 210, 66, 'center');
  } else {
    const pad = 90;
    text(g, kicker, pad, 132, `700 26px ${SANS}`, MINT, '5px');
    text(g, String(j.countries), pad - 6, 396, `500 300px ${SERIF}`, MINT, '-6px');
    text(g, unit, pad, 470, `500 80px ${SERIF}`, white);
    shareLine(pad, 526, 30);
    counters(pad, 640, 58, 210, true);
    topLine(pad, 812, 36);
    const mw = 920;
    const mh = (mw * MAP_H) / MAP_W;
    drawMap(g, w, j, W - mw - 70, (H - mh) / 2 - 20, mw);
    signature(W - 76, H - 74, 50, 'right');
  }
  return new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('png'))), 'image/png'));
}

type Props = { log: Log; l: Lang; open: boolean; onClose: () => void };
export default function ShareDialog({ log, l, open, onClose }: Props) {
  const tr = l === 'tr',
    t = (a: string, b: string) => (tr ? a : b);
  const ref = useRef<HTMLDialogElement>(null);
  const j = useMemo(() => journey(log), [log]);
  const world = useWorld();
  const [format, setFormat] = useState<Format>('square');
  const [image, setImage] = useState<{ blob: Blob; url: string; format: Format }>();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Çizilen görseller boyut başına saklanır: boyutlar arasında gidip gelmek beklemez.
  const made = useRef<{ j: typeof j; l: Lang; images: Map<Format, { blob: Blob; url: string }> }>();
  useEffect(() => {
    if (!open || !world) return;
    if (!made.current || made.current.j !== j || made.current.l !== l) {
      made.current?.images.forEach((v) => URL.revokeObjectURL(v.url));
      made.current = { j, l, images: new Map() };
    }
    const store = made.current.images;
    const saved = store.get(format);
    if (saved) {
      setImage({ ...saved, format });
      return;
    }
    let live = true;
    setNote('');
    render(format, j, world, l)
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        store.set(format, { blob, url });
        if (live) setImage({ blob, url, format });
      })
      .catch(() => live && setNote(t('Görsel hazırlanamadı. Sayfayı yenileyip tekrar deneyin.', 'Could not create the image. Reload and try again.')));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, world, format, j, l]);
  useEffect(() => () => made.current?.images.forEach((v) => URL.revokeObjectURL(v.url)), []);

  const ready = image?.format === format ? image : undefined;
  const name = `coskun-donge-seyir-defteri-${format}.png`;
  const site = typeof location === 'undefined' ? 'https://www.coskundonge.com/' : location.origin + '/';
  const download = () => {
    if (!ready) return;
    const a = document.createElement('a');
    a.href = ready.url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setNote(t('Görsel indirildi.', 'Image downloaded.'));
  };
  const share = async () => {
    if (!ready) return;
    const file = new File([ready.blob], name, { type: 'image/png' });
    const data = { files: [file], title: 'Coşkun Dönge', text: site };
    if (navigator.canShare?.(data)) {
      setBusy(true);
      try {
        await navigator.share(data);
      } catch (e) {
        if ((e as Error).name !== 'AbortError') download();
      } finally {
        setBusy(false);
      }
    } else download();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(site);
      setNote(t('Bağlantı kopyalandı.', 'Link copied.'));
    } catch {
      setNote(site);
    }
  };
  const formats: [Format, string][] = [
    ['story', t('Hikâye 9:16', 'Story 9:16')],
    ['square', t('Kare 1:1', 'Square 1:1')],
    ['wide', t('Geniş 16:9', 'Wide 16:9')],
  ];
  return (
    <dialog
      ref={ref}
      className="js-dialog"
      aria-label={t('Seyahat kartını paylaş', 'Share travel card')}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) ref.current.close();
      }}
    >
      <div>
        <header>
          {t('Seyahat kartım', 'My travel card')}
          <button onClick={() => ref.current?.close()} aria-label={t('Kapat', 'Close')}>
            <X size={19} />
          </button>
        </header>
        <div className="js-formats" role="group" aria-label={t('Boyut', 'Size')}>
          {formats.map(([f, label]) => (
            <button key={f} aria-pressed={format === f} onClick={() => setFormat(f)}>
              {label}
            </button>
          ))}
        </div>
        <div className="js-preview">
          {ready ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ready.url} alt={t('Seyahat kartı önizlemesi', 'Travel card preview')} />
          ) : (
            <p>{t('Hazırlanıyor…', 'Preparing…')}</p>
          )}
        </div>
        <div className="js-buttons">
          <button className="js-main" disabled={!ready || busy} onClick={share}>
            <Share2 size={18} />
            {t('Görseli paylaş', 'Share image')}
          </button>
          <button disabled={!ready} onClick={download}>
            <Download size={18} />
            {t('İndir', 'Download')}
          </button>
          <button onClick={copy}>
            <Link2 size={18} />
            {t('Bağlantıyı kopyala', 'Copy link')}
          </button>
        </div>
        <p className="js-status" role="status">
          {note}
        </p>
      </div>
    </dialog>
  );
}
