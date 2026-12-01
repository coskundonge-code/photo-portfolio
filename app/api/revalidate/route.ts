import { revalidatePath } from 'next/cache';
import { NextResponse } from 'next/server';

// Herkese açık galeriler 60 sn'lik ISR önbelleğiyle sunulur. Yönetim panelinde bir
// fotoğraf silinince/eklenince önbellek burada hemen boşaltılır; yoksa ziyaretçi
// (ve site sahibi) bir süre eski listeyi görmeye devam eder.
export async function POST() {
  revalidatePath('/');
  revalidatePath('/work');
  revalidatePath('/gallery');
  return NextResponse.json({ revalidated: true });
}
