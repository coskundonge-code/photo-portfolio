import { z } from 'zod';
import { byCode, tags, Chapter } from './model';

const code = z
  .string()
  .regex(/^[A-Z]{2}$/)
  .refine((s) => !!byCode[s]);
const string = z.string().trim().max(2000);
const words = z.object({ tr: string, en: string });
const date = z
  .string()
  .regex(/^\d{4}-\d\d-\d\d$/)
  .refine((s) => Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s);
const id = z.string().min(1).max(96);
const frame = z.object({
  id,
  tr: string,
  en: string,
  cc: code,
  verified: z.boolean().default(false),
  point: id.optional(),
  url: z
    .string()
    .max(900)
    .regex(/^https:\/\/res\.cloudinary\.com\/dgiak1uhc\/image\/upload\/[\w/-]+\.(?:jpg|png|jpeg|webp|avif)$/i),
  tag: z.string().refine((t) => Object.hasOwn(tags, t)),
  date: date.optional(),
  camera: string.optional(),
  lens: string.optional(),
  settings: string.optional(),
});
const trip = z
  .object({
    id,
    cc: code,
    stops: z.array(id).min(1).max(500),
    start: date,
    end: date,
    km: z.number().positive().max(2000000).optional(),
    title: string.min(1),
    mode: z.enum(['road', 'air', 'sea', 'walk', 'mixed']),
  })
  .refine((t) => t.start <= t.end && t.end <= new Date().toISOString().slice(0, 10));
export const change = z
  .object({
    cc: code,
    rev: z.number().int().nonnegative(),
    publish: z.boolean(),
    chapter: z.object({
      caption: words,
      favorite: words,
      returnTo: words,
      cover: z.string().max(96),
      frames: z.array(frame).max(600),
      trips: z.array(trip).max(250),
    }),
  })
  .refine(
    ({ cc, chapter: ch }) =>
      ch.frames.every((f) => f.cc === cc) &&
      ch.trips.every((t) => t.cc === cc) &&
      new Set(ch.trips.map((t) => t.id)).size === ch.trips.length &&
      new Set(ch.frames.map((f) => f.id)).size === ch.frames.length &&
      new Set(ch.frames.map((f) => f.url)).size === ch.frames.length &&
      (!ch.cover || ch.frames.some((f) => f.id === ch.cover)),
  );
export function publicChapter(ch: Chapter) {
  const frames = ch.frames.filter((f) => f.verified && !f.sample);
  return { ...ch, frames, cover: frames.some((f) => f.id === ch.cover) ? ch.cover : frames[0]?.id || '' };
}
