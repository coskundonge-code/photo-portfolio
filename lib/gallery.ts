import { Photo } from './types';

/**
 * Herkese açık galerilerde (ana sayfa, /gallery, /work) gösterilecek fotoğrafları seçer.
 *
 * Nisan 2026 geri yüklemesinde veritabanına yanlışlıkla
 *   • küçük resim boyutunda (200×133 px) bir kayıt ve
 *   • aynı karenin ikinci bir yüklemesi (aynı dosya adı, aynı boyutlar)
 * girdi. Bunlar galeride bozuk ve mükerrer kareler olarak görünüyor. Kayıtlar
 * veritabanından silinene kadar bu filtre onları yalnızca görünümden çıkarır;
 * yönetim paneli tüm kayıtları görmeye devam eder.
 *
 * Kasım 2026 denetiminde ayrıca şunlar bulundu:
 *   • Cloudinary'deki dosyası bozuk 7 kayıt (3 tamamen siyah, 4 yarım yüklenmiş) ve
 *   • aynı dosyanın sıra önekli / öneksiz başlıkla ("013_DSC_0354" ve "DSC_0354")
 *     ikinci kez yüklendiği 14 kayıt.
 */

/**
 * Cloudinary'deki dosyası bozuk olan kayıtlar (dosya adına göre). Orijinali yeniden
 * yüklenen bir fotoğraf yeni bir dosya adı alır ve kendiliğinden görünür olur.
 */
const BROKEN_FILES = new Set([
  'u5iuwqwyv8crii1kyibk', // 015_DSC_0541 — siyah kare
  'xveiyipmzquaawlx3jg0', // 061_DSC_0259 — siyah kare
  'vpvi5umnykwjhhoix7yi', // 081_DSC_1451 — siyah kare
  'cdxbfnvwz0abcaeqrttw', // 036_DSC_0247 — yarım yüklenmiş
  'hayrdpqxnn1gcvqjwoiu', // 053_DSC_9453 — yarım yüklenmiş
  'cir56afms39cy9vvppon', // 073_DSC_0809 — yarım yüklenmiş
  'vq0b86qudprkx7bfdorh', // 097_IMG_0980 — yarım yüklenmiş
]);

export const isBrokenFile = (photo: Pick<Photo, 'url'>): boolean => {
  const file = photo.url?.split('/').pop()?.split('?')[0].replace(/\.[a-z0-9]+$/i, '');
  return !!file && BROKEN_FILES.has(file);
};

/** Uzun kenarı bu değerin altında olan görseller baskı kalitesinde değildir; küçük resim kabul edilir. */
export const MIN_GALLERY_LONG_EDGE = 600;

export const isThumbnailSized = (photo: Pick<Photo, 'width' | 'height'>): boolean =>
  !!photo.width && !!photo.height && Math.max(photo.width, photo.height) < MIN_GALLERY_LONG_EDGE;

const duplicateKey = (photo: Pick<Photo, 'title' | 'width' | 'height'>): string | null => {
  // Baştaki sıra öneki ("013_") aynı karenin iki yüklemesini ayırmasın.
  const title = photo.title?.trim().toLowerCase().replace(/^\d{1,4}_/, '');
  if (!title || !photo.width || !photo.height) return null;
  return `${title}|${photo.width}x${photo.height}`;
};

export function filterGalleryPhotos<T extends Photo>(photos: T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const photo of photos) {
    if (isThumbnailSized(photo) || isBrokenFile(photo)) continue;
    const key = duplicateKey(photo);
    if (key) {
      if (seen.has(key)) continue;
      seen.add(key);
    }
    result.push(photo);
  }
  return result;
}
