import { notFound } from 'next/navigation';
import { localPreview } from '@/lib/atlas/server';
import { ATLAS_ENABLED } from '@/lib/features';
import HeritageEditor from '@/components/atlas/HeritageEditor';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Dünya Mirasları · Yerel atölye', robots: { index: false, follow: false } };
export default function Page() {
  if (!ATLAS_ENABLED || !localPreview) notFound();
  return <HeritageEditor local />;
}
