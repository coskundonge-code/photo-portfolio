import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { hasAdminSession } from '@/lib/adminSession';

// Herkese açık galeriler 60 sn'lik ISR önbelleğiyle sunulur. Yönetim panelinde bir
// fotoğraf silinince/eklenince önbellek burada hemen boşaltılır; yoksa ziyaretçi
// (ve site sahibi) bir süre eski listeyi görmeye devam eder.
//
// Yalnızca yönetici oturumuyla çağrılabilir; aksi halde herkes önbelleği sürekli
// boşaltarak siteyi yavaşlatabilirdi.
export async function POST(request: Request) {
  const cookieStore = cookies();
  const secure =
    new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';

  const isAdmin = await hasAdminSession(
    {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
      },
    },
    { secure }
  );

  if (!isAdmin) {
    return NextResponse.json({ revalidated: false, error: 'unauthorized' }, { status: 401 });
  }

  revalidatePath('/');
  revalidatePath('/work');
  revalidatePath('/gallery');
  return NextResponse.json({ revalidated: true });
}
