import type { Log } from './model';
import { stockSet, type Credit, type StockEntry, type StockSet } from './covers';

// Temsilî fotoğraflar (Wikimedia Commons): ülkeler public/earth/countries, şehir ve yerler public/earth/places.json.
// Yalnız sunucuda okunur; sayfaya sadece o ülkenin durakları gider.
export async function stockFor(log: Log, cc: string): Promise<StockSet> {
  const [{ default: places }, { default: credits }] = await Promise.all([
    import('@/public/earth/places.json') as Promise<{ default: Record<string, StockEntry> }>,
    import('@/public/earth/countries/credits.json') as Promise<{ default: Record<string, Credit> }>,
  ]);
  return stockSet(log, cc, places, credits);
}
