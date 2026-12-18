// node tools/atlas-cities.mjs cities500.txt admin1CodesASCII.txt overture.json
// GeoNames (CC BY 4.0) supplies names, aliases, IDs and coordinates, not city status.
// Overture Maps Foundation / © OpenStreetMap contributors (ODbL 1.0), release 2026-12-16.0.
// To reproduce overture.json with DuckDB use the divisions / division GeoParquet files:
// COPY (SELECT country, names.primary AS n, names.common['en'] AS en, names.common['tr'] AS tr,
// bbox.xmin AS lon, bbox.ymin AS lat, class FROM read_parquet('division/*.parquet')
// WHERE subtype='locality' AND class IN ('city','megacity')) TO 'overture.json' (FORMAT JSON, ARRAY true);
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { geoContains } from 'd3-geo';
import { feature } from 'topojson-client';
const require = createRequire(import.meta.url);
const labels = require('../public/seyir-defteri/data/cities.json');
const regions = require('../public/seyir-defteri/data/regions.json');
const north = feature(regions.XN, regions.XN.objects.r);
const cities = Object.fromEntries(require('../seyir-defteri/data/countries.json').map((c) => [c.c, []]));
const lines = (file) => fs.readFileSync(file, 'utf8').trimEnd().split(/\r?\n/);
const areas = new Map(lines(process.argv[3]).map((line) => line.split('\t')));
const translated = new Map();
const norm = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Mark}/gu, '')
    .replace(/ı/g, 'i')
    .replace(/[^\p{Letter}\p{Number}]/gu, '');
const round = (n) => +n.toFixed(3);
for (const [cc, rows] of Object.entries(labels)) {
  for (const [tr, lat, lng, , original] of rows) {
    if (original) translated.set(cc + original, { lat, lng, tr });
  }
}

