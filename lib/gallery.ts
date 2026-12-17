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
 */

/** Uzun kenarı bu değerin altında olan görseller baskı kalitesinde değildir; küçük resim kabul edilir. */
export const MIN_GALLERY_LONG_EDGE = 600;

export const isThumbnailSized = (photo: Pick<Photo, 'width' | 'height'>): boolean =>
  !!photo.width && !!photo.height && Math.max(photo.width, photo.height) < MIN_GALLERY_LONG_EDGE;

const duplicateKey = (photo: Pick<Photo, 'title' | 'width' | 'height'>): string | null => {
  const title = photo.title?.trim().toLowerCase();
  if (!title || !photo.width || !photo.height) return null;
  return `${title}|${photo.width}x${photo.height}`;
};

export function filterGalleryPhotos<T extends Photo>(photos: T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const photo of photos) {
    if (isThumbnailSized(photo)) continue;
    const key = duplicateKey(photo);
    if (key) {
      if (seen.has(key)) continue;
      seen.add(key);
    }
    result.push(photo);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Ana sayfa ve Work düzeni (yönetim → "Ana Sayfa & Work")
// ---------------------------------------------------------------------------
//
// Girdi listesi Work sırasıyla (order_index) gelir; getPhotos böyle sıralar.

type DisplayFields = Pick<Photo, 'is_featured' | 'home_order' | 'show_on_work'>;

/** Sütun veritabanında yoksa (undefined) fotoğraf Work'te gösterilir. */
export const isShownOnWork = (photo: Pick<Photo, 'show_on_work'>): boolean => photo.show_on_work !== false;

/**
 * Ana sayfa fotoğraflarını ana sayfa sırasına dizer. home_order'ı olmayanlar
 * (ör. düzenleme penceresinden yeni eklenenler) sona, kendi Work sıralarıyla gelir.
 */
export function sortByHomeOrder<T extends DisplayFields>(photos: T[]): T[] {
  return photos
    .map((photo, index) => ({ photo, index }))
    .sort((a, b) => {
      const ah = a.photo.home_order ?? Number.POSITIVE_INFINITY;
      const bh = b.photo.home_order ?? Number.POSITIVE_INFINITY;
      return ah === bh ? a.index - b.index : ah - bh;
    })
    .map(({ photo }) => photo);
}

/** Work sayfasında görünecek fotoğraflar, Work sırasıyla. */
export function selectWorkPhotos<T extends Photo>(photos: T[]): T[] {
  return filterGalleryPhotos(photos.filter(isShownOnWork));
}

/**
 * Ana sayfada görünecek fotoğraflar, ana sayfa sırasıyla.
 * Ana sayfa için hiç fotoğraf seçilmemişse sayfa boş kalmasın diye Work'teki fotoğraflar gösterilir.
 */
export function selectHomePhotos<T extends Photo>(photos: T[]): T[] {
  const featured = photos.filter((photo) => photo.is_featured);
  if (featured.length === 0) return selectWorkPhotos(photos);
  return filterGalleryPhotos(sortByHomeOrder(featured));
}

/**
 * Tüm listenin içindeki bir alt kümeyi (ör. tek bir projenin fotoğrafları) yeni sırasına
 * dizer; alt kümede olmayanlar yerinden oynamaz, alt küme yalnızca kendi yerlerini paylaşır.
 */
export function reorderSubset(allIds: string[], subsetInNewOrder: string[]): string[] {
  const subset = new Set(subsetInNewOrder);
  let next = 0;
  return allIds.map((id) => (subset.has(id) ? subsetInNewOrder[next++] : id));
}
