// Seyir Defteri — açık verilerden harita, ülke, şehir ve bayrak dosyalarını üretir. Hangi klasörden çağrıldığı fark etmez.
// Girdi: raw/ (npm run fetch-raw). Küçük çıktılar data/ altına, büyükler sitenin sunduğu ../public/seyir-defteri/data/ altına yazılır.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import mapshaper from 'mapshaper';
import * as d3 from 'd3';
import * as topojson from 'topojson-client';

const require = createRequire(import.meta.url);
const WC = require('world-countries');
const CITIES = require('all-the-cities');
const APP = fileURLToPath(new URL('../', import.meta.url)); // uygulama klasörü (sonunda /)
const BIG = fileURLToPath(new URL('../../public/seyir-defteri/data/', import.meta.url)); // büyük veri: sitenin sunduğu klasör
const SD = new Function(fs.readFileSync(APP + 'src/shared.js', 'utf8') + '; return SD;')();

const R = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const W = (f, o) => { const s = JSON.stringify(o); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); console.log('  wrote', path.relative(APP, f).split(path.sep).join('/'), (s.length / 1024).toFixed(0) + ' KB'); };
const DETAIL = Number(process.env.DETAIL || 520);
const WORLD_PCT = process.env.WORLD_PCT || '32%';
const CAP = Number(process.env.CAP || 30000);

const mu = R(APP + 'raw/ne_50m_admin_0_map_units.geojson');
const co = R(APP + 'raw/ne_50m_admin_0_countries.geojson');
const a1 = R(APP + 'raw/ne_10m_admin_1_states_provinces.geojson');

// ---------- ülke kodları ----------
const SPECIAL_GU = { MYT: 'YT', REU: 'RE', MTQ: 'MQ', GLP: 'GP', GUF: 'GF', NSV: 'SJ', NJM: 'SJ', NLY: 'BQ', TKL: 'TK', CXR: 'CX', CCK: 'CC' };
const A3_FIX = { CYN: 'XN', SOL: 'SO', KAS: 'ZZ' };
const a3to2 = {};
for (const f of co.features) {
  const p = f.properties;
  let c = A3_FIX[p.ADM0_A3] || p.ISO_A2_EH;
  if (!/^[A-Z]{2}$/.test(c)) c = null;
  a3to2[p.ADM0_A3] = c;
}
const ccOfUnit = (p) => SPECIAL_GU[p.GU_A3] || A3_FIX[p.ADM0_A3] || (/^[A-Z]{2}$/.test(p.ISO_A2_EH) ? p.ISO_A2_EH : a3to2[p.ADM0_A3]) || 'ZZ';

const wcBy2 = Object.fromEntries(WC.map((c) => [c.cca2, c]));
const wcBy3 = Object.fromEntries(WC.map((c) => [c.cca3, c]));

// ---------- dünya haritası ----------
const worldIn = { type: 'FeatureCollection', features: mu.features.map((f) => ({ type: 'Feature', properties: { cc: ccOfUnit(f.properties) }, geometry: f.geometry })) };
const popBy = {}, neBy = {};
for (const f of mu.features) {
  const p = f.properties, cc = ccOfUnit(p);
  popBy[cc] = (popBy[cc] || 0) + (p.POP_EST > 0 ? p.POP_EST : 0);
  if (!neBy[cc] || SPECIAL_GU[p.GU_A3] || p.GU_A3 === p.ADM0_A3 || p.HOMEPART === 1) neBy[cc] = neBy[cc] && !SPECIAL_GU[p.GU_A3] && neBy[cc].POP_EST > p.POP_EST ? neBy[cc] : p;
}
const labelBy = {};
for (const f of co.features) { const p = f.properties, cc = a3to2[p.ADM0_A3]; if (cc && p.LABEL_X != null) labelBy[cc] = [+(+p.LABEL_Y).toFixed(2), +(+p.LABEL_X).toFixed(2)]; }
for (const f of mu.features) { const p = f.properties; const cc = SPECIAL_GU[p.GU_A3]; if (cc && p.LABEL_X != null && p.GU_A3 !== 'NJM') labelBy[cc] = [+(+p.LABEL_Y).toFixed(2), +(+p.LABEL_X).toFixed(2)]; }
labelBy.FR = [46.7, 2.55]; labelBy.NO = [61.3, 9.2]; labelBy.NL = [52.3, 5.6]; labelBy.NZ = [-43.5, 171.2]; labelBy.US = [39.5, -98.5];

