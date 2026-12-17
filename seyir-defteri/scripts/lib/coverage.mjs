// Seyir Defteri — bölge kapsaması ve otomatik tanışıklık düzeyi (uygulamadaki coverage() hesabının aynısı).
// Yayın betiği önbelleği (cache) buradan kurar; tarayıcıdaki hesapla aynı sonucu vermesi şarttır.
import fs from 'fs';
import { fileURLToPath } from 'url';
import * as d3 from 'd3';
import * as topojson from 'topojson-client';

export const APP = fileURLToPath(new URL('../../', import.meta.url)); // uygulama klasörü (sonunda /)
export const PUB = fileURLToPath(new URL('../../../public/seyir-defteri/', import.meta.url)); // sitenin sunduğu klasör
export const SD = new Function(fs.readFileSync(APP + 'src/shared.js', 'utf8') + '; return SD;')();

const rj = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
let META = null, BY = null, REG = null;
const IDX = {};
export function countries() { return META || (META = rj(APP + 'data/countries.json')); }
export function countryBy() { if (!BY) { BY = Object.create(null); for (const m of countries()) BY[m.c] = m; } return BY; }
const regionIdx = (cc) => {
  if (!REG) REG = rj(PUB + 'data/regions.json');
  if (IDX[cc] === undefined) IDX[cc] = Object.hasOwn(REG, cc) ? SD.regionIndex(d3, topojson, REG[cc]) : null;
  return IDX[cc];
};

// {cc: [dokunulan bölge, toplam bölge, otomatik düzey]} — gidilen her ülke için. Elle seçilen düzey (lv) hesaba girmez.
export function computeCache(state) {
  const by = countryBy(), home = state.owner && state.owner.home ? state.owner.home.cc : '';
  const cache = {};
  for (const cc of Object.keys(state.countries)) {
    if (!by[cc] || !state.countries[cc] || state.countries[cc].s !== 'v') continue;
    const mine = state.places.filter((p) => p.cc === cc || (p.also || []).includes(cc));
    const ix = regionIdx(cc), set = new Set();
    if (ix) for (const p of mine) { const r = SD.locate(d3, ix, p.lat, p.lng); if (r >= 0) set.add(r); }
    const total = ix ? ix.list.length : 0;
    cache[cc] = [set.size, total, SD.autoLevel(by[cc].ar, cc === home, set.size, total, mine.length)];
  }
  return cache;
}
