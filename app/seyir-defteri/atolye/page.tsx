import { notFound } from 'next/navigation';
import { localPreview } from '@/lib/atlas/server';
import { ATLAS_ENABLED } from '@/lib/features';
import Studio from '@/components/atlas/Studio';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Yerel atölye', robots: { index: false, follow: false } };
export default function Page() {
  if (!ATLAS_ENABLED || !localPreview) notFound();
  return <Studio local />;
}
