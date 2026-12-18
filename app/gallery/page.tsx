import { getSettings, getProjects, supabase } from '@/lib/supabase';
import { filterGalleryPhotos } from '@/lib/gallery';
import { readAtlas } from '@/lib/atlas/server';
import { ATLAS_ENABLED, TRAVEL_LOG_ENABLED } from '@/lib/features';
import type { Photo } from '@/lib/types';
import GalleryClient from './GalleryClient';

export const revalidate = 60;

// Range requests keep the public archive complete beyond PostgREST's row cap.
// Stable ordering avoids skipped rows when several photographs share a position.
async function publicPhotos() {
  const photos: Photo[] = [];
  const batch = 500;
  for (;;) {
    const { data, error, count } = await supabase
      .from('photos')
      .select('id,title,url,project_id,order_index,is_featured,width,height,orientation', { count: 'exact' })
      .order('order_index')
      .order('id')
      .range(photos.length, photos.length + batch - 1);
    if (error) throw new Error('Fotoğraf arşivi okunamadı: ' + error.message);
    photos.push(...data);
    if (!data.length || (count === null ? data.length < batch : photos.length >= count)) break;
  }
  return filterGalleryPhotos(photos);
}

export default async function GalleryPage() {
  const [settings, projects, photos, atlas] = await Promise.all([
    getSettings(),
    getProjects(),
    publicPhotos(),
    ATLAS_ENABLED && TRAVEL_LOG_ENABLED ? readAtlas() : null,
  ]);
  if (atlas) {
    const seen = new Set(photos.map((p) => p.url));
    for (const cc of atlas.published) {
      for (const frame of atlas.book[cc].frames) {
        if (!frame.verified || frame.sample || seen.has(frame.url)) continue;
        seen.add(frame.url);
        photos.push({
          id: 'atlas-' + cc + '-' + frame.id,
          title: frame.tr,
          url: frame.url,
          order_index: photos.length,
          is_featured: false,
        });
      }
    }
  }
  return <GalleryClient settings={settings} projects={projects} photos={photos} />;
}
