import { ATLAS_ENABLED } from '@/lib/features';
import { notFound } from 'next/navigation';
import PhotoCountries from '@/components/atlas/PhotoCountries';
export default function Page() {
  if (!ATLAS_ENABLED) notFound();
  return <PhotoCountries />;
}
