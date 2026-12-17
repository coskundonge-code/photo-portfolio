import { create } from 'zustand';
import { clearLocalSession, supabase } from './supabase';

/**
 * Yönetici girişi.
 *
 * Kimlik doğrulama Supabase Auth ile yapılır (e-posta + şifre). Kimin yönetici
 * olduğuna veritabanı karar verir (`public.is_admin()`); bu dosyada ya da sitenin
 * başka bir yerinde şifre bulunmaz.
 *
 * `localStorage.adminAuth` yalnızca bir GÖRÜNÜM bayrağıdır (ör. Seyir Defteri'nde
 * düzenleme düğmelerini göstermek için okunur). Hiçbir yetki vermez: /admin
 * sayfalarını middleware.ts, verileri de Supabase RLS politikaları korur.
 */

const ADMIN_FLAG_KEY = 'adminAuth';
/** Eski sürümün (zustand persist) bıraktığı kayıt; artık kullanılmıyor. */
const LEGACY_STORE_KEY = 'admin-auth';

/** 'error': Supabase'e ulaşılamadı, durum bilinmiyor. */
export type AdminStatus = 'admin' | 'none' | 'error';

export type AdminLoginError =
  | 'invalid' // e-posta veya şifre yanlış
  | 'unconfirmed' // e-posta adresi doğrulanmamış
  | 'not-admin' // giriş doğru ama hesap yönetici değil
  | 'setup' // veritabanında yönetici kurulumu (supabase-schema.sql) yapılmamış
  | 'storage' // oturum bu tarayıcıda saklanamadı (çerezler engelli)
  | 'network'
  | 'unknown';

export type AdminLoginResult = { ok: true } | { ok: false; error: AdminLoginError };

interface AdminState {
  isAuthenticated: boolean;
  /** Çıkışı bu sekme başlattı; yönlendirmeyi logout()'u çağıran yapar. */
  loggingOut: boolean;
  login: (email: string, password: string) => Promise<AdminLoginResult>;
  logout: () => Promise<void>;
  checkAuth: () => Promise<AdminStatus>;
}

const setAdminFlag = (isAdmin: boolean): void => {
  if (typeof window === 'undefined') return;
  try {
    if (isAdmin) localStorage.setItem(ADMIN_FLAG_KEY, 'true');
    else localStorage.removeItem(ADMIN_FLAG_KEY);
    localStorage.removeItem(LEGACY_STORE_KEY);
  } catch {
    // localStorage kapalıysa (gizli mod vb.) bayrak yazılamaz; giriş yine çalışır.
  }
};

/** Oturum kapandığında görünüm bayrağını da kaldırır (lib/auth.tsx kullanır). */
export const clearAdminFlag = (): void => setAdminFlag(false);

type AdminCheck = 'admin' | 'not-admin' | 'setup' | 'network';

/** Mevcut oturumun yönetici olup olmadığını veritabanına sorar. */
const askDatabase = async (): Promise<AdminCheck> => {
  const { data, error, status } = await supabase.rpc('is_admin');
  if (!error) return data === true ? 'admin' : 'not-admin';
  if (status === 0) return 'network';
  // PGRST202: fonksiyon yok → supabase-schema.sql henüz çalıştırılmamış.
  if (error.code === 'PGRST202' || status === 404) return 'setup';
  return 'not-admin';
};

const signOutHere = async (): Promise<void> => {
  try {
    // scope 'local': yalnızca bu tarayıcıdaki oturum kapanır.
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) clearLocalSession();
  } catch {
    clearLocalSession();
  }
};

export const useAdminStore = create<AdminState>()((set) => ({
  isAuthenticated: false,
  loggingOut: false,

  login: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      // Başarısız denemede mevcut oturum (varsa) değişmez; bayrağa da dokunulmaz.
      if (error.code === 'invalid_credentials') return { ok: false, error: 'invalid' };
      if (error.code === 'email_not_confirmed') return { ok: false, error: 'unconfirmed' };
      if (error.name === 'AuthRetryableFetchError' || !error.status) return { ok: false, error: 'network' };
      return { ok: false, error: error.status === 400 ? 'invalid' : 'unknown' };
    }

    // Oturum çerezde saklanır; çerezler engelliyse sunucu oturumu göremez.
    const { data: stored } = await supabase.auth.getSession();
    if (!stored.session) return { ok: false, error: 'storage' };

    const check = await askDatabase();
    if (check !== 'admin') {
      // Yönetici olmayan bir hesapla açılan oturum burada bırakılmaz.
      await signOutHere();
      setAdminFlag(false);
      set({ isAuthenticated: false });
      return { ok: false, error: check };
    }

    setAdminFlag(true);
    set({ isAuthenticated: true });
    return { ok: true };
  },

  logout: async () => {
    set({ loggingOut: true });
    await signOutHere();
    setAdminFlag(false);
    set({ isAuthenticated: false });
  },

  checkAuth: async () => {
    let status: AdminStatus;
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        status = error.name === 'AuthRetryableFetchError' ? 'error' : 'none';
      } else if (!data.session) {
        status = 'none';
      } else {
        const check = await askDatabase();
        status = check === 'admin' ? 'admin' : check === 'network' ? 'error' : 'none';
      }
    } catch {
      status = 'error';
    }

    // Bağlantı hatasında bayrağa dokunulmaz; durum netleşince gerçek oturumu izler.
    if (status !== 'error') {
      setAdminFlag(status === 'admin');
      set({ isAuthenticated: status === 'admin' });
    }
    return status;
  },
}));
