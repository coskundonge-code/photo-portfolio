import {
  combineChunks,
  createChunks,
  DEFAULT_COOKIE_OPTIONS,
  isChunkLike,
  parseCookieHeader,
  serializeCookieHeader,
  stringFromBase64URL,
  stringToBase64URL,
} from '@supabase/ssr';

/**
 * Supabase oturumunu tarayıcıda localStorage yerine çerezde saklar.
 *
 * Neden: /admin sayfalarını sunucu tarafında (middleware.ts) koruyabilmek için
 * sunucunun oturumu görebilmesi gerekir; localStorage'ı yalnızca tarayıcı okur.
 *
 * Çerez biçimi `@supabase/ssr` paketinin `createServerClient` fonksiyonunun
 * okuduğu biçimle aynıdır ("base64-" + base64url, gerekirse .0/.1 parçaları).
 * `createBrowserClient` bilerek kullanılmıyor: o PKCE akışını zorunlu kılar ve
 * e-postadaki doğrulama / şifre sıfırlama bağlantıları başka bir cihazda
 * açıldığında çalışmaz.
 */

const BASE64_PREFIX = 'base64-';
/** Saniye; tarayıcıların izin verdiği üst sınır (400 gün). */
const SESSION_COOKIE_MAX_AGE = DEFAULT_COOKIE_OPTIONS.maxAge ?? 400 * 24 * 60 * 60;

type CookieItem = { name: string; value: string };

const readCookies = (): CookieItem[] =>
  parseCookieHeader(document.cookie).map(({ name, value }) => ({ name, value: value ?? '' }));

const writeCookie = (name: string, value: string, maxAge: number): void => {
  document.cookie = serializeCookieHeader(name, value, {
    ...DEFAULT_COOKIE_OPTIONS,
    secure: window.location.protocol === 'https:',
    maxAge,
  });
};

/** Eski sürümün localStorage'da bıraktığı oturumu okur ve oradan siler. */
const takeLegacyItem = (key: string): string | null => {
  try {
    const value = window.localStorage.getItem(key);
    if (value !== null) window.localStorage.removeItem(key);
    return value;
  } catch {
    return null;
  }
};

const setItem = (key: string, value: string): void => {
  const chunks = createChunks(key, BASE64_PREFIX + stringToBase64URL(value));
  const keep = new Set(chunks.map((chunk) => chunk.name));

  // Önceki (daha uzun) oturumdan kalan parçalar silinir, yoksa bozuk bir değer okunur.
  readCookies()
    .filter((cookie) => isChunkLike(cookie.name, key) && !keep.has(cookie.name))
    .forEach((cookie) => writeCookie(cookie.name, '', 0));

  chunks.forEach((chunk) => writeCookie(chunk.name, chunk.value, SESSION_COOKIE_MAX_AGE));
  takeLegacyItem(key);
};

const removeItem = (key: string): void => {
  readCookies()
    .filter((cookie) => isChunkLike(cookie.name, key))
    .forEach((cookie) => writeCookie(cookie.name, '', 0));
  takeLegacyItem(key);
};

const getItem = async (key: string): Promise<string | null> => {
  const cookies = readCookies();
  const stored = await combineChunks(
    key,
    async (name) => cookies.find((cookie) => cookie.name === name)?.value ?? null
  );

  if (!stored) {
    // Güncellemeden önce giriş yapmış üyelerin oturumu bir kereliğine çereze taşınır.
    const legacy = takeLegacyItem(key);
    if (legacy) setItem(key, legacy);
    return legacy;
  }

  if (!stored.startsWith(BASE64_PREFIX)) return stored;

  try {
    return stringFromBase64URL(stored.substring(BASE64_PREFIX.length));
  } catch {
    // Bozuk çerez: oturum yok sayılır ve temizlenir, kullanıcı yeniden giriş yapar.
    removeItem(key);
    return null;
  }
};

/** Yalnızca tarayıcıda kullanılır (document.cookie gerekir). */
export const cookieSessionStorage = { getItem, setItem, removeItem };
