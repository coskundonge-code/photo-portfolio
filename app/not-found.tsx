import { Suspense } from 'react';
import Navigation from '@/components/Navigation';
import NotFoundBody from '@/components/NotFoundBody';
import { getSettings } from '@/lib/supabase';

// Sitede olmayan bir adres açılınca gösterilir: sitenin menüsüyle, Türkçe/İngilizce,
// haritaya ve galeriye dönüş bağlantılarıyla. (Next bu sayfayı kendiliğinden "noindex" ile sunar.)
export default async function NotFound() {
  const settings = await getSettings().catch(() => null);
  return (
    <main className="min-h-screen bg-white flex flex-col">
      <Suspense fallback={null}>
        <Navigation settings={settings} />
      </Suspense>
      <NotFoundBody />
    </main>
  );
}
