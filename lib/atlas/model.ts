import seed from '@/seyir-defteri/data/seed.json';
import countries from '@/seyir-defteri/data/countries.json';
import archive from './portfolio.json';

export type Lang = 'tr' | 'en';
export type Words = Record<Lang, string>;
export const word = (tr: string, en: string): Words => ({ tr, en });
export interface Place {
  id: string;
  cc: string;
  n: string;
  lat: number;
  lng: number;
  k: string;
  also?: string[];
}
export interface Log {
  countries: Record<string, { s: string; note?: string; lv?: number }>;
  cache: Record<string, number[]>;
  places: Place[];
  owner: { home: { n: string; cc: string; lat: number; lng: number } };
}
export const initial: Log = seed;
export const world = countries;
export const byCode = Object.fromEntries(world.map((c) => [c.c, c]));
export const names: Record<string, string> = {
  İstanbul: 'Istanbul',
  İzmir: 'Izmir',
  Şanlıurfa: 'Sanliurfa',
  Kapadokya: 'Cappadocia',
  'Gelibolu Yarımadası': 'Gallipoli Peninsula',
  Efes: 'Ephesus',
  'Fuji Dağı': 'Mount Fuji',
  Sidney: 'Sydney',
  'Büyük Set Resifi': 'Great Barrier Reef',
  'Ha Long Körfezi': 'Ha Long Bay',
  'Mekong Deltası': 'Mekong Delta',
  'İguazu Şelaleleri': 'Iguazu Falls',
  'İnle Gölü': 'Inle Lake',
  Tokyo: 'Tokyo',
  Londra: 'London',
  Lizbon: 'Lisbon',
  Viyana: 'Vienna',
  Roma: 'Rome',
  Şafşavan: 'Chefchaouen',
  Marakeş: 'Marrakech',
  Kahire: 'Cairo',
  Atina: 'Athens',
  Barselona: 'Barcelona',
  Prag: 'Prague',
  Venedik: 'Venice',
  Floransa: 'Florence',
  Napoli: 'Naples',
  Singapur: 'Singapore',
  Münih: 'Munich',
  Köln: 'Cologne',
  Kopenhag: 'Copenhagen',
  Brüksel: 'Brussels',
  Cenevre: 'Geneva',
  Bükreş: 'Bucharest',
  Zürih: 'Zurich',
  Sofya: 'Sofia',
  Beyrut: 'Beirut',
  Nürnberg: 'Nuremberg',
  Cenova: 'Genoa',
  Milano: 'Milan',
  Marsilya: 'Marseille',
  Luzern: 'Lucerne',
  'Phi Phi Adaları': 'Phi Phi Islands',
  Lahey: 'The Hague',
  İbiza: 'Ibiza',
  Korfu: 'Corfu',
  Rodos: 'Rhodes',
  Gazimağusa: 'Famagusta',
  Lefkoşa: 'Nicosia',
  'Lefkoşa (Güney)': 'Nicosia (South)',
  Budapeşte: 'Budapest',
  Makao: 'Macao',
  Vatikan: 'Vatican City',
  Kazablanka: 'Casablanca',
};
export function placeName(p: Place, l: Lang) {
  return l === 'en' ? names[p.n] || p.n : p.n;
}
export const continent: Record<string, Words> = {
  EU: word('Avrupa', 'Europe'),
  AS: word('Asya', 'Asia'),
  AF: word('Afrika', 'Africa'),
  NA: word('Kuzey Amerika', 'North America'),
  SA: word('Güney Amerika', 'South America'),
  OC: word('Okyanusya', 'Oceania'),
  AN: word('Antarktika', 'Antarctica'),
};
export const tags: Record<string, Words> = {
  architecture: word('Mimari', 'Architecture'),
  craft: word('Zanaat', 'Craft'),
  water: word('Suda yaşam', 'Life on water'),
  nature: word('Doğa', 'Nature'),
  portrait: word('Portre', 'Portrait'),
  street: word('Gündelik hayat', 'Everyday life'),
};
export function norm(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');
}
export const root = '/seyir-defteri';
export const atlas = root + '/atlas';
export function slug(cc: string) {
  return norm(byCode[cc].tr)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-$/, '');
}
export function href(cc: string) {
  return root + '/' + slug(cc);
}
export type Frame = Words & {
  id: string;
  url: string;
  tag: string;
  cc?: string;
  point?: string;
  camera?: string;
  date?: string;
  lens?: string;
  settings?: string;
  sample?: boolean;
  verified?: boolean;
};
export type Trip = {
  id: string;
  cc: string;
  start: string;
  end: string;
  stops: string[];
  mode: 'air' | 'road' | 'sea' | 'walk' | 'mixed';
  km?: number;
  title: string;
};
export type Chapter = {
  caption: Words;
  favorite: Words;
  returnTo: Words;
  cover: string;
  frames: Frame[];
  trips: Trip[];
};
export type Book = Record<string, Chapter>;
export const emptyChapter = (): Chapter => ({
  caption: word('', ''),
  favorite: word('', ''),
  returnTo: word('', ''),
  cover: '',
  frames: [],
  trips: [],
});
export const portfolio: Frame[] = archive
  .filter((x) => x.pick)
  .map((x) => ({
    id: 'web-' + x.id,
    tr: x.tr,
    en: x.en,
    cc: x.cc,
    tag: x.tag,
    point: x.point,
    date: x.date,
    camera: x.camera,
    settings: x.settings,
    url: 'https://res.cloudinary.com/dgiak1uhc/image/upload/' + x.src,
    verified: !!x.point,
  }));
