import { ATLAS_ENABLED } from '@/lib/features';
import { notFound } from 'next/navigation';
import HeritageEditor from '@/components/atlas/HeritageEditor';

export default function Page() {
  if (!ATLAS_ENABLED) notFound();
  return <HeritageEditor />;
}
