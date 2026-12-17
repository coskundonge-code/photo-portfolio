import { Suspense } from 'react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import HomeGallery from '@/components/HomeGallery';
import { getSettings, getProjects, getPhotos } from '@/lib/supabase';
import { selectHomePhotos } from '@/lib/gallery';

export const revalidate = 60;

export default async function HomePage() {
  const [settings, projects, allPhotos] = await Promise.all([
    getSettings(),
    getProjects(),
    getPhotos(),
  ]);

  // Yönetim → "Ana Sayfa & Work"te seçilen fotoğraflar, oradaki sırayla
  const photos = selectHomePhotos(allPhotos);

  return (
    <main className="min-h-screen bg-white">
      <Navigation projects={projects} settings={settings} />

      <section className="pt-20 lg:pt-24">
        <Suspense fallback={<div className="min-h-screen" />}>
          <HomeGallery photos={photos} projects={projects} />
        </Suspense>
      </section>

      <Footer settings={settings} />
    </main>
  );
}