export function picture(url: string, w = 1200) {
  return url.startsWith('https://res.cloudinary.com/')
    ? url.replace('/image/upload/', `/image/upload/f_auto,q_85,w_${w},c_limit/`)
    : url;
}
export function getFrame(id: number) {
  return portfolio.find((p) => p.id === 'web-' + id)!;
}
export const order = ['KH', 'TR', 'JP'];
export const guide: Record<string, string[]> = {
  KH: ['p117', 'p118'],
  TR: ['p7', 'p14', 'p11', 'p17', 'p15'],
  JP: ['p86', 'p87', 'p84', 'p85'],
};
function chapter(caption: Words, images: number[]): Chapter {
  const frames = images
    .map(getFrame)
    .map((f) =>
      ['web-1', 'web-2', 'web-3', 'web-16', 'web-44', 'web-58', 'web-55'].includes(f.id)
        ? { ...f, verified: true }
        : f,
    );
  return { ...emptyChapter(), caption, cover: frames[0]?.id || '', frames };
}
export function defaults(samples = false): Book {
  const book: Book = {
    KH: chapter(
      word(
        'Önce suya bakın. Kuleler ters duruyor. Bir sonraki karede ufuk çizgisi, sonra da kıyıdaki turuncu giysi giriyor kadraja. Aynı tapınak, üç ayrı bakış.',
        'Look at the water first. The towers stand upside down. The horizon enters the next frame, then a figure in orange on the bank. Three views of the same temple.',
      ),
      [9, 11, 13, 33, 3, 16, 44, 1, 18, 2, 58, 55],
    ),
    TR: chapter(
      word(
        'Atölyede bir terazinin kefesi, örsün başında bir usta, parlatılmış bakırın üstünde ince bir ışık. Kıyıda ise taş evler suya kadar iniyor.',
        'A weighing pan, a craftsman at his anvil, a sliver of light across polished copper. On the shore, stone houses reach down to the water.',
      ),
      [71, 92, 67, 90, 94, 69, 68, 93],
    ),
    JP: chapter(
      word(
        'Tokyo’dan batıya ilerlerken ilk durak Fuji Dağı. Kyoto ve Osaka haritada birbirine yakın, sokaklarında ise bambaşka ritimler var.',
        'In this east-to-west selection, Mount Fuji marks the way from Tokyo towards Kyoto and Osaka. The latter two cities sit close on the map, yet their streets move to different rhythms.',
      ),
      [],
    ),
    BR: chapter(
      word(
        'Teleferik hattının altından kıyıya, kıyıdan tepelere. Rio’ya yukarıdan iki bakış.',
        'From the cable car line to the shore and up to the hills. Two views of Rio from above.',
      ),
      [77, 78],
    ),
  };
  book.KH.cover = 'web-13';
  if (samples)
    book.JP.frames = [
      {
        id: 'preview',
        cc: 'JP',
        sample: true,
        url: 'https://images.unsplash.com/photo-1528164344705-47542687000d?auto=format&fit=crop&w=1600&q=85',
        tag: 'architecture',
        ...word('Fuji Dağı · Manuel Cosentino', 'Mount Fuji · Manuel Cosentino'),
      },
    ];
  return book;
}
export function cover(ch?: Chapter) {
  return ch?.frames.find((f) => f.id === ch.cover) || ch?.frames[0];
}
export function stops(log: Log, cc: string) {
  return log.places.filter((p) => p.cc === cc || p.also?.includes(cc));
}
export function orderedStops(log: Log, cc: string, ids = guide[cc]) {
  const list = stops(log, cc);
  if (!ids?.length) return list;
  const selected = ids.map((id) => list.find((p) => p.id === id)).filter((x): x is Place => !!x);
  return selected.length ? selected : list;
}
export function distance(a: Place | Log['owner']['home'], b: Place) {
  const r = Math.PI / 180,
    h =
      Math.sin(((a.lat - b.lat) * r) / 2) ** 2 +
      Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((a.lng - b.lng) * r) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(Math.min(1, h))));
}
export function coord(p: { lat: number; lng: number }, l: Lang) {
  return `${Math.abs(p.lat).toFixed(2)}° ${p.lat < 0 ? (l === 'tr' ? 'G' : 'S') : l === 'tr' ? 'K' : 'N'}  ·  ${Math.abs(p.lng).toFixed(2)}° ${p.lng < 0 ? (l === 'tr' ? 'B' : 'W') : l === 'tr' ? 'D' : 'E'}`;
}
// Each calendar date counts once, including overlapping trips.
export function days(trips: Trip[]) {
  let last = -Infinity,
    n = 0;
  for (const t of [...trips].sort((a, b) => a.start.localeCompare(b.start))) {
    const end = Date.parse(t.end) / 86400000;
    n += Math.max(0, end - Math.max(last + 1, Date.parse(t.start) / 86400000) + 1);
    last = Math.max(end, last);
  }
  return n;
}
export const heritageID: Record<string, number> = {
  'Angkor Wat': 668,
  Kapadokya: 357,
  Efes: 1018,
  Pamukkale: 485,
  'Fuji Dağı': 1418,
  'Ha Long Körfezi': 672,
  Stonehenge: 373,
  'Büyük Set Resifi': 154,
  'İguazu Şelaleleri': 303,
  Bagan: 1588,
  Vatikan: 286,
};
export const ccList = (log: Log) =>
  Object.keys(log.countries).filter((c) => byCode[c] && log.countries[c].s === 'v');
export function certified(book: Book, log: Log) {
  return Object.entries(book)
    .filter(([cc]) => log.countries[cc]?.s === 'v')
    .flatMap(([, ch]) => ch.frames.filter((f) => !f.sample && f.verified));
}
