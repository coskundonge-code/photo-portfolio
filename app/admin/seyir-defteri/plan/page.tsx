import { ATLAS_ENABLED } from '@/lib/features';
import { notFound } from 'next/navigation';
import PlanEditor from '@/components/atlas/PlanEditor';

export default function Page() {
  if (!ATLAS_ENABLED) notFound();
  return <PlanEditor />;
}