async function ms(cmd, input) {
  const out = await mapshaper.applyCommands(cmd, { 'in.json': typeof input === 'string' ? input : JSON.stringify(input) });
  return JSON.parse(out['out.json'].toString());
}

console.log('world…');
const world = await ms(`-i in.json -dissolve cc -simplify weighted keep-shapes ${WORLD_PCT} -clean -rename-layers c -o out.json format=topojson quantization=60000`, worldIn);
const worldFeats = topojson.feature(world, world.objects.c).features;
const shapeCC = new Set(worldFeats.map((f) => f.properties.cc));
const areaSr = Object.fromEntries(worldFeats.map((f) => [f.properties.cc, d3.geoArea(f)]));
W(BIG + 'world.json', world);

// ---------- ülke bilgileri ----------
const CONT = { Europe: 'EU', Asia: 'AS', Africa: 'AF', 'North America': 'NA', 'South America': 'SA', Oceania: 'OC', Antarctica: 'AN' };
const contFromWC = (w) => (w.region === 'Americas' ? (w.subregion === 'South America' ? 'SA' : 'NA') : { Europe: 'EU', Asia: 'AS', Africa: 'AF', Oceania: 'OC', Antarctic: 'AN' }[w.region]);
const CONT_FIX = { TR: 'EU', CY: 'EU', XN: 'EU' };
const dnLang = new Intl.DisplayNames(['tr'], { type: 'language' });
const dnCur = new Intl.DisplayNames(['tr'], { type: 'currency' });
const dnReg = new Intl.DisplayNames(['tr'], { type: 'region' });
const capTR = (s) => (s ? s.charAt(0).toLocaleUpperCase('tr') + s.slice(1) : s);
const NAME_FIX = { US: 'ABD', GB: 'Birleşik Krallık', CZ: 'Çekya', MK: 'Kuzey Makedonya', CD: 'Demokratik Kongo', CG: 'Kongo', KR: 'Güney Kore', KP: 'Kuzey Kore', VA: 'Vatikan', HK: 'Hong Kong', MO: 'Makao', PS: 'Filistin', TW: 'Tayvan', RU: 'Rusya', MM: 'Myanmar', SZ: 'Esvatini', TL: 'Doğu Timor', CI: 'Fildişi Sahili', CV: 'Yeşil Burun Adaları', BQ: 'Karayip Hollandası', SJ: 'Svalbard ve Jan Mayen', AQ: 'Antarktika', VG: 'Britanya Virjin Adaları', VI: 'ABD Virjin Adaları', AE: 'Birleşik Arap Emirlikleri', BA: 'Bosna-Hersek' };
const ALIAS = { US: 'Amerika Birleşik Devletleri Amerika USA', GB: 'İngiltere İskoçya Galler UK Britanya', AE: 'BAE Dubai Abu Dabi', NL: 'Hollanda', CZ: 'Çek Cumhuriyeti', MM: 'Burma Birmanya', XN: 'KKTC Kıbrıs Northern Cyprus', CY: 'Güney Kıbrıs Rum', KR: 'Kore', CN: 'Çin Halk Cumhuriyeti', RU: 'Rusya Federasyonu', VA: 'Vatican', MK: 'Makedonya', BY: 'Beyaz Rusya', ME: 'Karadağ Montenegro', GE: 'Gürcistan', GR: 'Yunanistan', EG: 'Mısır', MA: 'Fas Morocco', NZ: 'Yeni Zelanda', LA: 'Laos' };
const CAP_TR = { Rome: 'Roma', Vienna: 'Viyana', London: 'Londra', Athens: 'Atina', Beijing: 'Pekin', Moscow: 'Moskova', Cairo: 'Kahire', Lisbon: 'Lizbon', Brussels: 'Brüksel', Prague: 'Prag', Warsaw: 'Varşova', Budapest: 'Budapeşte', Bucharest: 'Bükreş', Sofia: 'Sofya', Belgrade: 'Belgrad', Skopje: 'Üsküp', Tirana: 'Tiran', Sarajevo: 'Saraybosna', Copenhagen: 'Kopenhag', Stockholm: 'Stokholm', Kyiv: 'Kiev', Tbilisi: 'Tiflis', Yerevan: 'Erivan', Baku: 'Bakü', Tehran: 'Tahran', Baghdad: 'Bağdat', Damascus: 'Şam', Beirut: 'Beyrut', Riyadh: 'Riyad', Kabul: 'Kabil', Islamabad: 'İslamabad', 'New Delhi': 'Yeni Delhi', Seoul: 'Seul', 'Washington, D.C.': 'Washington', 'Mexico City': 'Meksiko', Nicosia: 'Lefkoşa', Tripoli: 'Trablus', Tunis: 'Tunus', Algiers: 'Cezayir', Khartoum: 'Hartum', Tashkent: 'Taşkent', Bishkek: 'Bişkek', Ashgabat: 'Aşkabat', Dushanbe: 'Duşanbe', Ulaanbaatar: 'Ulan Batur', Jakarta: 'Cakarta', Singapore: 'Singapur', Luxembourg: 'Lüksemburg', 'Chișinău': 'Kişinev', Pristina: 'Priştine', Monaco: 'Monako', 'Vatican City': 'Vatikan', Jerusalem: 'Kudüs', Doha: 'Doha', Havana: 'Havana', Geneva: 'Cenevre', Bern: 'Bern', 'Kuwait City': 'Kuveyt', Muscat: 'Maskat', Manama: 'Manama', Addis: 'Addis', 'Addis Ababa': 'Addis Ababa', Mogadishu: 'Mogadişu', Dakar: 'Dakar', Rabat: 'Rabat', Tokyo: 'Tokyo', Canberra: 'Kanberra', Wellington: 'Wellington', Reykjavik: 'Reykjavik', 'Hanoi': 'Hanoi', Bangkok: 'Bangkok', Kathmandu: 'Katmandu', Dhaka: 'Dakka', Colombo: 'Kolombo', Thimphu: 'Thimphu', Vientiane: 'Vientiane', 'Phnom Penh': 'Phnom Penh', Naypyidaw: 'Nepido', Ankara: 'Ankara', Zagreb: 'Zagreb', Ljubljana: 'Ljubljana', Vilnius: 'Vilnius', Riga: 'Riga', Tallinn: 'Tallinn', Helsinki: 'Helsinki', Oslo: 'Oslo', Dublin: 'Dublin', Paris: 'Paris', Berlin: 'Berlin', Madrid: 'Madrid', Amsterdam: 'Amsterdam', Valletta: 'Valletta', Brasília: 'Brasília', 'Buenos Aires': 'Buenos Aires' };

