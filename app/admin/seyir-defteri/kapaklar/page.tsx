import { ATLAS_ENABLED } from '@/lib/features';
import { notFound } from 'next/navigation';
import CoverEditor from '@/components/atlas/CoverEditor';

export default function Page() {
  if (!ATLAS_ENABLED) notFound();
  return <CoverEditor />;
}
