import { NextResponse } from 'next/server';
import { anonClient, isMissingTable } from '@/lib/travelLog';

// Seyir Defteri'nin ziyaretçilere açık, güncel kopyası. Uygulama (public/seyir-defteri/app.html)
// açılışta buradan okur; sayfaya gömülü veriden yeniyse onu gösterir. Planlar bu kopyada yoktur.
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store'; // Supabase yanıtları Next'in veri önbelleğine girmez (lib/travelLog.ts → noStore)

const NO_STORE = { 'Cache-Control': 'no-store' };
// Canlı kayıt henüz kurulmadı (Supabase ayarı ya da şemanın 16. bölümü yok): uygulama sayfaya gömülü veriyle sürer.
// Hata kodu yerine 200 döner; yoksa her ziyaretçinin tarayıcı konsoluna boşuna hata düşerdi.
const OFF = { rev: 0, data: null, off: true };

export async function GET() {
  const supabase = anonClient();
  if (!supabase) return NextResponse.json(OFF, { headers: NO_STORE });

  const { data, error } = await supabase.from('travel_log').select('data, rev').eq('id', 'public').maybeSingle();
  if (error) {
    if (isMissingTable(error.code)) return NextResponse.json(OFF, { headers: NO_STORE });
    return NextResponse.json({ error: 'okunamadi' }, { status: 502, headers: NO_STORE });
  }

  // Sahibinin kaydı en geç ~10 sn içinde herkese ulaşır; arada Vercel'in önbelleği durur, veritabanı her ziyaretçide yorulmaz.
  return NextResponse.json(
    { rev: data ? data.rev : 0, data: data ? data.data : null },
    {
      headers: {
        // Tarayıcı her açılışta yeniden sorar (eski kopyayı göstermez); yalnızca Vercel'in önbelleği
        // yanıtı en çok 10 sn saklar.
        'Cache-Control': 'public, max-age=0, must-revalidate',
        'Vercel-CDN-Cache-Control': 'max-age=10',
      },
    }
  );
}
