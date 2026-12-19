import type { Metadata } from 'next';
import Navigation from '@/components/Navigation';
import EarthHome from '@/components/earth/EarthHome';
import { getSettings } from '@/lib/supabase';
import { ATLAS_ENABLED, TRAVEL_LOG_ENABLED } from '@/lib/features';
import { readAtlas } from '@/lib/atlas/server';
import { ccList, cover } from '@/lib/atlas/model';
import { redirect } from 'next/navigation';
import { SHARE_IMAGES, SITE_NAME, SITE_URL } from '@/lib/seo';

// Ana sayfa kök şablonun dışında kalır (aynı bölüm), bu yüzden başlık burada tam yazılır: adı Google'da öne çıksın.
const homeTitle = 'Coşkun Dönge · Photographic Atlas and Travel Log';
const homeDescription =
  'Explore Coşkun Dönge’s journeys, cities and photo stories on an interactive world map.';
export const metadata: Metadata = {
  title: { absolute: homeTitle },
  description: homeDescription,
  alternates: { canonical: '/' },
  openGraph: { type: 'website', url: SITE_URL, siteName: SITE_NAME, title: homeTitle, description: homeDescription, images: SHARE_IMAGES },
  twitter: { card: 'summary_large_image', title: homeTitle, description: homeDescription, images: SHARE_IMAGES },
};
export const revalidate = 60;
export default async function HomePage() {
  if (!TRAVEL_LOG_ENABLED) redirect('/gallery');
  const [settings, { book, log, local, covers: chosen }] = await Promise.all([getSettings(), readAtlas()]);
  // Sahibinin ülke için seçtiği fotoğraf önce gelir; yoksa ülke seçkisinin kapağı, o da yoksa temsilî fotoğraf.
  const covers = Object.fromEntries(
    ccList(log).map((cc) => {
      const pick = chosen.countries[cc];
      const photo = !ATLAS_ENABLED
        ? undefined
        : pick && 'url' in pick
          ? { url: pick.url, sample: false, verified: true }
          : cover(book[cc]);
      return [cc, photo && { url: photo.url, sample: photo.sample, verified: photo.verified }];
    }),
  );
  return (
    <>
      <Navigation settings={settings} />
      <EarthHome log={log} covers={covers} local={local} />
    </>
  );
}
