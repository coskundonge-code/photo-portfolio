import { notFound } from 'next/navigation';
import { localPreview } from '@/lib/atlas/server';
import { ATLAS_ENABLED } from '@/lib/features';
import PhotoCountries from '@/components/atlas/PhotoCountries';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Fotoğrafların ülkeleri · Yerel atölye', robots: { index: false, follow: false } };
export default function Page() {
  if (!ATLAS_ENABLED || !localPreview) notFound();
  return <PhotoCountries local />;
}