const meta = [];
const allCC = [...new Set([...WC.map((c) => c.cca2), 'XN'])];
for (const cc of allCC) {
  const w = wcBy2[cc];
  const ne = neBy[cc];
  let m;
  if (cc === 'XN') {
    m = { c: 'XN', a3: 'CYN', tr: 'Kuzey Kıbrıs', en: 'Northern Cyprus', k: 'EU', ar: 3355, cap: 'Lefkoşa', br: ['CY'], lg: ['Türkçe'], cu: [['TRY', dnCur.of('TRY')]], un: 0 };
  } else {
    let k = (ne && CONT[ne.CONTINENT]) || contFromWC(w);
    if (CONT_FIX[cc]) k = CONT_FIX[cc];
    let tr = capTR(NAME_FIX[cc] || (w.translations.tur && w.translations.tur.common) || dnReg.of(cc));
    const cap0 = (w.capital && w.capital[0]) || '';
    m = {
      c: cc, a3: w.cca3, tr, en: w.name.common, k, ar: Math.round(w.area) > 0 ? Math.round(w.area) : null,
      cap: CAP_TR[cap0] || cap0,
      br: (w.borders || []).map((b) => wcBy3[b] && wcBy3[b].cca2).filter(Boolean),
      lg: Object.keys(w.languages || {}).map((l) => { let n; try { n = dnLang.of(l); } catch (e) { n = null; } return capTR(!n || n === l ? w.languages[l] : n); }),
      cu: Object.keys(w.currencies || {}).map((c) => { let n; try { n = dnCur.of(c); } catch (e) { n = null; } return [c, capTR(!n || n === c ? w.currencies[c].name : n)]; }),
      un: w.unMember && cc !== 'VA' ? 1 : 0,
    };
    // ECB, 1 January 2026 (world-countries 5.1 still reports BGN).
    if (cc === 'BG') m.cu = [['EUR', capTR(dnCur.of('EUR'))]];
    if (cc === 'CY') m.br = [...new Set([...m.br, 'XN'])];
  }
  if (ALIAS[cc]) m.al = ALIAS[cc];
  m.pop = popBy[cc] > 0 ? Math.round(popBy[cc]) : null;
  m.ll = labelBy[cc] || (w && w.latlng && w.latlng.length === 2 ? [+w.latlng[0].toFixed(2), +w.latlng[1].toFixed(2)] : null);
  if (shapeCC.has(cc)) { m.sh = 1; if (areaSr[cc] < 1.2e-4) m.ti = 1; }
  meta.push(m);
}
meta.find((m) => m.c === 'XN').pop = 382000;
meta.find((m) => m.c === 'GI').pop = 33700;
meta.sort((a, b) => a.tr.localeCompare(b.tr, 'tr'));
console.log('countries', meta.length, 'with shape', meta.filter((m) => m.sh).length, 'tiny', meta.filter((m) => m.ti).length, 'un', meta.filter((m) => m.un).length, 'no pop', meta.filter((m) => !m.pop).map((m) => m.c).join(','));
console.log('continents', JSON.stringify(meta.reduce((o, m) => ((o[m.k] = (o[m.k] || 0) + 1), o), {})), 'none:', meta.filter((m) => !m.k).map((m) => m.c).join(','));
W(APP + 'data/countries.json', meta);
const metaBy = Object.fromEntries(meta.map((m) => [m.c, m]));

