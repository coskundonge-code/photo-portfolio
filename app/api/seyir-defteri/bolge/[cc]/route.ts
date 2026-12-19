import { readFile } from 'fs/promises';
import path from 'path';

// Tek bir ülkenin il / bölge sınırları. Derlemede her ülke için ayrı, küçük bir dosya üretilir;
// böylece "Ülkelerim yakından" kartı 2,3 MB'lık dosyanın tamamını indirmez.
export const dynamic = 'force-static';
export const dynamicParams = false;

let all: Promise<Record<string, unknown>> | undefined;
function regions() {
  return (all ||= readFile(path.join(process.cwd(), 'public/seyir-defteri/data/regions.json'), 'utf8').then(
    (s) => JSON.parse(s) as Record<string, unknown>,
  ));
}

export async function generateStaticParams() {
  return Object.keys(await regions()).map((cc) => ({ cc }));
}

export async function GET(_: Request, { params }: { params: { cc: string } }) {
  const topo = (await regions())[params.cc];
  if (!topo) return new Response('Not found', { status: 404 });
  return Response.json(topo, { headers: { 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' } });
}
