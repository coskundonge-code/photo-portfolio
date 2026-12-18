import { ATLAS_ENABLED } from '@/lib/features';
import { notFound } from 'next/navigation';
import Studio from '@/components/atlas/Studio';
export default function Page() {
  if (!ATLAS_ENABLED) notFound();
  return <Studio />;
}
