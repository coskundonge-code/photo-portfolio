import { z } from 'zod';
import { heritageID, names, norm, type Log, type Place } from './model';

// UNESCO Dünya Mirası Listesi (data.unesco.org, whc001, CC BY-SA 4.0). Liste yalnız Dünya Mirasları sekmesinde,
// ayrı bir parça olarak yüklenir; tools/atlas-heritage.mjs ile yenilenir.
export type Kind = 'C' | 'N' | 'M';
export type Site = {
  id: number;
  name: string;
  cc: string[];
  lat: number;
  lng: number;
  kind: Kind;
  danger: boolean;
};
export type Sites = { year: number; source: string; license: string; list: Site[] };

let cache: Promise<Sites> | undefined;
export function loadSites() {
  return (cache ||= import('./heritage-sites.json')
    .then(({ default: d }) => ({
      year: d.year,
      source: d.source,
      license: d.license,
      list: (d.sites as [number, string, string[], number, number, Kind, number][]).map(
        ([id, name, cc, lat, lng, kind, danger]) => ({ id, name, cc, lat, lng, kind, danger: danger === 1 }),
      ),
    }))
    .catch((e) => {
      cache = undefined;
      throw e;
    }));
}

export const siteLink = (id: number) => 'https://whc.unesco.org/en/list/' + id + '/';

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180,
    h =
      Math.sin(((a.lat - b.lat) * r) / 2) ** 2 +
      Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((a.lng - b.lng) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

// Alanın adı şehrin adını taşıyorsa ("Rio de Janeiro: Carioca Landscapes…", "Historic Centre of Naples") UNESCO
// noktası şehir merkezinden birkaç kilometre uzakta olsa da o şehri gezen alanı görmüştür.
const NAMED_KM = 30;
function namedAfter(site: Site, p: Place) {
  const title = ' ' + norm(site.name).replace(/[^a-z0-9]+/g, ' ') + ' ';
  return [p.n, names[p.n]]
    .filter((n): n is string => !!n)
    .map((n) =>
      norm(n)
        .replace(/[^a-z0-9]+/g, ' ')
        .trim(),
    )
    .some((n) => n.length >= 4 && title.includes(' ' + n + ' '));
}

/**
 * Gördüğüm miras alanları: bir durağın adı alanla eşleşiyorsa (heritageID), aynı ülkedeki bir durak alanın
 * noktasına yakınsa (şehirde 4 km, diğer yerlerde 12 km) ya da alan o durağın adını taşıyor ve 30 km içindeyse.
 * Her alan için en yakın durak döner.
 */
export function seenSites(log: Log, list: Site[]) {
  const seen = new Map<number, Place>();
  for (const p of log.places) {
    const id = heritageID[p.n];
    if (id && !seen.has(id)) seen.set(id, p);
  }
  for (const s of list) {
    if (seen.has(s.id)) continue;
    let best: Place | undefined,
      near = Infinity;
    for (const p of log.places) {
      if (!s.cc.includes(p.cc) && !p.also?.some((c) => s.cc.includes(c))) continue;
      const d = km(p, s);
      if ((d <= (p.k === 'c' ? 4 : 12) || (d <= NAMED_KM && namedAfter(s, p))) && d < near) {
        best = p;
        near = d;
      }
    }
    if (best) seen.set(s.id, best);
  }
  return seen;
}

// Sahibinin elle düzeltmeleri. Planlar gibi atlas_chapters tablosunda, ülke olmayan ayrılmış bir kodla durur:
// "seen" duraklara uzak olsa da gördüklerim, "unseen" yakın bir durak yüzünden yanlışlıkla sayılanlar.
export const HERITAGE_KEY = 'ZH';
export const localHeritageKey = 'atlas-local-heritage-v1';
const siteIds = z.array(z.number().int().positive().max(99999)).max(1500);
export const heritageMarks = z.object({ seen: siteIds, unseen: siteIds });
export const heritageChange = heritageMarks.extend({
  kind: z.literal('heritage'),
  rev: z.number().int().nonnegative().safe(),
});
export type Marks = z.infer<typeof heritageMarks>;
export const noMarks: Marks = { seen: [], unseen: [] };

/** Otomatik eşleşmeye sahibinin düzeltmeleri uygulanır. Elle eklenen alanın durağı yoktur. */
export function markedSites(log: Log, list: Site[], marks: Marks = noMarks) {
  const seen: Map<number, Place | undefined> = seenSites(log, list);
  for (const id of marks.unseen) seen.delete(id);
  for (const id of marks.seen) if (!seen.has(id)) seen.set(id, undefined);
  return seen;
}

/** Kıta kıta "mutlaka görülmeli" seçkisi: dünyanın en çok bilinen miras alanları (UNESCO numaraları). */
export const picks: Record<string, [number, string, string][]> = {
  EU: [
    [404, 'Akropolis, Atina', 'Acropolis, Athens'],
    [91, 'Roma Tarihî Merkezi', 'Historic Centre of Rome'],
    [394, 'Venedik ve Lagünü', 'Venice and its Lagoon'],
    [600, 'Paris, Seine Kıyıları', 'Paris, Banks of the Seine'],
    [314, 'Elhamra, Granada', 'Alhambra, Granada'],
    [356, 'İstanbul Tarihî Alanları', 'Historic Areas of Istanbul'],
    [357, 'Göreme ve Kapadokya', 'Göreme and Cappadocia'],
    [320, 'Gaudí’nin Eserleri', 'Works of Antoni Gaudí'],
    [80, 'Mont-Saint-Michel', 'Mont-Saint-Michel'],
    [373, 'Stonehenge', 'Stonehenge'],
    [616, 'Prag Tarihî Merkezi', 'Historic Centre of Prague'],
    [95, 'Dubrovnik Eski Şehir', 'Old City of Dubrovnik'],
    [455, 'Meteora', 'Meteora'],
  ],
  AS: [
    [252, 'Tac Mahal', 'Taj Mahal'],
    [438, 'Çin Seddi', 'The Great Wall'],
    [668, 'Angkor', 'Angkor'],
    [326, 'Petra', 'Petra'],
    [688, 'Eski Kyoto', 'Ancient Kyoto'],
    [1418, 'Fuji Dağı', 'Mount Fuji'],
    [672, 'Ha Long Körfezi', 'Ha Long Bay'],
    [1588, 'Bagan', 'Bagan'],
    [592, 'Borobudur', 'Borobudur'],
    [441, 'Terrakota Ordusu', 'Terracotta Army'],
    [603, 'Semerkant', 'Samarkand'],
    [114, 'Persepolis', 'Persepolis'],
  ],
  AF: [
    [86, 'Giza Piramitleri', 'Pyramids of Giza'],
    [87, 'Antik Teb, Luksor', 'Ancient Thebes, Luxor'],
    [509, 'Victoria Şelalesi', 'Victoria Falls'],
    [156, 'Serengeti', 'Serengeti'],
    [403, 'Kilimanjaro', 'Kilimanjaro'],
    [170, 'Fes Medinası', 'Medina of Fez'],
    [18, 'Lalibela Kaya Kiliseleri', 'Rock-Hewn Churches, Lalibela'],
    [1432, 'Okavango Deltası', 'Okavango Delta'],
    [916, 'Robben Adası', 'Robben Island'],
  ],
  NA: [
    [75, 'Büyük Kanyon', 'Grand Canyon'],
    [28, 'Yellowstone', 'Yellowstone'],
    [307, 'Özgürlük Heykeli', 'Statue of Liberty'],
    [483, 'Chichén Itzá', 'Chichen Itza'],
    [414, 'Teotihuacan', 'Teotihuacan'],
    [204, 'Eski Havana', 'Old Havana'],
    [64, 'Tikal', 'Tikal'],
    [304, 'Kanada Rocky Dağları', 'Canadian Rockies'],
    [308, 'Yosemite', 'Yosemite'],
    [300, 'Eski Québec', 'Old Québec'],
  ],
  SA: [
    [274, 'Machu Picchu', 'Machu Picchu'],
    [303, 'İguazu Şelaleleri', 'Iguazu Falls'],
    [1, 'Galápagos Adaları', 'Galápagos Islands'],
    [715, 'Paskalya Adası', 'Easter Island'],
    [1100, 'Rio de Janeiro', 'Rio de Janeiro'],
    [145, 'Los Glaciares', 'Los Glaciares'],
    [700, 'Nazca Çizgileri', 'Nazca Lines'],
    [285, 'Cartagena', 'Cartagena'],
    [701, 'Canaima', 'Canaima'],
  ],
  OC: [
    [154, 'Büyük Set Resifi', 'Great Barrier Reef'],
    [166, 'Sidney Opera Binası', 'Sydney Opera House'],
    [447, 'Uluru', 'Uluru'],
    [551, 'Güneybatı Yeni Zelanda', 'South West New Zealand'],
    [421, 'Tongariro', 'Tongariro'],
    [147, 'Kakadu', 'Kakadu'],
    [1115, 'Yeni Kaledonya Lagünleri', 'Lagoons of New Caledonia'],
  ],
};
