import { createServerClient, type CookieMethodsServer } from '@supabase/ssr';

/**
 * Sunucu tarafı yönetici kontrolü (middleware.ts ve API route'ları kullanır).
 *
 * İstekle gelen oturum çerezini Supabase'e doğrulatır, sonra veritabanındaki
 * `public.is_admin()` fonksiyonuna sorar. Emin olunamayan her durumda (oturum yok,
 * süresi dolmuş, Supabase'e ulaşılamadı, kurulum eksik) cevap `false` olur.
 */
export async function hasAdminSession(
  cookies: CookieMethodsServer,
  options: { secure: boolean }
): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return false;

  try {
    const supabase = createServerClient(url, anonKey, {
      cookies,
      cookieOptions: { secure: options.secure },
    });

    // getUser() çerezdeki bilgiye güvenmez; oturumu her seferinde Supabase Auth'a doğrulatır.
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) return false;

    const { data: isAdmin, error } = await supabase.rpc('is_admin');
    return !error && isAdmin === true;
  } catch {
    return false;
  }
}
