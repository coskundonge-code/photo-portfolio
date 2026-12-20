import { cache } from 'react';
import { anonClient } from '@/lib/travelLog';
import { PLAN_KEY, publishedPlans, type PublicPlan } from './plans';
import { HERITAGE_KEY, heritageMarks, noMarks, type Marks } from './heritage';
import { COVER_KEY, coverSet, noCovers, type Covers } from './covers';
import { initial, defaults, Book, Log } from './model';
export const localPreview =
  process.env.ATLAS_LOCAL_PREVIEW === '1' &&
  /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(process.env.NEXT_PUBLIC_SUPABASE_URL || '');
export const readAtlas = cache(async () => {
  let log: Log = initial;
  const book: Book = defaults(localPreview);
  const released = new Set<string>();
  let plans: PublicPlan[] = [];
  let marks: Marks = noMarks;
  let covers: Covers = noCovers;
  const db = localPreview ? null : anonClient();
  if (db) {
    const [main, chapters] = await Promise.all([
      db.from('travel_log').select('data,rev').eq('id', 'public').maybeSingle(),
      db.from('atlas_chapters').select('cc,content').eq('state', 'public'),
    ]);
    if (main.data?.data?.places && main.data.rev > Number((initial as Log & { rev: number }).rev))
      log = main.data.data;
    for (const row of chapters.data || [])
      if (row.cc === PLAN_KEY) {
        const items = publishedPlans.safeParse(row.content?.entries);
        if (items.success) plans = items.data;
      } else if (row.cc === HERITAGE_KEY) {
        const read = heritageMarks.safeParse(row.content);
        if (read.success) marks = read.data;
      } else if (row.cc === COVER_KEY) {
        const read = coverSet.safeParse(row.content);
        if (read.success) covers = read.data;
      } else if (log.countries[row.cc]?.s === 'v') {
        book[row.cc] = row.content;
        released.add(row.cc);
      }
  }
  // Unconfirmed selections are for local review only. Never expose a working draft to a guest.
  if (!localPreview)
    for (const key of Object.keys(book)) {
      const ch = book[key];
      ch.frames = ch.frames.filter((f) => f.verified && !f.sample);
      if (!released.has(key) && !ch.frames.length && key === 'TR')
        ch.caption = {
          tr: 'İstanbul’dan Ege kıyılarına, Kapadokya’dan Şanlıurfa’ya uzanan on yedi durak.',
          en: 'Seventeen stops from Istanbul to the Aegean coast, Cappadocia and Şanlıurfa.',
        };
    }
  return { book, log, plans, marks, covers, local: localPreview, published: Array.from(released) };
});
