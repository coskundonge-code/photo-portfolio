import { Lang, Log, byCode, ccList, continent, distance, stops } from './model';
import { travelStats, visitLevel } from './statistics';

// Ziyaret düzeyleri açıktan koyuya dört ton (galerinin sıcak altın ailesi). Haritada, açılış kartında, paylaşım kartında ve
// Seyahatname'de aynı ton aynı anlama gelir.
export const SHADES = ['#e5e5e5', '#f4e4c6', '#e6c48c', '#c98f42', '#8f5718'] as const;
export const MINT = '#f3cb92';
export const NAVY = ['#0b0b0b', '#161616', '#262626'] as const;

export function levelNames(l: Lang) {
  return l === 'tr'
    ? ['Uğradım', 'Gördüm', 'Gezdim', 'Avucumun içi']
    : ['Passed through', 'Visited', 'Explored', 'Know by heart'];
}

export type Journey = {
  /** Gidilen ülkeler, evden yakına doğru: açılış animasyonu bu sırayla boyar. */
  order: string[];
  levels: Record<string, number>;
  countries: number;
  all: number;
  /** Dünyadaki ülkelerin yüzdesi (0-100, tam sayı). */
  share: number;
  cities: number;
  places: number;
  continents: string[];
  top?: { cc: string; cities: number; places: number };
};

export const cityCount = (log: Log, cc: string) => stops(log, cc).filter((p) => p.k === 'c').length;

export function journey(log: Log): Journey {
  const o = travelStats(log);
  const codes = ccList(log);
  const home = log.owner.home;
  const centre = (cc: string) => {
    const ll = byCode[cc].ll as number[] | undefined;
    return ll ? { lat: ll[0], lng: ll[1] } : undefined;
  };
  const far = (cc: string) => {
    const c = centre(cc);
    return cc === home.cc ? -1 : c ? distance(home, { ...c, id: '', cc, n: '', k: '' }) : 1e9;
  };
  const order = [...codes].sort((a, b) => far(a) - far(b));
  const levels = Object.fromEntries(codes.map((cc) => [cc, visitLevel(log, cc)]));
  let top: Journey['top'];
  for (const cc of codes) {
    const list = stops(log, cc);
    const cities = list.filter((p) => p.k === 'c').length;
    if (!top || cities > top.cities) top = { cc, cities, places: list.length - cities };
  }
  return {
    order,
    levels,
    countries: o.n,
    all: o.all,
    share: o.all ? Math.round((100 * o.n) / o.all) : 0,
    cities: o.cities,
    places: o.sights,
    continents: o.conts.filter((c) => c.v && c.k !== 'AN').map((c) => c.k),
    top,
  };
}

/** Seyahatte geçen kıta sayısına göre kısa bir tanım. */
export function travellerType(n: number, l: Lang) {
  const tr = l === 'tr';
  if (n >= 6)
    return {
      title: tr ? 'Dünya vatandaşı' : 'Citizen of the world',
      text: tr
        ? `${n} kıtada iz bıraktım. Dünyanın neresinde olsam kendimi evimde hissediyorum.`
        : `I have left footprints on ${n} continents and feel at home almost anywhere.`,
    };
  if (n >= 4)
    return {
      title: tr ? 'Kıtalar arası gezgin' : 'Intercontinental traveller',
      text: tr
        ? `${n} kıtayı gezdim. Her yolculukta haritanın başka bir köşesi açılıyor.`
        : `${n} continents so far, each trip opens another corner of the map.`,
    };
  return {
    title: tr ? 'Yakın çevre kâşifi' : 'Neighbourhood explorer',
    text: tr
      ? `${n} kıtada derinlemesine gezmeyi seviyorum.`
      : `I like to travel deeply, ${n} continent${n === 1 ? '' : 's'} so far.`,
  };
}

/** Evden her ülkeye uçup geri dönseydim kaç kilometre ederdi (ülke merkezleri arası, kuş uçuşu). */
export function roundTrips(log: Log) {
  const home = log.owner.home;
  let km = 0;
  for (const cc of ccList(log)) {
    if (cc === home.cc) continue;
    const ll = byCode[cc].ll as number[] | undefined;
    if (ll) km += 2 * distance(home, { lat: ll[0], lng: ll[1], id: '', cc, n: '', k: '' });
  }
  return km;
}

/** Bir sonraki yuvarlak hedef: 43 ülke → 45, 45 → 50. */
export function nextGoal(n: number) {
  const step = n < 10 ? 5 : n < 50 ? 5 : n < 100 ? 10 : 25;
  return Math.floor(n / step) * step + step;
}

/** Ülke adlarının ilk harfleri (dile göre alfabe). */
export function alphabet(l: Lang) {
  return l === 'tr' ? 'ABCÇDEFGHIİJKLMNOÖPRSŞTUÜVYZ'.split('') : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
}
export function initials(log: Log, l: Lang) {
  const set = new Set<string>();
  for (const cc of ccList(log)) set.add(byCode[cc][l].trim().charAt(0).toLocaleUpperCase(l));
  return set;
}

/** Türkçe iyelik eki sayının okunuşuna göre: 17'si, 18'i, 40'ı, 10'u, 3'ü, 100'ü. */
export function possessive(n: number) {
  n = Math.abs(Math.round(n));
  if (n % 10) return ['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'][n % 10];
  if (n % 100) return ['', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı'][(n / 10) % 10];
  if (n % 1000) return 'ü';
  return n ? 'i' : 'ı';
}
/** "%17'si" (tr) · "17%" (en) */
export function percentOf(n: number, l: Lang) {
  return l === 'tr' ? `%${n}’${possessive(n)}` : `${n}%`;
}

export const continentName = (k: string, l: Lang) => continent[k]?.[l] || k;

/** Bayrak SVG'leri Seyir Defteri ile ortak dosyadan bir kez yüklenir. */
let flagSource: Promise<Record<string, string>> | undefined;
export function flags() {
  return (flagSource ||= fetch('/seyir-defteri/data/flags.json')
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => {
      flagSource = undefined;
      return {};
    }));
}
