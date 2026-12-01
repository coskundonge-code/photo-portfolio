import type { ImageLoaderProps } from 'next/image';

/**
 * next/image yükleyicisi: Cloudinary görsellerini Cloudinary'nin kendi CDN'inde
 * istenen genişliğe indirir (f_auto → WebP/AVIF, c_limit → asla büyütme).
 *
 * Fotoğraflar tam çözünürlükte yüklendiği için (7360×4912 px, ~10 MB) orijinali
 * Vercel'in /_next/image sunucusundan geçirmek her yeni boyutta yavaştı. Bu
 * yükleyiciyle tarayıcı doğrudan Cloudinary'den ~350 KB'lık hazır bir sürüm alır.
 * Cloudinary dışındaki adresler olduğu gibi bırakılır.
 */
const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;

export default function cloudinaryLoader({ src, width, quality }: ImageLoaderProps): string {
  const match = CLOUDINARY_UPLOAD.exec(src);
  if (!match) return src;

  const [, base, rest] = match;
  return `${base}f_auto,q_${quality ?? 'auto'},w_${width},c_limit/${rest}`;
}
