import Navigation from '@/components/Navigation';
import EarthHome from '@/components/earth/EarthHome';
import { getSettings } from '@/lib/supabase';
import { ATLAS_ENABLED, TRAVEL_LOG_ENABLED } from '@/lib/features';
import { readAtlas } from '@/lib/atlas/server';
import { ccList, cover } from '@/lib/atlas/model';
import { redirect } from 'next/navigation';

export const metadata = {
  title: 'Seyir Defteri · Fotoğraf Atlası',
  description: 'Coşkun Dönge’nin dünya haritasından yolculuklara, şehirlere ve fotoğraf hikâyelerine ulaşın.',
  alternates: { canonical: '/' },
};
export const revalidate = 60;
export default async function HomePage() {
  if (!TRAVEL_LOG_ENABLED) redirect('/gallery');
  const [settings, { book, log, local }] = await Promise.all([getSettings(), readAtlas()]);
  const covers = Object.fromEntries(
    ccList(log).map((cc) => {
      const photo = ATLAS_ENABLED ? cover(book[cc]) : undefined;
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