// ---------- bölgeler (il / eyalet) ----------
console.log('regions…');
const DISSOLVE = new Set(['GBR', 'ITA', 'FRA', 'ESP', 'SVN', 'LVA', 'PHL', 'UGA', 'MKD', 'HUN', 'PRT', 'IRL']);
const KEEP = new Set(['TUR', 'RUS', 'THA', 'VNM', 'USA', 'JPN', 'DZA']);
const ccOfA1 = (p) => {
  if (p.adm0_a3 === 'FRA') return { GUF: 'GF', MTQ: 'MQ', GLP: 'GP', REU: 'RE', MYT: 'YT' }[p.gu_a3] || 'FR';
  if (p.adm0_a3 === 'NLD' && /Special Municipality/i.test(p.type_en || '')) return 'BQ';
  if (p.adm0_a3 === 'NOR' && /Svalbard|Jan Mayen/i.test(p.name || '')) return 'SJ';
  if (p.gu_a3 === 'TKL') return 'TK';
  if (A3_FIX[p.adm0_a3]) return A3_FIX[p.adm0_a3];
  const c = a3to2[p.adm0_a3] || (/^[A-Z]{2}$/.test(p.iso_a2) ? p.iso_a2 : null);
  return c && metaBy[c] ? c : null;
};
const groups = {};
const dropped = new Set();
for (const f of a1.features) {
  const cc = ccOfA1(f.properties);
  if (!cc || cc === 'ZZ') { dropped.add(f.properties.adm0_a3); continue; }
  (groups[cc] ??= []).push(f);
}
console.log('  admin-1 groups', Object.keys(groups).length, 'dropped adm0:', [...dropped].join(','));
const regions = {};
let totalKB = 0;
for (const cc of Object.keys(groups).sort()) {
  const feats = groups[cc];
  const a3 = feats[0].properties.adm0_a3;
  const regs = new Set(feats.map((f) => f.properties.region).filter(Boolean));
  const allHave = feats.every((f) => f.properties.region);
  const byRegion = allHave && regs.size >= 3 && (DISSOLVE.has(a3) || (feats.length > 60 && !KEEP.has(a3)));
  const input = {
    type: 'FeatureCollection',
    features: feats.map((f, i) => {
      const p = f.properties;
      const nm = cc === 'TR' ? (p.name_tr || p.name) : (p.name || p.name_en || p.gn_name || ('Bölge ' + (i + 1)));
      return { type: 'Feature', properties: byRegion ? { rk: p.region, n: p.region } : { rk: 'r' + i, n: nm }, geometry: f.geometry };
    }),
  };
  const area = (metaBy[cc] && metaBy[cc].ar) || 1000;
  const interval = Math.max(15, Math.round((Math.sqrt(area) * 1000) / DETAIL));
  const minArea = Math.pow((interval * 1.5) / 1000, 2).toFixed(5);
  const b = d3.geoBounds(input);
  let wdeg = b[1][0] - b[0][0]; if (wdeg < 0) wdeg += 360;
  const hdeg = b[1][1] - b[0][1];
  const stepDeg = interval / 111000 / 2;
  const Q = Math.min(1e6, Math.max(800, Math.ceil(Math.max(wdeg, hdeg) / stepDeg)));
  let topo, iv = interval;
  try {
    for (let attempt = 0; attempt < 5; attempt++) {
      const mA = Math.pow((iv * 1.5) / 1000, 2).toFixed(5);
      const q = Math.min(1e6, Math.max(800, Math.ceil(Math.max(wdeg, hdeg) / (iv / 111000 / 2))));
      topo = await ms(`-i in.json -dissolve rk copy-fields=n -filter-islands min-area=${mA}km2 -simplify weighted keep-shapes interval=${iv}m -clean -rename-layers r -o out.json format=topojson quantization=${q}`, input);
      if (JSON.stringify(topo).length <= CAP) break;
      iv = Math.round(iv * 1.35);
    }
  } catch (e) { console.log('  !! failed', cc, e.message); continue; }
  const geoms = topo.objects.r.geometries;
  const nulls = geoms.filter((g) => !g.type || g.type === null).length;
  if (nulls) console.log('  null geoms', cc, nulls);
  topo.objects.r.geometries = geoms.filter((g) => g.type);
  for (const g of topo.objects.r.geometries) { g.properties = { n: g.properties.n }; }
  regions[cc] = topo;
  totalKB += JSON.stringify(topo).length / 1024;
}
console.log('  regions countries', Object.keys(regions).length, 'total KB', totalKB.toFixed(0));
W(BIG + 'regions.json', regions);
for (const m of meta) if (regions[m.c]) m.rg = regions[m.c].objects.r.geometries.length;
W(APP + 'data/countries.json', meta);

