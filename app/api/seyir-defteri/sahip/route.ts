import { NextResponse } from 'next/server';
import { MAX_BODY, cleanState, isMissingTable, publicCopy, sameOrigin, sessionClient } from '@/lib/travelLog';

// Seyir Defteri'nin sahibine ait tam kopyası (planlar dahil).
//   GET: yönetici oturumuyla okunur (oturum yoksa ya da yönetici değilse veri yerine { auth: 'oturum' | 'yetki' }).
//   PUT { base, state }: kaydeder. base, sahibinin en son gördüğü sürümdür; arada başka bir cihaz
//        kaydetmişse hiçbir şey yazılmaz ve 409 ile güncel sürüm döner (uygulama sahibine sorar).
// Yetki veritabanında da denetlenir (supabase-schema.sql → bölüm 16).
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store'; // Supabase yanıtları Next'in veri önbelleğine girmez (lib/travelLog.ts → noStore)

const NO_STORE = { 'Cache-Control': 'no-store' };
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });
// Canlı kayıt kurulmadı: uygulama eski yoldan (yedekle yayın) sürer.
const OFF = { rev: 0, data: null, off: true };

async function owner(request: Request) {
  const s = await sessionClient(request);
  if (!s) return { error: request.method === 'GET' ? reply(OFF) : reply({ error: 'kurulmadi' }, 503) };
  if (s.role !== 'admin') {
    const why = s.role === 'none' ? 'oturum' : 'yetki';
    // Okumada hata kodu yerine 200 + auth: yönetici bayrağı kalmış ama oturumu bitmiş bir tarayıcı her açılışta
    // konsola hata düşürmesin. Veri verilmez; uygulama giriş önerir. Yazma 401/403 ile reddedilir.
    if (request.method === 'GET') return { error: reply({ rev: 0, data: null, auth: why }) };
    return { error: reply({ error: why }, why === 'oturum' ? 401 : 403) };
  }
  return { supabase: s.supabase };
}

export async function GET(request: Request) {
  const o = await owner(request);
  if (!o.supabase) return o.error;

  const { data, error } = await o.supabase.from('travel_log').select('data, rev').eq('id', 'private').maybeSingle();
  if (error) return isMissingTable(error.code) ? reply(OFF) : reply({ error: 'okunamadi' }, 502);
  return reply({ rev: data ? data.rev : 0, data: data ? data.data : null });
}

export async function PUT(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'kaynak' }, 403);
  if (!(request.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) {
    return reply({ error: 'bicim' }, 415);
  }
  if (Number(request.headers.get('content-length') || 0) > MAX_BODY) return reply({ error: 'buyuk' }, 413);

  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY) return reply({ error: 'buyuk' }, 413);
  let body: { base?: unknown; state?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return reply({ error: 'bicim' }, 400);
  }
  const base = body && body.base;
  const state = body && typeof body === 'object' ? cleanState(body.state) : null;
  if (typeof base !== 'number' || !Number.isSafeInteger(base) || base < 0 || !state) return reply({ error: 'bicim' }, 400);

  const o = await owner(request);
  if (!o.supabase) return o.error;

  const { data, error } = await o.supabase.rpc('travel_log_save', {
    base_rev: base,
    private_data: state,
    public_data: publicCopy(state),
  });
  if (error) {
    if (error.code === '42501') return reply({ error: 'yetki' }, 403);
    const missing = isMissingTable(error.code);
    return reply({ error: missing ? 'kurulmadi' : 'kaydedilemedi' }, missing ? 503 : 502);
  }
  const r = data as { ok?: boolean; rev?: number } | null;
  if (!r || typeof r.rev !== 'number') return reply({ error: 'kaydedilemedi' }, 502);
  return r.ok ? reply({ rev: r.rev }) : reply({ error: 'cakisma', rev: r.rev }, 409);
}
