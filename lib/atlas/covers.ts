import { z } from 'zod';
import { byCode, cover, picture, stops, type Chapter, type Frame, type Log, type Place } from './model';

// Sahibinin ülke ve şehir fotoğrafı seçimleri. Planlar ve miras düzeltmeleri gibi atlas_chapters tablosunda, ülke
// olmayan ayrılmış bir kodla durur. Seçim yoksa önce kendi fotoğrafı, o da yoksa temsilî bir Wikimedia Commons
// fotoğrafı görünür; sahibi istediği yeri fotoğrafsız da bırakabilir.
export const COVER_KEY = 'ZF';
export const localCoverKey = 'atlas-local-covers-v1';

export const cloud =
  /^https:\/\/res\.cloudinary\.com\/dgiak1uhc\/image\/upload\/[\w/-]+\.(?:jpg|png|jpeg|webp|avif)$/i;
// Yerel önizlemede yüklenen fotoğraf buluta gitmez, bu tarayıcıda küçültülmüş bir kopya olarak durur.
const preview = /^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/=]+$/i;
const choice = (local: boolean) =>
  z.union([
    z
      .object({
        url: z
          .string()
          .max(local ? 600_000 : 900)
          .refine((u) => cloud.test(u) || (local && preview.test(u))),
      })
      .strict(),
    z.object({ hide: z.literal(true) }).strict(),
  ]);
const country = z
  .string()
  .regex(/^[A-Z]{2}$/)
  .refine((cc) => !!byCode[cc]);
const place = z.string().min(1).max(96);
const set = (local: boolean) =>
  z.object({
    countries: z.record(country, choice(local)).default({}),
    places: z.record(place, choice(local)).default({}),
  });
export const coverSet = set(false);
export const localCoverSet = set(true);
export const coverChange = coverSet.extend({
  kind: z.literal('covers'),
  rev: z.number().int().nonnegative().safe(),
});
export type Choice = z.infer<typeof coverSet>['countries'][string];
export type Covers = z.infer<typeof coverSet>;
export const noCovers: Covers = { countries: {}, places: {} };

/** Temsilî fotoğrafın künyesi (Wikimedia Commons). `file` sayfa adıdır, bağlantıda olduğu gibi kullanılır. */
export type Credit = { author: string; file: string; license: string; terms: string };
export type Stock = Credit & { src: string; thumb?: string };
export type StockSet = { country?: Stock; places: Record<string, Stock> };
export const commons = (file: string) => 'https://commons.wikimedia.org/wiki/File:' + file;
export const countryStock = (cc: string) => '/earth/countries/' + cc + '.webp';
/** public/earth/places.json satırı: "ÜLKE|yer adı" → görsel. `dir` "places" ya da "stops/img" olur. */
export type StockEntry = Credit & { id: string; dir: string };
export function stockSet(
  log: Log,
  cc: string,
  places: Record<string, StockEntry>,
  credits: Record<string, Credit>,
): StockSet {
  const own = credits[cc];
  const set: StockSet = { country: own && { ...own, src: countryStock(cc) }, places: {} };
  for (const p of stops(log, cc)) {
    const e = places[p.cc + '|' + p.n];
    if (e)
      set.places[p.id] = {
        src: '/earth/' + e.dir + '/' + e.id + '.webp',
        thumb: '/earth/places/t/' + e.id + '.webp',
        author: e.author,
        file: e.file,
        license: e.license,
        terms: e.terms,
      };
  }
  return set;
}

/** Gösterilecek fotoğraf: sahibinin seçtiği, kendi seçkisinden ya da temsilî. */
export type Shown = { src: string; thumb: string; own: boolean; frame?: Frame; credit?: Credit };
const mine = (url: string, w: number, frame?: Frame): Shown => ({
  src: picture(url, w),
  thumb: picture(url, 160),
  own: true,
  frame,
});
const stocked = (s: Stock): Shown => ({ src: s.src, thumb: s.thumb || s.src, own: false, credit: s });

export function countryPhoto(
  cc: string,
  ch: Chapter | undefined,
  covers: Covers = noCovers,
  stock?: Stock,
  w = 1900,
): Shown | undefined {
  const c = covers.countries[cc];
  if (c && 'hide' in c) return undefined;
  if (c) return mine(c.url, w);
  const ph = ch && cover(ch);
  if (ph && !ph.sample) return mine(ph.url, w, ph);
  return stocked(stock || { src: countryStock(cc), author: '', file: '', license: '', terms: '' });
}

export function stopPhoto(
  p: Place,
  ch: Chapter | undefined,
  covers: Covers = noCovers,
  stock?: StockSet,
  w = 900,
): Shown | undefined {
  const c = covers.places[p.id];
  if (c && 'hide' in c) return undefined;
  if (c) return mine(c.url, w);
  const f = ch?.frames.find((x) => x.verified && !x.sample && x.point === p.id);
  if (f) return mine(f.url, w, f);
  const s = stock?.places[p.id];
  return s && stocked(s);
}
