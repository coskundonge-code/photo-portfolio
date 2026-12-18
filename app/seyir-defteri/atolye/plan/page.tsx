import { notFound } from 'next/navigation';
import { localPreview } from '@/lib/atlas/server';
import { ATLAS_ENABLED } from '@/lib/features';
import PlanEditor from '@/components/atlas/PlanEditor';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Seyahat Planım · Yerel atölye', robots: { index: false, follow: false } };
export default function Page() {
  if (!ATLAS_ENABLED || !localPreview) notFound();
  return <PlanEditor local />;
}
