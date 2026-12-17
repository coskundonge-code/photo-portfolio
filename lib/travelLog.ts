import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import countryList from '@/seyir-defteri/data/countries.json';
import SDmodule from '@/seyir-defteri/src/shared.js';

/**
 * Seyir Defteri'nin canlı verisi (sunucu tarafı). Tablo ve kurallar: supabase-schema.sql → bölüm 16.
 *
 * Veri iki kopya hâlinde durur: 'private' (sahibinin tam defteri, planlar dahil; yalnızca yönetici
 * okur) ve 'public' (ziyaretçilerin gördüğü, planlar çıkarılmış kopya). İkisini yalnızca
 * public.travel_log_save() birlikte yazar.
 */

type State = Record<string, unknown> & { v: 1; plans?: unknown[] };
type Shared = { cleanState: (raw: unknown, hasCountry: (cc: string) => boolean) => State | null };

// Uygulamanın tarayıcıda kullandığı denetimin aynısı (seyir-defteri/src/shared.js).
const SD = SDmodule as unknown as Shared;
const CODES = new Set((countryList as { c: string }[]).map((m) => m.c));
const hasCountry = (cc: string) => CODES.has(cc);

/** Gönderilen defterin üst sınırı (bayt). Bugünkü defter ~15 KB; bu sınır yüzlerce katı. */
export const MAX_BODY = 1_500_000;

/** Dışarıdan gelen defteri alan alan doğrular; geçersizse null. */
export function cleanState(raw: unknown): State | null {
  const s = SD.cleanState(raw, hasCountry);
  if (!s) return null;
  delete s.rev; // sürümü veritabanı verir
  delete s.t;
  return s;
}

/** Ziyaretçilere gidecek kopya: planlar özeldir, çıkarılır. */
export function publicCopy(s: State): State {
  return { ...s, plans: [] };
}

function env() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && anonKey ? { url, anonKey } : null;
}

/**
 * Supabase'e giden her istek önbelleksiz. Next.js sunucudaki fetch yanıtlarını kendi veri önbelleğinde
 * saklayabilir (çerezsiz istekler özellikle); o zaman ziyaretçiler ilk okunan hâli görmeye devam ederdi.
 */
const noStore: typeof fetch = (input, init) => fetch(input, { ...init, cache: 'no-store' });

/** Oturumsuz (ziyaretçi) istemci. Supabase ayarlı değilse null. */
export function anonClient(): SupabaseClient | null {
  const e = env();
  if (!e) return null;
  return createClient(e.url, e.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: noStore },
  });
}

/**
 * İstekle gelen oturum çereziyle çalışan istemci ve oturumun durumu.
 * 'none': oturum yok ya da geçersiz · 'member': oturum var, yönetici değil · 'admin'.
 * Yönetici denetimi ayrıca veritabanında da yapılır (RLS ve travel_log_save); buradaki
 * sonuç yalnızca anlaşılır bir hata kodu vermek içindir.
 */
export async function sessionClient(
  request: Request
): Promise<{ supabase: SupabaseClient; role: 'none' | 'member' | 'admin' } | null> {
  const e = env();
  if (!e) return null;
  const cookieStore = cookies();
  const secure =
    new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
  const supabase = createServerClient(e.url, e.anonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
      },
    },
    cookieOptions: { secure },
    global: { fetch: noStore },
  }) as unknown as SupabaseClient;

  try {
    // getUser() çerezdeki bilgiye güvenmez; oturumu Supabase Auth'a doğrulatır (gerekirse yeniler).
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return { supabase, role: 'none' };
    const { data: isAdmin, error: adminError } = await supabase.rpc('is_admin');
    return { supabase, role: !adminError && isAdmin === true ? 'admin' : 'member' };
  } catch {
    return { supabase, role: 'none' };
  }
}

/** Başka bir siteden gelen yazma isteklerini reddet (çerezler zaten SameSite=Lax; bu ikinci kilit). */
export function sameOrigin(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin') return false;
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
    return !!host && new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Tablo henüz kurulmamışsa (şema çalıştırılmadı) Supabase/PostgREST'in verdiği hata kodları. */
export const isMissingTable = (code: string | undefined) =>
  code === '42P01' || code === 'PGRST205' || code === 'PGRST202' || code === '42883';