// Capital cities in smaller countries are not always tagged city in the global extract.
const capitals = new Set(
  'AD AG AW AX BO BR CW DM FO GD GF GM GP GU KI KN LC MC MQ SC SM SS VA VC YT'.split(' '),
);
// City entries with missing or different locality labels in this release.
const supplements = new Set([
  3028808, 3833367, 2516479, 1614295, 2553455, 3447200, 3662075, 146268, 146384, 146617, 292223, 281124,
  282239, 282615, 284315, 284899, 285066,
]);
// The two intra-London areas are covered by London. Fao Rai is a district.
const excluded = new Set([2643741, 2634341, 1603666]);
// The New Zealand layer assigns "city" to rural localities too. Restrict it to urban centres.
const nz = new Set(
  'Auckland|Christchurch|Dunedin|Gisborne|Hamilton|Hastings|Invercargill|Lower Hutt|Napier|Nelson|New Plymouth|Palmerston North|Porirua|Rotorua|Tauranga|Upper Hutt|Wellington|Whanganui|Whangarei'
    .split('|')
    .map(norm),
);
const grid = new Map();
const cell = (cc, y, x) => cc + ':' + y + ':' + x;
const add = (cc, row) => {
  const list = cities[cc];
  if (!row[1] || row[1].length > 60) throw Error('Invalid city name ' + JSON.stringify(row));
  if (
    list.some(
      (r) =>
        (row[0] && row[0] === r[0]) ||
        (r[2] === row[2] && r[3] === row[3]) ||
        (norm(row[1]) === norm(r[1]) && Math.hypot(row[2] - r[2], row[3] - r[3]) < 0.25),
    )
  )
    return;
  list.push(row);
};
for (const line of lines(process.argv[2])) {
  const [id, original, ascii, aliases, y, x, , kind, code, , admin] = line.split('\t');
  if (
    !cities[code] ||
    !original ||
    /DUPLICATE OF /i.test(original) ||
    !/^(PPL|PPLA[1-5]?|PPLC|PPLG)$/.test(kind)
  )
    continue;
  const lat = +y,
    lng = +x;
  const cc = code === 'CY' && geoContains(north, [lng, lat]) ? 'XN' : code;
  const label = translated.get(cc + original);
  let name = label && Math.hypot(lat - label.lat, lng - label.lng) < 0.25 ? label.tr : original;
  if (+id === 2553455) name = 'Şafşavan';
  const area = areas.get(code + '.' + admin) || '';
  if (cc === 'TR') {
    if (kind !== 'PPLA' && kind !== 'PPLC') continue;
    // The province, not the municipality containing its administrative centre.
    name = { 31: 'Hatay', 41: 'Kocaeli', 54: 'Sakarya', 34: 'İstanbul', 70: 'Hakkari' }[admin] || original;
  }
  const row = [+id, name, round(lat), round(lng), area];
  if (name !== original) row.push(original);
  else if (ascii && norm(ascii) !== norm(original)) row.push(ascii);
  if (
    cc === 'TR' ||
    (kind === 'PPLC' && capitals.has(cc)) ||
    supplements.has(+id) ||
    (cc === 'NZ' && nz.has(norm(original)))
  )
    add(cc, row);
  const key = cell(cc, Math.floor(lat), Math.floor(lng));
  if (!grid.has(key)) grid.set(key, []);
  grid.get(key).push({ row, aliases, names: [original, ascii, name].filter(Boolean).map(norm) });
}
function match(cc, p) {
  const names = [p.n, p.en, p.tr, p.n?.replace(/市$/, ''), p.en?.replace(/ City( Municipality)?$/, '')]
    .filter(Boolean)
    .map(norm);
  const y = Math.floor(p.lat),
    x = Math.floor(p.lon);
  let best,
    min = Infinity;
  for (let i = y - 1; i <= y + 1; i++)
    for (let j = x - 1; j <= x + 1; j++) {
      for (const g of grid.get(cell(cc, i, j)) || []) {
        const r = g.row;
        const km = 111 * Math.hypot(r[2] - p.lat, (r[3] - p.lon) * Math.cos((p.lat * Math.PI) / 180));
        if (km >= 30 || km >= min) continue;
        if (
          !g.names.some((n) => names.includes(n)) &&
          !g.aliases.split(',').some((a) => names.includes(norm(a)))
        )
          continue;
        min = km;
        best = r;
      }
    }
  return best;
}
for (const p of JSON.parse(fs.readFileSync(process.argv[4], 'utf8'))) {
  const cc =
    p.country === 'CY' && ['North Nicosia', 'Famagusta', 'Kyrenia'].includes(p.en)
      ? 'XN'
      : ['XG', 'XW'].includes(p.country)
        ? 'PS'
        : p.country;
  if (!cities[cc] || ['TR', 'NZ'].includes(cc) || !['city', 'megacity'].includes(p.class) || !p.n) continue;
  // Remove subordinate units that are miscoded as cities in some national layers.
  if (cc === 'CN' && !/^[^\s]+市(\s|$)/.test(p.n)) continue;
  if (cc === 'JP' && !/(市|東京都)$/.test(p.n)) continue;
  if (
    /^(Phường|Xã|Đặc khu) /iu.test(p.n) ||
    /\b(ward|quarter|district|subdistrict|township|county|borough|neighborhood|village|colony|paurashava)\b/i.test(
      p.en || p.n,
    )
  )
    continue;
  if ((cc === 'CY' && p.en === 'Nicosia') || (cc === 'XN' && p.en === 'North Nicosia')) continue;
  const row = match(cc, p);
  if (row && !excluded.has(row[0])) add(cc, row);
}
add('CY', [0, 'Lefkoşa (Güney)', 35.166, 33.367, 'Nicosia', 'Nicosia']);
// Only independently verified cities. A capital or an urban area alone does not qualify.
// See docs/atlas-city-sources.md for the reviewed records.
for (const [cc, rows] of Object.entries(require('./atlas-city-supplement.json'))) {
  for (const row of rows) add(cc, row);
}
const order = new Intl.Collator('tr');
for (const rows of Object.values(cities))
  rows.sort((a, b) => order.compare(a[1], b[1]) || order.compare(a[4], b[4]) || a[0] - b[0]);
const names = new Set(cities.TR.map((r) => norm(r[1])));
if (
  cities.TR.length !== 81 ||
  names.size !== 81 ||
  regions.TR.objects.r.geometries.some((g) => !names.has(norm(g.properties.n)))
)
  throw Error('Invalid province list');
const file = 'public/seyir-defteri/data/visit-cities.json';
const data = { cities, provinces: regions.TR };
fs.writeFileSync(file, JSON.stringify(data) + '\n');
// Preserve the existing per-country URLs for clients that loaded the previous editor.
fs.mkdirSync('public/seyir-defteri/data/places', { recursive: true });
for (const [cc, rows] of Object.entries(cities)) {
  fs.writeFileSync('public/seyir-defteri/data/places/' + cc + '.json', JSON.stringify(rows) + '\n');
}
console.log(
  Object.values(cities).flat().length,
  'cities. No cities:',
  Object.keys(cities)
    .filter((cc) => !cities[cc].length)
    .join(' '),
);