// ---------- şehirler ----------
console.log('cities…');
const xnIdx = regions.XN ? SD.regionIndex(d3, topojson, regions.XN) : null;
const byCC = {};
for (const c of CITIES) {
  let cc = c.country;
  const [lng, lat] = c.loc.coordinates;
  if (cc === 'CY' && xnIdx && d3.geoContains(xnIdx.fc, [lng, lat])) cc = 'XN';
  if (!metaBy[cc]) continue;
  (byCC[cc] ??= []).push({ n: c.name, lat, lng, pop: c.population || 0, cap: c.featureCode === 'PPLC', alt: c.altName || '' });
}
// Türkçe yerleşik adlar: [ülke, GeoNames adları…, Türkçe ad]
const EXO = [
  ['TR','Istanbul','İstanbul'],['AT','Vienna','Viyana'],['IT','Rome','Roma'],['IT','Milan','Milano'],['IT','Naples','Napoli'],['IT','Turin','Torino'],['IT','Florence','Floransa'],['IT','Venice','Venedik'],['IT','Genoa','Cenova'],
  ['FR','Marseille','Marsilya'],['FR','Strasbourg','Strazburg'],['GB','London','Londra'],['GB','Newcastle upon Tyne','Newcastle'],['GR','Athens','Atina'],['GR','Thessaloníki','Thessaloniki','Selanik'],['GR','Corfu','Korfu'],['GR','Ródos','Rodos'],
  ['BE','Brussels','Brüksel'],['BE','Antwerpen','Antwerp','Anvers'],['CZ','Prague','Prag'],['PL','Warsaw','Varşova'],['PL','Kraków','Krakow','Krakov'],['HU','Budapest','Budapeşte'],['RO','Bucharest','Bükreş'],['RO','Constanţa','Constanța','Köstence'],
  ['BG','Sofia','Sofya'],['BG','Plovdiv','Filibe'],['RS','Belgrade','Belgrad'],['BA','Sarajevo','Saraybosna'],['MK','Skopje','Üsküp'],['AL','Tirana','Tiran'],['XK','Pristina','Priştine'],['PT','Lisbon','Lizbon'],['DK','Copenhagen','Kopenhag'],['SE','Stockholm','Stokholm'],
  ['RU','Moscow','Moskova'],['RU','Saint Petersburg','St. Petersburg'],['UA','Kyiv','Kiev','Kiev'],['UA','Odesa','Odessa','Odessa'],['MD','Chisinau','Chişinău','Kişinev'],['CH','Genève','Geneva','Cenevre'],['CH','Zürich','Zurich','Zürih'],['NL','The Hague','Lahey'],
  ['ES','Barcelona','Barselona'],['ES','Ibiza','İbiza'],['EG','Cairo','Kahire'],['EG','Alexandria','İskenderiye'],['TN','Tunis','Tunus'],['DZ','Algiers','Cezayir'],['MA','Casablanca','Kazablanka'],['MA','Marrakesh','Marakeş'],['MA','Tangier','Tanca'],['MA','Fès','Fes','Fes'],['MA','Chefchaouene','Şafşavan'],
  ['IL','Jerusalem','Kudüs'],['SA','Mecca','Mekke'],['SA','Medina','Medine'],['SA','Jeddah','Cidde'],['SA','Riyadh','Riyad'],['SY','Damascus','Şam'],['SY','Aleppo','Halep'],['IQ','Baghdad','Bağdat'],['IQ','Mosul','Musul'],
  ['IR','Tehran','Tahran'],['IR','Tabriz','Tebriz'],['IR','Isfahan','İsfahan'],['IR','Shiraz','Şiraz'],['GE','Tbilisi','Tiflis'],['GE','Batumi','Batum'],['AZ','Baku','Bakü'],['AM','Yerevan','Erivan'],
  ['CN','Beijing','Pekin'],['CN','Shanghai','Şanghay'],['KR','Seoul','Seul'],['SG','Singapore','Singapur'],['ID','Jakarta','Cakarta'],['IN','New Delhi','Yeni Delhi'],['AU','Sydney','Sidney'],
  ['US','New York City','New York'],['US','Chicago','Şikago'],['MX','Mexico City','Meksiko'],['CY','Nicosia','Lefkoşa'],['XN','Kyrenia','Girne'],['XN','Famagusta','Gazimağusa'],['XN','Mórfou','Morfou','Güzelyurt'],['XN','Léfka','Lefka','Lefke'],['XN','Nicosia','Lefkoşa'],
  ['LB','Beirut','Beyrut'],['AF','Kabul','Kabil'],['UZ','Tashkent','Taşkent'],['UZ','Samarkand','Semerkant'],['UZ','Bukhara','Buhara'],['KZ','Almaty','Almatı'],['KG','Bishkek','Bişkek'],['TM','Ashgabat','Aşkabat'],['TJ','Dushanbe','Duşanbe'],
  ['MN','Ulan Bator','Ulan Batur'],['NP','Kathmandu','Katmandu'],['BD','Dhaka','Dakka'],['LU','Luxembourg','Lüksemburg'],['MC','Monaco','Monako'],['DE','Munich','Münih'],['DE','Frankfurt am Main','Frankfurt'],['VN','Ho Chi Minh City','Ho Chi Minh'],
  ['MO','Macau','Makao'],['VA','Vatican City','Vatikan'],['AE','Abu Dhabi','Abu Dabi'],['KW','Kuwait City','Kuveyt'],['LY','Tripoli','Trablus'],['SD','Khartoum','Hartum'],['PK','Islamabad','İslamabad'],['PK','Karachi','Karaçi'],['PK','Lahore','Lahor'],
];
const exoMiss = [];
for (const e of EXO) {
  const cc = e[0], trn = e[e.length - 1], cands = e.slice(1, -1).map((x) => SD.fold(x));
  const hit = (byCC[cc] || []).filter((c) => cands.includes(SD.fold(c.n))).sort((a, b) => b.pop - a.pop)[0];
  if (!hit) { exoMiss.push(cc + ':' + e[1]); continue; }
  if (hit.n !== trn) { hit.en = hit.n; hit.n = trn; }
}
if (!(byCC.CY || []).some((c) => /nicosia|lefko/i.test(c.en || c.n))) (byCC.CY ??= []).push({ n: 'Lefkoşa (Güney)', en: 'Nicosia', lat: 35.166, lng: 33.367, pop: 200452, cap: true, alt: '' });
console.log('  exonyms', EXO.length, 'miss', exoMiss.filter((x) => x !== 'CY:Nicosia').join(', '));
const cities = {};
let nCities = 0;
for (const cc of Object.keys(byCC).sort()) {
  const L = byCC[cc].sort((a, b) => b.pop - a.pop);
  const keep = L.filter((c, i) => c.pop >= 20000 || c.cap || i < 10);
  cities[cc] = keep.map((c) => (c.en ? [c.n, +c.lat.toFixed(2), +c.lng.toFixed(2), Math.round(c.pop / 1000), c.en] : [c.n, +c.lat.toFixed(2), +c.lng.toFixed(2), Math.round(c.pop / 1000)]));
  nCities += keep.length;
}
console.log('  cities kept', nCities);
W(BIG + 'cities.json', cities);

// ---------- bayraklar ----------
const flags = {};
for (const m of meta) {
  const f = APP + `node_modules/country-flag-icons/3x2/${m.c}.svg`;
  if (fs.existsSync(f)) flags[m.c] = fs.readFileSync(f, 'utf8').replace(/\s*\n\s*/g, '').trim();
}
flags.XN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 513 342"><path fill="#FFF" d="M0 0h513v342H0z"/><path fill="#E30A17" d="M0 40h513v32H0zm0 230h513v32H0z"/><circle cx="215" cy="171" r="62" fill="#E30A17"/><circle cx="234" cy="171" r="50" fill="#FFF"/><path fill="#E30A17" d="m262 171 56-18-35 48v-60l35 48z"/></svg>';
console.log('  flags', Object.keys(flags).length, 'missing', meta.filter((m) => !flags[m.c]).map((m) => m.c).join(','));
W(BIG + 'flags.json', flags);

fs.writeFileSync(APP + 'data/_cityindex.json', JSON.stringify(Object.fromEntries(Object.entries(byCC).map(([k, L]) => [k, L.map((c) => ({ n: c.en || c.n, lat: c.lat, lng: c.lng, pop: c.pop, alt: c.alt }))]))));
console.log('done');
