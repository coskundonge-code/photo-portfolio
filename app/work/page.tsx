import { getSettings, getProjects, getPhotos } from '@/lib/supabase';
import { filterGalleryPhotos } from '@/lib/gallery';
import WorkClient from './WorkClient';

// Ana sayfa ile aynı: veri sunucuda çekilir ve 60 sn önbelleklenir. Eskiden bu sayfa
// tarayıcıda 3 ayrı Supabase isteği bekleyip dönen bir simge gösteriyordu.
export const revalidate = 60;

export default async function WorkPage() {
  const [settings, projects, photos] = await Promise.all([
    getSettings(),
    getProjects(),
    getPhotos(),
  ]);

  return (
    <WorkClient
      settings={settings}
      projects={projects}
      photos={filterGalleryPhotos(photos)}
    />
  );
}
