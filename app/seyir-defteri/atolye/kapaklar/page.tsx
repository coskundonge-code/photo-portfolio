import { notFound } from 'next/navigation';
import { localPreview } from '@/lib/atlas/server';
import { ATLAS_ENABLED } from '@/lib/features';
import CoverEditor from '@/components/atlas/CoverEditor';

export const dynamic = 'force-dynamic';
export const metadata = {
  title: 'Ülke ve şehir fotoğrafları · Yerel atölye',
  robots: { index: false, follow: false },
};
export default function Page() {
  if (!ATLAS_ENABLED || !localPreview) notFound();
  return <CoverEditor local />;
}
