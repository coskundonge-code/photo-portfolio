// Rebuild with node tools/atlas-heritage.mjs [path to the UNESCO JSON export].
// Derived counts only. Source and CC BY-SA attribution travel with the snapshot.
import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const source = 'https://data.unesco.org/explore/dataset/whc001/';
const endpoint =
  'https://data.unesco.org/api/explore/v2.1/catalog/datasets/whc001/exports/json?select=id_no%2Ciso_codes%2Cdate_inscribed&limit=-1';
const read = async (file) => JSON.parse(await readFile(file, 'utf8'));
const countries = await read(new URL('../seyir-defteri/data/countries.json', import.meta.url));
const sites = process.argv[2] ? await read(process.argv[2]) : await (await fetch(endpoint)).json();
assert(sites.length >= 1273 && new Set(sites.map((s) => s.id_no)).size === sites.length);
const codes = new Set(countries.map((c) => c.c));
// Match territories with dedicated entries in this atlas instead of counting them twice.
const territory = {
  266: 'PR',
  487: 'PN',
  577: 'HM',
  724: 'XK',
  740: 'SH',
  819: 'CW',
  983: 'BM',
  1110: 'MO',
  1115: 'NC',
  1149: 'GL',
  1317: 'RE',
  1500: 'GI',
  1529: 'PF',
  1536: 'GL',
  1557: 'GL',
  1603: 'TF',
  1657: 'MQ',
  1707: 'PF',
};
const totals = {};
let assigned = 0;
for (const { id_no, iso_codes } of sites) {
  if (!iso_codes?.length) continue;
  const mapped = territory[id_no];
  for (const cc of new Set(mapped ? [mapped] : iso_codes)) {
    assert(codes.has(cc), 'Unknown atlas country ' + cc);
    totals[cc] = (totals[cc] ?? 0) + 1;
  }
  assigned++;
}
const snapshot = {
  source,
  credit: 'UNESCO World Heritage List · whc001 · aggregated, mapped to atlas codes',
  license: 'https://creativecommons.org/licenses/by-sa/4.0/',
  year: Math.max(...sites.map((s) => Number(s.date_inscribed))),
  records: sites.length,
  assigned,
  counts: Object.fromEntries(Object.entries(totals).sort()),
};
await writeFile(
  new URL('../lib/atlas/heritage-counts.json', import.meta.url),
  JSON.stringify(snapshot, null, 2) + '\n',
);
console.log(snapshot.year, sites.length, assigned, Object.keys(totals).length);
