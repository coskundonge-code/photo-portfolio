// node tools/atlas-cities.mjs <cities500.txt> <admin1CodesASCII.txt>
// https://download.geonames.org/export/dump/ – GeoNames, CC BY 4.0.
// Keep the larger checklist separate from the public map's lightweight label index.
import fs from 'node:fs';
import path from 'node:path';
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
for (const [cc, rows] of Object.entries(labels)) {
  for (const [tr, lat, lng, , original] of rows) {
    if (original) translated.set(cc + original, { lat, lng, tr });
  }
}
for (const line of lines(process.argv[2])) {
  const [id, original, ascii, , y, x, , kind, code, , admin] = line.split('\t');
  if (
    !cities[code] ||
    !original ||
    /DUPLICATE OF /i.test(original) ||
    /^(PPLQ|PPLH|PPLW|PPLX|PPLS)$/.test(kind)
  )
    continue;
  const lat = +y,
    lng = +x;
  const cc = code === 'CY' && geoContains(north, [lng, lat]) ? 'XN' : code;
  const label = translated.get(cc + original);
  // Preserve the full search alias for names longer than the travel log's 60-character limit.
  const display = label && Math.hypot(lat - label.lat, lng - label.lng) < 0.25 ? label.tr : original;
  const name = display.length > 60 ? display.replace(/^Poselok /, '') : display;
  if (name.length > 60) throw Error('City needs a shorter label: ' + original);
  const row = [+id, name, +lat.toFixed(3), +lng.toFixed(3), areas.get(code + '.' + admin) || ''];
  if (name !== original) row.push(original);
  else if (ascii && ascii !== original.normalize('NFD').replace(/\p{Mark}/gu, '')) row.push(ascii);
  cities[cc].push(row);
}
// The atlas counts the two sides of Nicosia separately. Retain its southern entry.
if (!cities.CY.some((row) => row[1].startsWith('Lefkoşa')))
  cities.CY.push([0, 'Lefkoşa (Güney)', 35.166, 33.367, 'Nicosia', 'Nicosia']);
const order = new Intl.Collator('tr');
const dir = 'public/seyir-defteri/data/places';
fs.mkdirSync(dir, { recursive: true });
let total = 0;
for (const [cc, rows] of Object.entries(cities)) {
  rows.sort((a, b) => order.compare(a[1], b[1]) || order.compare(a[4], b[4]) || a[0] - b[0]);
  total += rows.length;
  fs.writeFileSync(path.join(dir, cc + '.json'), JSON.stringify(rows) + '\n');
}
console.log(
  total,
  'places,',
  Object.keys(cities).length,
  'areas. Empty:',
  Object.keys(cities).filter((cc) => !cities[cc].length),
);
