import shared from '@/seyir-defteri/src/shared.js';
import { geoDistance } from 'd3-geo';
import { Log, Place, byCode, ccList, continent, stops, world } from './model';

type Area = { c: string; ar: number };
type Statistics = {
  n: number;
  all: number;
  un: number;
  unAll: number;
  cities: number;
  sights: number;
  area: number;
  areaAll: number;
  pop: number;
  popAll: number;
  conts: { k: string; all: number; v: number }[];
  lv: number[];
  cov: { cc: string; c: number[] }[];
  north?: Place;
  south?: Place;
  east?: Place;
  west?: Place;
  far?: { p: Place; km: number };
  span: number;
  southern: number;
  western: number;
  lg: [string, number][];
  cu: [string, string, number][];
  az: [string, boolean][];
  big?: Area;
  small?: Area;
  nb: [string, number][];
  next: number;
};

const SD = shared as unknown as {
  autoLevel: (
    area: number | null | undefined,
    home: boolean,
    visited: number,
    total: number,
    count: number,
  ) => number;
  travelStats: (
    log: Log,
    worldData: typeof world,
    codes: string[],
    level: (cc: string) => number,
    km: (a: Place, b: Place) => number,
    continents: string[],
  ) => Statistics;
};

export function travelStats(log: Log) {
  const level = (cc: string) =>
    log.countries[cc]?.lv ||
    log.cache[cc]?.[2] ||
    SD.autoLevel(byCode[cc].ar, cc === log.owner.home.cc, 0, 0, stops(log, cc).length);
  return SD.travelStats(
    log,
    world,
    ccList(log),
    level,
    (a, b) => 6371 * geoDistance([a.lng, a.lat], [b.lng, b.lat]),
    Object.keys(continent),
  );
}

export function degrees(p: Place, tr: boolean) {
  const label = (v: number, positive: string, negative: string) => {
    const min = Math.round(Math.abs(v) * 60);
    return (
      Math.floor(min / 60) + '°' + String(min % 60).padStart(2, '0') + '′' + (v >= 0 ? positive : negative)
    );
  };
  return label(p.lat, tr ? 'K' : 'N', tr ? 'G' : 'S') + ' ' + label(p.lng, tr ? 'D' : 'E', tr ? 'B' : 'W');
}
