import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import Navigation from '@/components/Navigation';
import Atlas from '@/components/atlas/Atlas';
import { getProjects, getSettings } from '@/lib/supabase';
import { ATLAS_ENABLED, TRAVEL_LOG_ENABLED } from '@/lib/features';
import { byCode, cover, href, atlas, picture, slug, ccList } from '@/lib/atlas/model';
import { readAtlas, localPreview } from '@/lib/atlas/server';
import { stockFor } from '@/lib/atlas/stock';
import { SHARE_IMAGES } from '@/lib/seo';

export const dynamic = 'force-dynamic';
type Props = { params: { slug: string } };
async function resolvePage(id: string) {
  if (!TRAVEL_LOG_ENABLED || !ATLAS_ENABLED) notFound();
  const { book, log, local, plans, marks, covers } = await readAtlas();
  // The local studio keeps new visits in the browser. Public routes still require a saved visit.
  const cc = (local ? Object.keys(byCode) : ccList(log)).find((c) => slug(c) === id);
  if (!cc && id !== 'atlas') notFound();
  return { book, log, local, cc, plans, marks, covers };
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { cc, book, covers } = await resolvePage(params.slug);
  const chapter = book[cc || 'KH'];
  const title = cc ? byCode[cc].tr + ' · Seyir Defteri' : 'Seyir Defteri · Fotoğraf Atlası';
  const description =
    (cc && chapter?.caption.tr) ||
    'Coşkun Dönge’nin seyahatlerinden seçtiği fotoğraflar, şehirler ve gezi rotaları.';
  const canonical = cc ? href(cc) : atlas;
  const pick = cc ? covers.countries[cc] : undefined;
  const ph = cover(chapter);
  // Kendi fotoğrafı olmayan ülke de paylaşılınca boş görünmesin: sitenin paylaşım görseli kullanılır.
  const images =
    pick && 'url' in pick
      ? [picture(pick.url, 1200)]
      : ph && !ph.sample && !(pick && 'hide' in pick)
        ? [picture(ph.url, 1200)]
        : SHARE_IMAGES;
  return {
    title,
    description,
    alternates: { canonical },
    robots: localPreview ? { index: false, follow: false } : undefined,
    openGraph: {
      title,
      description,
      url: canonical,
      type: 'article',
      images,
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images,
    },
  };
}
export default async function Page({ params }: Props) {
  const data = await resolvePage(params.slug);
  const [settings, projects, stock] = await Promise.all([
    localPreview ? null : getSettings(),
    localPreview ? [] : getProjects(),
    data.cc ? stockFor(data.log, data.cc) : undefined,
  ]);
  return (
    <>
      <Suspense fallback={null}>
        <Navigation settings={settings} projects={projects} />
      </Suspense>
      <Atlas key={params.slug} {...data} stock={stock} />
    </>
  );
}
