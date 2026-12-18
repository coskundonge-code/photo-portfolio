import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Navigation from '@/components/Navigation';
import { getSettings, getProjects } from '@/lib/supabase';
import Entry from './Entry';
import { localPreview } from '@/lib/atlas/server';
import { ATLAS_ENABLED, TRAVEL_LOG_ENABLED } from '@/lib/features';
import TravelLogFrame from './TravelLogFrame';
import { SHARE_IMAGES } from '@/lib/seo';

export const revalidate = 60;

const DESCRIPTION =
  'Coşkun Dönge’nin seyir defteri: gittiği ülkeler, şehirler ve yerler tek bir haritada.';

export const metadata: Metadata = {
  title: 'Seyir Defteri',
  description: DESCRIPTION,
  openGraph: {
    title: 'Seyir Defteri | Coşkun Dönge Photography',
    description: DESCRIPTION,
    url: 'https://www.coskundonge.com/seyir-defteri',
    images: SHARE_IMAGES,
  },
  alternates: {
    canonical: 'https://www.coskundonge.com/seyir-defteri',
  },
};

// Seyir Defteri kendi başına çalışan bir uygulamadır (kaynağı: /seyir-defteri klasörü).
// Bu sayfa yalnızca sitenin menüsünü çizer ve uygulamayı menünün altındaki alana yerleştirir.
export default async function TravelLogPage() {
  if (!TRAVEL_LOG_ENABLED) notFound();

  const [settings, projects] = localPreview ? [null, []] : await Promise.all([getSettings(), getProjects()]);

  return (
    // Menü ve uygulama alanı sabit (fixed) durur; sayfanın kendisi kaydırılacak bir şey taşımaz. Yükseklik verilmez:
    // telefonda 100vh görünen alandan uzundur, sayfa araç çubuğu kadar kayar ve uygulamanın alt şeridi oynardı.
    <main className="bg-white">
      {/* Menü kendi Suspense sınırında: dili Türkçe kayıtlı ziyaretçide menünün ilk çizimi sunucudakinden
          farklı olur; React bu farkı yalnızca bu sınırın içinde yeniden çizer. Sınır olmasa bütün sayfa
          baştan kurulur ve uygulama çerçevesi ikinci kez yüklenir. */}
      <Suspense fallback={null}>
        <Navigation projects={projects} settings={settings} />
      </Suspense>
      <h1 className="sr-only" lang="tr">Seyir Defteri</h1>
      {ATLAS_ENABLED ? <Entry local={localPreview} /> : <TravelLogFrame />}
    </main>
  );
}
