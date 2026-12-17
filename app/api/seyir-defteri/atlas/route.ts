import { NextResponse } from 'next/server';
import { sessionClient, sameOrigin, MAX_BODY } from '@/lib/travelLog';
import { ATLAS_ENABLED } from '@/lib/features';
import { change, publicChapter } from '@/lib/atlas/validation';
import { initial, Log, stops } from '@/lib/atlas/model';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
const send = (data: object, status = 200) =>
  NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function GET(req: Request) {
  if (!ATLAS_ENABLED) return send({ error: 'kapali' }, 404);
  const s = await sessionClient(req);
  if (s?.role !== 'admin') return send({ error: 'yetki' }, 403);
  const { data, error } = await s.supabase.from('atlas_chapters').select('cc,content,rev').eq('state', 'draft');
  if (error) return send({ error: 'kurulum' }, 503);
  return send({ rows: data });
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
