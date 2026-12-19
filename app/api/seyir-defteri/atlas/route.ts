import { NextResponse } from 'next/server';
import { sessionClient, sameOrigin, MAX_BODY } from '@/lib/travelLog';
import { ATLAS_ENABLED } from '@/lib/features';
import { change, publicChapter } from '@/lib/atlas/validation';
import { PLAN_KEY, planChange, sharedPlans } from '@/lib/atlas/plans';
import { initial, Log, stops } from '@/lib/atlas/model';
import { chapterPoints } from '@/lib/atlas/checklist';
import { HERITAGE_KEY, heritageChange } from '@/lib/atlas/heritage';
import { COVER_KEY, coverChange } from '@/lib/atlas/covers';

// Ülke olmayan ayrılmış kayıtlar: seyahat planı, miras düzeltmeleri ve ülke/şehir fotoğrafı seçimleri.
const reserved = new Set([PLAN_KEY, HERITAGE_KEY, COVER_KEY]);

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
const send = (data: object, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function GET(req: Request) {
  if (!ATLAS_ENABLED) return send({ error: 'kapali' }, 404);
  const s = await sessionClient(req);
  if (s?.role !== 'admin') return send({ error: 'yetki' }, 403);
  const query = s.supabase.from('atlas_chapters').select('cc,content,rev,state');
  const params = new URL(req.url).searchParams;
  const { data, error } = await (params.has('plans')
    ? query.eq('state', 'draft').eq('cc', PLAN_KEY)
    : params.has('miras')
      ? query.eq('state', 'draft').eq('cc', HERITAGE_KEY)
      : params.has('kapak')
        ? query.eq('state', 'draft').eq('cc', COVER_KEY)
        : query.in('state', ['draft', 'public']));
  if (error) return send({ error: 'kurulum' }, 503);
  const drafts = data.filter((row) => row.state === 'draft');
  const planner = drafts.find((row) => row.cc === PLAN_KEY);
  const heritage = drafts.find((row) => row.cc === HERITAGE_KEY);
  const covers = drafts.find((row) => row.cc === COVER_KEY);
  // The published story may reference photos or trip stops already removed from its draft.
  const publishedPoints = Object.fromEntries(
    data
      .filter((row) => row.state === 'public' && !reserved.has(row.cc))
      .map((row) => [row.cc, chapterPoints(row.content)]),
  );
  return send({
    rows: drafts.filter((row) => !reserved.has(row.cc)),
    publishedPoints,
    planner: { entries: planner?.content?.entries ?? [], rev: planner?.rev ?? 0 },
    heritage: {
      seen: heritage?.content?.seen ?? [],
      unseen: heritage?.content?.unseen ?? [],
      rev: heritage?.rev ?? 0,
    },
    covers: {
      countries: covers?.content?.countries ?? {},
      places: covers?.content?.places ?? {},
      rev: covers?.rev ?? 0,
    },
  });
}

export async function PUT(req: Request) {
  if (!sameOrigin(req)) return send({ error: 'kaynak' }, 403);
  if (!req.headers.get('content-type')?.startsWith('application/json')) return send({ error: 'format' }, 415);
  if (Number(req.headers.get('content-length')) > MAX_BODY) return send({ error: 'boyut' }, 413);
  if (!ATLAS_ENABLED) return send({ error: 'kapali' }, 404);
  const s = await sessionClient(req);
  if (s?.role !== 'admin') return send({ error: 'yetki' }, 403);
  const text = await req.text();
  if (Buffer.byteLength(text) > MAX_BODY) return send({ error: 'boyut' }, 413);
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return send({ error: 'json' }, 400);
  }
  if (body && typeof body === 'object' && 'kind' in body && body.kind === 'plans') {
    const parsed = planChange.safeParse(body);
    if (!parsed.success) return send({ error: 'bicim' }, 400);
    const { rev, entries } = parsed.data;
    const { data, error } = await s.supabase.rpc('save_atlas_chapter', {
      country_code: PLAN_KEY,
      base_revision: rev,
      working: { entries },
      released: { entries: sharedPlans(entries) },
    });
    if (error) return send({ error: 'kayit' }, 503);
    return data === -1 ? send({ error: 'cakisma' }, 409) : send({ rev: data });
  }
  if (body && typeof body === 'object' && 'kind' in body && body.kind === 'heritage') {
    const parsed = heritageChange.safeParse(body);
    if (!parsed.success) return send({ error: 'bicim' }, 400);
    const { default: sites } = await import('@/lib/atlas/heritage-sites.json');
    const known = new Set((sites.sites as [number][]).map(([id]) => id));
    const clean = (ids: number[]) => Array.from(new Set(ids)).sort((a, b) => a - b);
    const seen = clean(parsed.data.seen),
      unseen = clean(parsed.data.unseen);
    if ([...seen, ...unseen].some((id) => !known.has(id)) || seen.some((id) => unseen.includes(id)))
      return send({ error: 'alan' }, 400);
    const marks = { seen, unseen };
    const { data, error } = await s.supabase.rpc('save_atlas_chapter', {
      country_code: HERITAGE_KEY,
      base_revision: parsed.data.rev,
      working: marks,
      released: marks,
    });
    if (error) return send({ error: 'kayit' }, 503);
    return data === -1 ? send({ error: 'cakisma' }, 409) : send({ rev: data });
  }
  if (body && typeof body === 'object' && 'kind' in body && body.kind === 'covers') {
    const parsed = coverChange.safeParse(body);
    if (!parsed.success) return send({ error: 'bicim' }, 400);
    const { rev, countries, places } = parsed.data;
    const choices = { countries, places };
    const { data, error } = await s.supabase.rpc('save_atlas_chapter', {
      country_code: COVER_KEY,
      base_revision: rev,
      working: choices,
      released: choices,
    });
    if (error) return send({ error: 'kayit' }, 503);
    return data === -1 ? send({ error: 'cakisma' }, 409) : send({ rev: data });
  }
  const parsed = change.safeParse(body);
  if (!parsed.success) return send({ error: 'bicim' }, 400);
  const { cc, chapter, rev, publish } = parsed.data;
  const { data: live, error: failed } = await s.supabase
    .from('travel_log')
    .select('data,rev')
    .eq('id', 'public')
    .maybeSingle();
  if (failed) return send({ error: 'okuma' }, 503);
  const log: Log = live?.data && live.rev > (initial as Log & { rev: number }).rev ? live.data : initial;
  const allowed = new Set(stops(log, cc).map((p) => p.id));
  if (
    log.countries[cc]?.s !== 'v' ||
    chapter.frames.some((f) => f.point && !allowed.has(f.point)) ||
    chapter.trips.some((t) => t.stops.some((p) => !allowed.has(p)))
  )
    return send({ error: 'durak' }, 400);
  const { data, error } = await s.supabase.rpc('save_atlas_chapter', {
    country_code: cc,
    base_revision: rev,
    working: chapter,
    released: publish ? publicChapter(chapter) : null,
  });
  if (error) return send({ error: 'kayit' }, 503);
  return data === -1 ? send({ error: 'cakisma' }, 409) : send({ rev: data });
}
