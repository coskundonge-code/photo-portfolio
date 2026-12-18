// "Fotoğrafların ülkeleri" ekranının kuralları (components/atlas/PhotoCountries.tsx).
// Galerideki her fotoğrafa bir ülke seçilir; seçilen ülkenin bölümüne fotoğraf "onaylı" olarak eklenir.
// Onaylı fotoğraflar ülke sayfasında ve ana sayfadaki kürede görünür (bkz. lib/atlas/server.ts → readAtlas).
// Hiçbir şey silinmez: ülkesi değişen ya da kaldırılan fotoğrafın eski bölümdeki onayı kaldırılır,
// başlığı ve konumu o bölümün taslağında kalır.
import catalog from './portfolio.json';
import { Book, Chapter, Frame, Words, emptyChapter, tags } from './model';

const UPLOAD = 'https://res.cloudinary.com/dgiak1uhc/image/upload/';
// Sunucunun kabul ettiği fotoğraf adresi (lib/atlas/validation.ts ile aynı kural).
const ACCEPTED = /^https:\/\/res\.cloudinary\.com\/dgiak1uhc\/image\/upload\/[\w/-]+\.(?:jpg|png|jpeg|webp|avif)$/i;

export type PhotoItem = {
  key: string;
  id: string;
  url: string;
  title: Words;
  tag: string;
  /** Yerel seçki aracının tahmin ettiği ülke (portfolio.json → cc); yalnızca öneri. */
  guess?: string;
  /** Sunucunun kabul ettiği bir Cloudinary adresi mi (değilse bu ekrandan eklenemez). */
  addable: boolean;
};

/** Aynı fotoğrafın farklı adres biçimlerini (dönüşüm, sürüm, uzantı) tek anahtara indirir. */
export function photoKey(url: string) {
  const match = /\/image\/upload\/(.+)$/.exec(url.split(/[?#]/)[0]);
  if (!match) return url;
  const parts = match[1].split('/');
  while (parts.length > 1 && (parts[0].includes(',') || /^[a-z]{1,3}_[^/]*$/.test(parts[0]))) parts.shift();
  if (parts.length > 1 && /^v\d+$/.test(parts[0])) parts.shift();
  return parts.join('/').replace(/\.[a-z0-9]+$/i, '');
}

type GalleryPhoto = { id: string; url: string; title?: string | null };
type CatalogEntry = { id: number; src: string; tr: string; en: string; tag: string; cc?: string };
const entries = catalog as CatalogEntry[];
const byKey = new Map(entries.map((x) => [photoKey(UPLOAD + x.src), x]));

/**
 * Galerideki fotoğrafları ekranda gösterilecek listeye çevirir. Başlık, konu ve ülke önerisi depodaki
 * seçki kataloğundan (portfolio.json) gelir. Galeri okunamazsa katalog tek başına kullanılır.
 */
export function photoItems(photos: GalleryPhoto[]): PhotoItem[] {
  const seen = new Set<string>();
  const list: PhotoItem[] = [];
  const push = (item: PhotoItem) => {
    if (seen.has(item.key)) return;
    seen.add(item.key);
    list.push(item);
  };
  const fromCatalog = (x: CatalogEntry, url = UPLOAD + x.src): PhotoItem => ({
    key: photoKey(url),
    id: 'web-' + x.id,
    url,
    title: { tr: x.tr, en: x.en },
    tag: Object.hasOwn(tags, x.tag) ? x.tag : 'street',
    guess: x.cc,
    addable: ACCEPTED.test(url),
  });
  for (const p of photos) {
    if (!p?.url) continue;
    const key = photoKey(p.url);
    const known = byKey.get(key);
    if (known) push(fromCatalog(known, p.url));
    else {
      const title = (p.title || '').trim().slice(0, 200);
      push({ key, id: 'db-' + p.id, url: p.url, title: { tr: title, en: title }, tag: 'street', addable: ACCEPTED.test(p.url) });
    }
  }
  if (!list.length) entries.forEach((x) => push(fromCatalog(x)));
  return list;
}

const has = (f: Frame, key: string) => photoKey(f.url) === key;

/** Fotoğrafın onaylı olduğu ülkeler (normalde bir tane). */
export function placedIn(book: Book, key: string) {
  return Object.keys(book)
    .filter((cc) => book[cc].frames.some((f) => f.verified && !f.sample && has(f, key)))
    .sort();
}

/**
 * Ülke önerisi: önce fotoğrafın onaysız durduğu bir bölüm (atölyede eklenmiş ama onaylanmamış),
 * sonra seçki aracının tahmini. Yalnızca gidilen ülkeler önerilir.
 */
export function suggestFor(book: Book, item: PhotoItem, visited: Set<string>) {
  const waiting = Object.keys(book)
    .sort()
    .find((cc) => visited.has(cc) && book[cc].frames.some((f) => !f.verified && !f.sample && has(f, item.key)));
  if (waiting) return waiting;
  return item.guess && visited.has(item.guess) ? item.guess : undefined;
}

/**
 * Fotoğrafı `to` ülkesine bağlar ('' = hiçbir ülkeye). Değişen bölümleri döner.
 * Başka ülkelerdeki onayı kaldırılır (kare taslakta kalır); hedef ülkede onaylanır ya da eklenir.
 */
export function assign(book: Book, item: PhotoItem, to: string): Record<string, Chapter> {
  const changed: Record<string, Chapter> = {};
  for (const cc of Object.keys(book)) {
    if (cc === to) continue;
    const ch = book[cc];
    if (!ch.frames.some((f) => f.verified && has(f, item.key))) continue;
    changed[cc] = { ...ch, frames: ch.frames.map((f) => (has(f, item.key) ? { ...f, verified: false } : f)) };
  }
  if (to) {
    const ch = book[to] || emptyChapter();
    const index = ch.frames.findIndex((f) => has(f, item.key));
    let frames: Frame[];
    let id: string;
    if (index >= 0) {
      id = ch.frames[index].id;
      frames = ch.frames.map((f, i) => (i === index ? { ...f, cc: to, verified: true } : f));
    } else {
      id = item.id;
      for (let n = 2; ch.frames.some((f) => f.id === id); n++) id = item.id + '-' + n;
      frames = [...ch.frames, { id, cc: to, url: item.url, tag: item.tag, ...item.title, verified: true }];
    }
    changed[to] = { ...ch, frames, cover: ch.cover || id };
  }
  return changed;
}

/** Bekleyen seçimleri sırayla uygular. Döner: yeni defter ve değişen ülkeler. */
export function applyChoices(book: Book, items: PhotoItem[], choices: Record<string, string>) {
  let next = book;
  const touched = new Set<string>();
  for (const item of items) {
    if (!(item.key in choices)) continue;
    const out = assign(next, item, choices[item.key]);
    Object.keys(out).forEach((cc) => touched.add(cc));
    next = { ...next, ...out };
  }
  return { book: next, touched: Array.from(touched).sort() };
}
