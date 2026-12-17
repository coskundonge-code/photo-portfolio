// Seyir Defteri — yayın araçlarının testi (tarayıcı gerekmez): node test/publish.mjs
// SD.cleanState, computeCache, formatSeed, makeSeed ve publish komutu. Gerçek ağaca yazmaz; çıktı kökü test/out/yayin.
import fs from 'fs';
import path from 'path';
import os from 'os';
import assert from 'assert';
import crypto from 'crypto';
import { spawnSync } from 'child_process';
import { APP, PUB, SD, computeCache } from '../scripts/lib/coverage.mjs';
import { formatSeed } from '../scripts/lib/seed-format.mjs';
import { makeSeed } from '../scripts/publish.mjs';

const log = (...a) => console.log(...a);
let fails = 0; const ok = (c, m) => { if (!c) fails++; log((c ? '  ok   ' : '  FAIL ') + m); };
const same = (a, b) => { try { assert.deepStrictEqual(a, b); return true; } catch (e) { return false; } };
const eq = (a, b, m) => { const c = same(a, b); ok(c, m); if (!c) log('       beklenen ' + JSON.stringify(b).slice(0, 300) + '\n       gelen    ' + JSON.stringify(a).slice(0, 300)); };
const rd = (f) => fs.readFileSync(f, 'utf8');
const rj = (f) => JSON.parse(rd(f));
const clone = (o) => JSON.parse(JSON.stringify(o));
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const throws = (fn) => { try { fn(); return false; } catch (e) { return true; } };

// Uygulamadaki gibi düz nesne: M['__proto__'] ve M['constructor'] "var" görünür; cleanState buna güvenmemeli.
const META = rj(APP + 'data/countries.json'); const M = {}; META.forEach((m) => { M[m.c] = m; });
const has = (cc) => !!M[cc];
const C = (raw) => SD.cleanState(raw, has);
const FX = rj(APP + 'test/fixtures/seed.json');
const ID = /^[A-Za-z0-9]{1,24}$/, CC = /^[A-Z]{2}$/;

// Temizlenmiş her durumun uyması gereken kurallar; aykırılıkları listeler.
function sane(s) {
  const bad = [], no = (m) => bad.push(m);
  const cc = (c) => typeof c === 'string' && CC.test(c) && Object.hasOwn(M, c);
  const num = (x, lo, hi) => typeof x === 'number' && Number.isFinite(x) && x >= lo && x <= hi;
  const str = (x, max) => typeof x === 'string' && x.length <= max && x === x.trim();
  const r3 = (x) => x === +x.toFixed(3) && !Object.is(x, -0);
  const spot = (p) => str(p.n, 60) && p.n !== '' && cc(p.cc) && num(p.lat, -90, 90) && num(p.lng, -180, 180) && r3(p.lat) && r3(p.lng);
  const only = (o, allowed) => Object.keys(o).every((k) => allowed.includes(k));
  const uniq = (L) => new Set(L).size === L.length;
  if (!s || s.v !== 1) return ['v'];
  if (!only(s, ['v', 'rev', 't', 'owner', 'countries', 'places', 'plans', 'cache', 'nextId', 'phDel'])) no('üst düzey alan');
  for (const k of ['rev', 't']) if (k in s && !Number.isFinite(s[k])) no(k);
  const hm = s.owner.home;
  if (!only(s.owner, ['name', 'home']) || !str(s.owner.name, 40) || !only(hm, ['n', 'cc', 'lat', 'lng']) || !str(hm.n, 60) || !hm.n || !cc(hm.cc) || !num(hm.lat, -90, 90) || !num(hm.lng, -180, 180)) no('owner');
  if (Object.getPrototypeOf(s.countries) !== Object.prototype) no('countries prototipi');
  for (const [k, c] of Object.entries(s.countries)) {
    if (!cc(k) || !only(c, ['s', 'lv', 'note']) || c.s !== 'v') no('ülke ' + k);
    if ('lv' in c && ![1, 2, 3, 4].includes(c.lv)) no('lv ' + k);
    if ('note' in c && (!str(c.note, 2000) || !c.note)) no('note ' + k);
  }
  for (const p of s.places) {
    if (!only(p, ['id', 'cc', 'n', 'lat', 'lng', 'k', 'kind', 'also']) || !spot(p) || !ID.test(p.id) || (p.k !== 'c' && p.k !== 's')) no('yer ' + JSON.stringify(p).slice(0, 80));
    if ('kind' in p && (!str(p.kind, 40) || !p.kind)) no('kind');
    if ('also' in p && (!Array.isArray(p.also) || !p.also.length || !p.also.every(cc) || !uniq(p.also) || p.also.includes(p.cc))) no('also');
  }
  for (const p of s.plans) {
    if (!only(p, ['id', 'title', 'when', 'note', 'ccs', 'stops']) || !ID.test(p.id) || !str(p.title, 60) || !str(p.note, 600) || !/^(\d{4}-(0[1-9]|1[0-2]))?$/.test(p.when)) no('plan ' + JSON.stringify(p).slice(0, 80));
    if (!Array.isArray(p.ccs) || !p.ccs.every(cc) || !uniq(p.ccs)) no('plan ccs');
    if (!Array.isArray(p.stops) || !p.stops.every((x) => only(x, ['n', 'cc', 'lat', 'lng']) && spot(x))) no('plan stops');
  }
  if (!uniq(s.places.map((p) => p.id))) no('yer kimlikleri yineleniyor');
  if (!uniq(s.plans.map((p) => p.id))) no('plan kimlikleri yineleniyor');
  const sfx = s.places.concat(s.plans).map((p) => +(/\d+$/.exec(p.id) || [0])[0]);
  if (!Number.isSafeInteger(s.nextId) || s.nextId < 1 || sfx.some((k) => k >= s.nextId)) no('nextId ' + s.nextId);
  if (!Array.isArray(s.phDel) || !s.phDel.every((x) => typeof x === 'string' && ID.test(x))) no('phDel');
  for (const [k, v] of Object.entries(s.cache)) if (!s.countries[k] || !Array.isArray(v) || v.length !== 3 || !num(v[0], 0, Infinity) || !num(v[1], 0, Infinity) || ![1, 2, 3, 4].includes(v[2])) no('cache ' + k);
  return bad;
}
const base = (over) => Object.assign({ v: 1, countries: { TR: { s: 'v' } }, places: [{ id: 'p1', cc: 'TR', n: 'Ankara', lat: 39.92, lng: 32.854, k: 'c' }], plans: [], nextId: 2 }, over);
const place = (over) => Object.assign({ id: 'p1', cc: 'TR', n: 'Ankara', lat: 39.92, lng: 32.854, k: 'c' }, over);

/* ===================== SD.cleanState ===================== */
log('cleanState');
ok(has('__proto__') && has('constructor'), 'ön koşul: düz nesneyle yazılmış hasCountry, __proto__ ve constructor için doğru diyor');
ok([null, undefined, 0, 1, 'x', true, [], {}, { v: 2, countries: {}, places: [] }, { v: '1', countries: {}, places: [] }, base({ countries: [] }), base({ countries: null }), base({ countries: 'TR' }),
  base({ places: {} }), base({ places: 'x' }), base({ places: null }), { v: 1, countries: {} }, { v: 1, places: [] }].every((x) => C(x) === null), 'v1 olmayan ya da biçimi bozuk girdi → null');
ok(SD.cleanState(base()) === null && SD.cleanState(base(), null) === null && SD.cleanState(base(), 'x') === null, 'hasCountry verilmezse → null');
{
  const before = JSON.stringify(FX), out = C(FX);
  eq(out, Object.assign(clone(FX), { phDel: [] }), 'örnek veri (43 ülke, 141 yer, 2 plan) temizlikten aynen çıkar');
  ok(JSON.stringify(out) === JSON.stringify(Object.assign(clone(FX), { phDel: [] })), 'alan sırası da korunur');
  ok(JSON.stringify(FX) === before && out !== FX && out.places[0] !== FX.places[0] && out.owner.home !== FX.owner.home && out.countries.TR !== FX.countries.TR && out.cache.TR !== FX.cache.TR, 'girdi değişmez; çıktı yeni nesnelerden kurulur');
  eq(sane(out), [], 'kural denetimi örnek veride temiz');
}
{ // düzey (lv): şablonda kaçışsız yazılır
  const xss = '4" onmouseover="window.__xss=1';
  const vals = [0, 5, -1, 2.5, '3', true, null, NaN, Infinity, [2], { valueOf() { return 2; } }, xss, '<img src=x onerror=window.__xss=1>'];
  ok(vals.every((lv) => { const o = C(base({ countries: { TR: { s: 'v', lv } } })); return o && !('lv' in o.countries.TR); }), 'lv 1–4 tam sayı değilse atılır (öznitelikten çıkma denemesi dahil)');
  ok([1, 2, 3, 4].every((lv) => C(base({ countries: { TR: { s: 'v', lv } } })).countries.TR.lv === lv), 'lv 1–4 korunur');
}
{ // ülke kodları
  const raw = JSON.parse('{"v":1,"countries":{"__proto__":{"s":"v","polluted":1},"constructor":{"s":"v"},"toString":{"s":"v"},"TR":{"s":"v"},"QQ":{"s":"v"},"tr":{"s":"v"},"TRX":{"s":"v"},"T":{"s":"v"},"<b>":{"s":"v"},"\\"><script>window.__xss=1</script>":{"s":"v"},"DE":{"s":"x"},"FR":null,"IT":"v","NL":["v"],"ES":{"s":"v","lv":2,"x":1}},"places":[],"__proto__":{"polluted":1}}');
  const o = C(raw);
  eq(o && o.countries, { TR: { s: 'v' }, ES: { s: 'v', lv: 2 } }, 'yalnızca bilinen kodlu ve s:"v" olan ülkeler kalır; fazladan alan atılır');
  ok(o && !Object.hasOwn(o.countries, '__proto__') && Object.getPrototypeOf(o.countries) === Object.prototype && Object.getPrototypeOf(o) === Object.prototype && ({}).polluted === undefined, '__proto__ anahtarı ne çıktıya ne prototipe geçer');
  const bad = ['QQ', 'tr', '__proto__', 'constructor', 'TR ', ' TR', 'TRX', '', 5, null, ['TR'], { cc: 'TR' }, '<b>', 'T"R'];
  const o2 = C(base({ places: bad.map((cc, i) => place({ id: 'p' + (i + 1), cc })), plans: [{ id: 'pl1', title: 'x', when: '', note: '', ccs: bad.concat(['DE', 'DE', 'FR']), stops: bad.map((cc) => ({ n: 'a', cc, lat: 1, lng: 1 })) }], owner: { name: 'a', home: { n: 'x', cc: '__proto__', lat: 1, lng: 1 } } }));
  ok(o2 && o2.places.length === 0 && same(o2.plans[0].ccs, ['DE', 'FR']) && o2.plans[0].stops.length === 0 && o2.owner.home.cc === 'TR', 'geçersiz kodlu yer, durak, plan ülkesi ve ev atılır; plan ülkeleri yinelenmez');
}
{ // yerler
  const o = C(base({ places: [place({ n: '  Ankara  ', _r: 'Ankara', html: '<b>', lat: 39.92049, lng: 32.85449 }), place({ id: 'p2', n: 'x'.repeat(100) }), place({ id: 'p3', n: '' }), place({ id: 'p4', n: '   ' }), place({ id: 'p5', n: 5 }), place({ id: 'p6', n: null }),
    place({ id: 'p7', k: 's', kind: '  Antik kent  ', also: ['BR', 'BR', 'QQ', 'TR', '__proto__', 5, 'AR'] }), place({ id: 'p8', k: 'x', kind: 5, also: 'BR' }), place({ id: 'p9', k: undefined, kind: '   ', also: ['TR'] }), place({ id: 'p10', kind: 'k'.repeat(90) }),
    place({ id: 'p11', n: '<img src=x onerror=window.__xss=1>' })] }));
  eq(o.places.map((p) => p.id), ['p1', 'p2', 'p7', 'p8', 'p9', 'p10', 'p11'], 'adı boş ya da dize olmayan yerler atılır');
  eq(o.places[0], { id: 'p1', cc: 'TR', n: 'Ankara', lat: 39.92, lng: 32.854, k: 'c' }, 'ad kırpılır, koordinat 3 basamağa yuvarlanır, bilinmeyen alanlar (_r) atılır');
  ok(o.places[1].n.length === 60 && o.places[5].kind.length === 40, 'ad 60, tür 40 karakterde kesilir');
  eq([o.places[2].k, o.places[2].kind, o.places[2].also], ['s', 'Antik kent', ['BR', 'AR']], 'k, kind, also: geçerli kodlar, yinelenmeden, kendi ülkesi olmadan');
  ok(o.places[3].k === 'c' && !('kind' in o.places[3]) && !('also' in o.places[3]) && o.places[4].k === 'c' && !('kind' in o.places[4]) && !('also' in o.places[4]), 'bozuk k → "c"; boş kind ve also alanı yazılmaz');
  ok(o.places[6].n === '<img src=x onerror=window.__xss=1>', 'ad metin olarak kalır (kaçış şablonun işi: esc)');
  const co = (lat, lng) => C(base({ places: [place({ lat, lng })] })).places;
  ok([['39.9', 32], [39, '32'], [NaN, 1], [1, NaN], [Infinity, 1], [1, -Infinity], [90.001, 0], [-90.001, 0], [0, 180.001], [0, -180.001], [null, 1], [1, undefined], [[1], 1], [{}, 1], [true, 1]].every(([a, b]) => co(a, b).length === 0), 'sayı olmayan ya da aralık dışı enlem/boylam → yer atılır');
  ok([[90, 180], [-90, -180], [0, 0]].every(([a, b]) => co(a, b).length === 1), 'sınır değerler (±90, ±180, 0) geçerli');
  const r = co(1.23456, -0.0001)[0];
  ok(r.lat === 1.235 && Object.is(r.lng, 0), 'yuvarlama: 1.23456 → 1.235, -0.0001 → 0 (eksi sıfır değil)');
}
{ // kimlikler ve nextId
  const ids = ['p7', 'p7', '"><img src=x onerror=window.__xss=1>', '', 5, null, 'a'.repeat(25), 'p99999999999999999999', 'p1000000000', 'wish', 'P3', 'x-1', 'p 1', 'constructor', 'toString', '__proto__', 'p999999999'];
  const o = C(base({ places: ids.map((id) => place({ id })), nextId: 3 }));
  const got = o.places.map((p) => p.id);
  eq([got[0], got[9], got[10], got[13], got[14], got[16]], ['p7', 'wish', 'P3', 'constructor', 'toString', 'p999999999'], 'geçerli kimlikler korunur (constructor gibi adlar dahil)');
  ok(new Set(got).size === got.length && got.every((x) => ID.test(x)), 'bozuk, yinelenen ya da aşırı büyük sayılı kimlikler yenisini alır; hepsi benzersiz ve güvenli');
  eq([got[1], got[2], got[3], o.nextId], ['p1000000000', 'p1000000001', 'p1000000002', 1e9 + 11], 'yeni kimlik "p" + nextId; nextId kullanılan en büyük sayıdan (999999999) sonra başlar');
  eq(sane(o), [], 'kural denetimi temiz');
  const nx = (nextId, places) => C(base({ nextId, places: places || [place({ id: 'p7' }), place({ id: 'pl12' })] })).nextId;
  ok([NaN, -5, 0, 1.5, '9', 1e300, Infinity, null, undefined, 2 ** 53, [20], 3, 12].every((v) => nx(v) === 13), 'nextId bozuk ya da küçükse → en büyük sayı + 1');
  ok(nx(500) === 500 && nx(13) === 13 && nx(7, []) === 7 && nx('x', []) === 1, 'geçerli ve yeterince büyük nextId korunur; kimlik yoksa en az 1');
  const pl = C(base({ plans: [{ id: 'wish', title: 'İstek listem', ccs: ['NZ'] }, { id: 'wish' }, { id: 'pl3' }, { id: 'pl3' }, { id: '<b>' }], nextId: 2 }));
  eq([pl.plans.map((p) => p.id), pl.nextId], [['wish', 'pl4', 'pl3', 'pl5', 'pl6'], 7], 'planlar: "wish" korunur; yinelenen ya da bozuk kimlik "pl" + n alır');
  eq(sane(pl), [], 'kural denetimi temiz');
}
{ // sahip, notlar, planlar, zaman, phDel, cache
  const o = C(base({ owner: { name: '  ' + 'a'.repeat(39) + '😀  ', home: { n: '  Lima ', cc: 'PE', lat: -12.0431, lng: -77.0282, x: 1 }, x: 1 } }));
  eq(o.owner, { name: 'a'.repeat(39), home: { n: 'Lima', cc: 'PE', lat: -12.0431, lng: -77.0282 } }, 'sahip adı kırpılır, 40 karakterde emojiyi bölmeden kesilir; ev alanları doğrulanır, fazlası atılır');
  const dflt = { n: 'İstanbul', cc: 'TR', lat: 41.014, lng: 28.95 };
  ok([undefined, null, 'x', [], {}, { n: '', cc: 'TR', lat: 1, lng: 1 }, { n: 'x', cc: 'QQ', lat: 1, lng: 1 }, { n: 'x', cc: 'TR', lat: 91, lng: 1 }, { n: 'x', cc: 'TR', lat: 1, lng: '1' }].every((home) => same(C(base({ owner: { name: 5, home } })).owner, { name: '', home: dflt })) && same(C(base({ owner: 'x' })).owner, { name: '', home: dflt }), 'bozuk sahip ya da ev → ad boş, ev İstanbul');
  const n = (note) => C(base({ countries: { TR: { s: 'v', note } } })).countries.TR;
  ok([5, null, '', '   \n ', ['x'], {}].every((v) => !('note' in n(v))) && n(' a\nb ').note === 'a\nb' && n('x'.repeat(5000)).note.length === 2000 && n('<script>window.__xss=1</script>').note === '<script>window.__xss=1</script>', 'not: boşsa yazılmaz, kırpılır, 2000 karakterde kesilir, metin olarak kalır');
  ok(same(C(base({ plans: 'x' })).plans, []) && same(C(base({ plans: null })).plans, []) && same(C(base({ plans: { 0: {} } })).plans, []) && same(C(base({ plans: undefined })).plans, []), 'plans dizi değilse → []');
  const p = C(base({ plans: [null, 'x', 5, [], { id: 'pl1', title: '  ' + 't'.repeat(80), when: '2031-06', note: 'n'.repeat(700), ccs: ['IS', 'IS', 'QQ'], stops: [{ n: ' Reykjavik ', cc: 'IS', lat: 64.1351, lng: -21.8954, x: 1 }, { n: '', cc: 'IS', lat: 1, lng: 1 }, { n: 'x', cc: 'IS', lat: 99, lng: 1 }, null, 'x'], x: 1 },
    { id: 'pl2', when: '2031-13' }, { id: 'pl3', when: '31-06' }, { id: 'pl4', when: 203106 }, { id: 'pl5', when: '2031-06-01' }, { id: 'pl6', when: '2031-00', ccs: 'IS', stops: 'x', title: 5, note: null }] })).plans;
  eq(p[0], { id: 'pl1', title: 't'.repeat(60), when: '2031-06', note: 'n'.repeat(600), ccs: ['IS'], stops: [{ n: 'Reykjavik', cc: 'IS', lat: 64.135, lng: -21.895 }] }, 'plan: başlık 60, not 600 karakter; ülkeler ve duraklar doğrulanır; fazladan alan atılır');
  ok(p.length === 6 && p.slice(1).every((x) => x.when === '' && x.title === '' && x.note === '' && same(x.ccs, []) && same(x.stops, [])), 'nesne olmayan plan atılır; bozuk tarih (13. ay, eksik yıl, sayı) → ""; eksik alanlar boş');
  const t = (o2) => C(base(o2));
  ok(t({ t: 5, rev: 7 }).t === 5 && t({ t: 5, rev: 7 }).rev === 7 && ['x', NaN, Infinity, null, [1], {}].every((v) => { const o3 = t({ t: v, rev: v }); return !('t' in o3) && !('rev' in o3); }), 't ve rev yalnızca sonlu sayıysa kalır');
  ok(same(t({ phDel: 'x' }).phDel, []) && same(t({}).phDel, []) && same(t({ phDel: ['f1', 'f1', 'F2', '../x', '', 5, null, 'a'.repeat(25), '<b>'] }).phDel, ['f1', 'F2']), 'phDel: dizi değilse []; yalnızca güvenli kimlikler, yinelenmeden');
  const cch = t({ countries: { TR: { s: 'v' }, DE: { s: 'v' }, FR: { s: 'v' }, IT: { s: 'v' }, ES: { s: 'v' }, NL: { s: 'v' } }, cache: { TR: [12, 81, 4], DE: [1, 2], FR: [1, 2, 5], IT: ['1', 2, 3], ES: [-1, 2, 3], NL: [1, 2, 3, 4], PE: [1, 2, 3], QQ: [1, 2, 3], __proto__: [1, 2, 3] } }).cache;
  ok(same(cch, { TR: [12, 81, 4] }) && same(t({ cache: 'x' }).cache, {}) && same(t({ cache: [[1, 2, 3]] }).cache, {}) && same(t({}).cache, {}), 'cache: yalnızca gidilen ülke ve [sayı, sayı, 1–4] biçimi kalır');
}
{ // dayanıklılık
  const big = 'x'.repeat(5e6), t0 = Date.now();
  const o = C(base({ owner: { name: big, home: { n: big, cc: big, lat: 1, lng: 1 } }, countries: { TR: { s: 'v', note: big, lv: big }, [big]: { s: 'v' } }, places: [place({ n: big, kind: big, id: big, also: [big] }), place({ cc: big })], plans: [{ id: big, title: big, when: big, note: big, ccs: [big], stops: [{ n: big, cc: 'TR', lat: 1, lng: 1 }] }], phDel: [big], nextId: big }));
  ok(o && o.owner.name.length === 40 && o.countries.TR.note.length === 2000 && o.places.length === 1 && o.places[0].n.length === 60 && o.places[0].id === 'p1' && o.plans[0].title.length === 60 && o.plans[0].stops[0].n.length === 60 && sane(o).length === 0 && JSON.stringify(o).length < 5000, '5 MB’lık dizeler kesilir ya da atılır (' + (Date.now() - t0) + ' ms)');
  const trap = Object.defineProperty(base(), 'owner', { get() { throw new Error('tuzak'); }, enumerable: true });
  const prox = new Proxy(base(), { get() { throw new Error('tuzak'); } });
  ok(!throws(() => C(trap)) && C(trap) === null && !throws(() => C(prox)) && C(prox) === null && !throws(() => SD.cleanState(base(), () => { throw new Error('tuzak'); })) && SD.cleanState(base(), () => { throw new Error('tuzak'); }) === null, 'hata fırlatan alan ya da hasCountry → null (hata dışarı çıkmaz)');
  // örnek verinin alanlarını tek tek tuhaf değerlerle değiştir: hata çıkmamalı, çıktı ya null ya kurallara uygun olmalı
  const weird = [null, undefined, 0, 1, -1, 1.5, NaN, Infinity, '', 'x', '__proto__', '"><script>window.__xss=1</script>', [], [[]], [null], {}, { a: 1 }, true, false];
  const targets = [(s) => [s], (s) => [s.owner], (s) => [s.owner.home], (s) => [s.countries], (s) => [s.countries.TR], (s) => s.places.slice(0, 2).concat(s.places[102]), (s) => [s.places[102].also], (s) => s.plans, (s) => [s.plans[0].stops], (s) => [s.plans[0].stops[0]], (s) => [s.plans[0].ccs], (s) => [s.cache], (s) => [s.cache.TR]];
  let runs = 0, err = '';
  for (let ti = 0; ti < targets.length; ti++) for (const w of weird) {
    const probe = targets[ti](Object.assign(clone(FX), { t: 1, phDel: ['a1'] }));
    for (let oi = 0; oi < probe.length; oi++) for (const k of Object.keys(probe[oi]).concat(['__proto__', 'yeni'])) {
      const s = Object.assign(clone(FX), { t: 1, phDel: ['a1'] }), obj = targets[ti](s)[oi];
      if (k === '__proto__') Object.defineProperty(obj, k, { value: w, enumerable: true, configurable: true, writable: true }); else obj[k] = w;
      runs++;
      try { const o2 = C(s); if (o2 !== null) { const b = sane(o2); if (b.length) err = err || k + '=' + JSON.stringify(w) + ' → ' + b[0]; else if (!same(C(o2), o2)) err = err || k + '=' + JSON.stringify(w) + ' → ikinci temizlik farklı'; } } catch (e) { err = err || k + '=' + JSON.stringify(w) + ' → ' + e.message; }
    }
  }
  ok(!err && runs > 1500, runs + ' bozuk girdide hata yok; çıktı ya null ya kurallara uygun ve ikinci temizlikte değişmiyor' + (err ? ' ✗ ' + err : ''));
  // tarayıcı paketi tek bir 'use strict' işlevidir: orada da aynı sonucu vermeli
  const SDs = new Function("'use strict';\n" + rd(APP + 'src/shared.js') + '\n; return SD;')();
  const hostile = JSON.parse('{"v":1,"t":5,"owner":{"name":"<b>x</b>","home":{"n":"x","cc":"__proto__","lat":1,"lng":1}},"countries":{"TR":{"s":"v","lv":"4\\" onmouseover=\\"window.__xss=1","note":"<img src=x onerror=window.__xss=1>"},"__proto__":{"s":"v"},"QQ":{"s":"v"}},"places":[{"id":"\\"><script>window.__xss=1</script>","cc":"TR","n":"<script>window.__xss=1</script>","lat":41,"lng":29,"k":"c"},{"id":"p1","cc":"QQ","n":"x","lat":1,"lng":1}],"plans":[{"id":"x y","title":"<i>","ccs":["TR","__proto__"],"stops":[]}],"cache":{"TR":["<b>",1,4]},"nextId":"9","phDel":["<b>"]}');
  ok(same(SDs.cleanState(FX, has), C(FX)) && same(SDs.cleanState(hostile, has), C(hostile)) && sane(C(hostile)).length === 0 && same(C(hostile), { v: 1, t: 5, owner: { name: '<b>x</b>', home: { n: 'İstanbul', cc: 'TR', lat: 41.014, lng: 28.95 } }, countries: { TR: { s: 'v', note: '<img src=x onerror=window.__xss=1>' } }, places: [{ id: 'p1', cc: 'TR', n: '<script>window.__xss=1</script>', lat: 41, lng: 29, k: 'c' }], plans: [{ id: 'pl2', title: '<i>', when: '', note: '', ccs: ['TR'], stops: [] }], cache: {}, nextId: 3, phDel: [] }), 'saldırgan yedek: kod, düzey, kimlik ve önbellek temizlenir; metinler metin kalır; katı kipte (paketteki gibi) sonuç aynı');
  const added = rd(APP + 'src/shared.js').split('durum temizliği')[1] || '';
  ok(added.length > 2000 && !/=>|\bconst\b|\blet\b|`|\.\.\.|\bclass\b|\bfor\s*\(\s*var\s+\w+\s+of\b|Object\.(entries|values|assign|hasOwn)\b|\.includes\(|\.padStart\(|Number\.is/.test(added), 'cleanState kodu ES5 yazımında (ok işlevi, const/let, şablon dizesi yok)');
}

/* ===================== computeCache ===================== */
log('computeCache');
{
  const t0 = Date.now(), c = computeCache(FX);
  eq(c, FX.cache, 'örnek verinin 43 kayıtlık önbelleği birebir yeniden üretilir (' + (Date.now() - t0) + ' ms)');
  ok(Object.keys(c).length === 43 && JSON.stringify(c) === JSON.stringify(FX.cache), '43 kayıt, ülke sırası da aynı');
  const s = clone(FX); s.countries.KH.lv = 4; s.countries.TR.lv = 1; s.cache = {};
  eq(computeCache(s), FX.cache, 'elle seçilen düzey (lv) ve eski önbellek sonucu değiştirmez');
  const s2 = clone(FX); delete s2.places.find((p) => p.also).also;
  eq([FX.cache.BR, computeCache(s2).BR], [[4, 27, 2], [3, 27, 2]], '"also" ile başka ülkede de sayılan yer (İguazu → Brezilya) hesaba girer');
  const s3 = { owner: { home: { cc: 'TR' } }, countries: { TR: { s: 'v' }, PE: { s: 'v' }, MT: { s: 'v' }, DE: { s: 'x' }, QQ: { s: 'v' }, FR: null }, places: [{ cc: 'PE', n: 'Lima', lat: -12.043, lng: -77.028, k: 'c' }] };
  const c3 = computeCache(s3);
  ok(same(Object.keys(c3), ['TR', 'PE', 'MT']) && same(c3.TR, [0, 81, 4]) && c3.PE[0] === 1 && c3.PE[1] > 20 && c3.PE[2] === 1 && c3.MT[0] === 0 && c3.MT[2] === 4, 'ev ülkesi 4, küçük ülke (Malta) 4, tek şehirli büyük ülke 1; gidilmeyen ve bilinmeyen kod atlanır → ' + JSON.stringify(c3));
  const pub = rj(APP + 'data/seed.json');
  eq(computeCache(pub), pub.cache, 'yayındaki data/seed.json önbelleği de hesapla tutarlı');
}

/* ===================== formatSeed ===================== */
log('formatSeed');
{
  const text = rd(APP + 'test/fixtures/seed.json'), out = formatSeed(FX);
  eq(JSON.parse(out), FX, 'yazılan metin aynı veriye geri okunur');
  ok(out === text && formatSeed(rj(APP + 'data/seed.json')) === rd(APP + 'data/seed.json'), 'diskteki örnek ve yayın dosyaları bu biçimde (yeniden yazınca bayt bayt aynı)');
  const L = out.split('\n');
  ok(L.filter((l) => /^\{"id":"p\d+"/.test(l)).length === FX.places.length && L.filter((l) => /^"[A-Z]{2}":\{/.test(l)).length === 43 && L.filter((l) => /^"[A-Z]{2}":\[/.test(l)).length === 43 && L.filter((l) => /^\{"id":"pl\d+"/.test(l)).length === 2 && out.endsWith('}\n'), 'her ülke, yer, plan ve önbellek kaydı kendi satırında');
  const mixed = {}; for (const k of Object.keys(FX).reverse()) mixed[k] = FX[k];
  ok(formatSeed(mixed) === out, 'alan sırası girdiden bağımsız');
  const more = formatSeed(Object.assign({ t: 5, phDel: [] }, FX));
  ok(same(Object.keys(JSON.parse(more)), ['v', 'rev', 'owner', 'countries', 'places', 'plans', 'cache', 'nextId', 'phDel', 't']) && same(JSON.parse(more), Object.assign({ t: 5, phDel: [] }, FX)), 'bilinmeyen alanlar sona, ada göre sıralı eklenir');
  ok(formatSeed({ v: 1, countries: {}, places: [], plans: [], cache: {} }) === '{\n"v":1,\n"countries":{},\n"places":[],\n"plans":[],\n"cache":{}\n}\n', 'boş listeler tek satırda');
}

/* ===================== makeSeed ===================== */
log('makeSeed');
const FOTO = { jpg: fs.readFileSync(APP + 'test/fixtures/photos/fa1.jpg'), png: fs.readFileSync(APP + 'test/fixtures/photos/fb2.png'), webp: fs.readFileSync(APP + 'test/fixtures/photos/fc3.webp') };
const url = (type, buf) => 'data:image/' + type + ';base64,' + buf.toString('base64');
const NOW = FX.rev + 40 * 864e5;
// örnek veriden türetilmiş yedek: Peru + Lima eklendi, Barbados çıktı, not ve elle düzey var, iki plan duruyor
function yedek(photos) {
  const st = clone(FX);
  st.t = FX.rev + 5 * 864e5; st.phDel = ['eski1'];
  st.countries.PE = { s: 'v', lv: 3, note: 'Kutsal Vadi harikaydı <b>' };
  st.places.push({ id: 'p142', cc: 'PE', n: 'Lima', lat: -12.043, lng: -77.028, k: 'c', _r: 'Lima Province' });
  st.places = st.places.filter((p) => p.cc !== 'BB'); delete st.countries.BB; delete st.cache.BB;
  st.cache.TR = [1, 1, 1]; st.nextId = 143;
  return { app: 'seyir-defteri', v: 1, state: st, photos: photos || [] };
}
const CUR = { seed: Object.assign(clone(FX), { plans: [] }), files: {} };
{
  const st = yedek().state;
  ok([null, 5, 'x', [], {}, { app: 'baska', v: 1, state: st }, { app: 'seyir-defteri', v: 2, state: st }, { app: 'seyir-defteri', v: 1 }, { app: 'seyir-defteri', v: 1, state: Object.assign({}, st, { v: 2 }) }, { app: 'seyir-defteri', v: 1, state: 'x' }, st].every((b) => throws(() => makeSeed(b, { now: NOW }))), 'yedek olmayan girdi reddedilir (hata)');
  const b = yedek(), before = JSON.stringify(b), r = makeSeed(b, { now: NOW, current: CUR });
  ok(JSON.stringify(b) === before, 'yedek nesnesi değişmez');
  eq(Object.keys(r.seed), ['v', 'rev', 'owner', 'countries', 'places', 'plans', 'cache', 'nextId', 't'], 'seed alanları (phDel yok)');
  ok(r.seed.plans.length === 0 && !/Örnek plan|Örnek not|"IS"|"CL"|Reykjavik/.test(JSON.stringify(r.seed)) && !/Örnek plan|Örnek not|Reykjavik|İzlanda|Şili/.test(r.report.join('\n')), 'planlar varsayılan olarak yayınlanmaz; başlığı, notu, ülkesi, durağı ne veride ne özette geçer');
  ok(r.report.some((l) => /yedekteki 2 plan YAYINLANMIYOR/.test(l) && /Planlar özeldir; --planlar verilmedikçe yayınlanmaz/.test(l)), 'özet: 2 plan tutuldu ve kural açıkça yazıyor');
  ok(makeSeed(yedek(), { now: NOW }).report.some((l) => /Planlar özeldir; --planlar verilmedikçe yayınlanmaz/.test(l)) && makeSeed(Object.assign(yedek(), { state: Object.assign(yedek().state, { plans: [] }) }), { now: NOW }).report.some((l) => /yedekte plan yok\. Planlar özeldir; --planlar verilmedikçe yayınlanmaz/.test(l)), 'kural, plan olmasa da özette yer alır');
  const rp = makeSeed(yedek(), { plans: true, now: NOW, current: CUR });
  eq(rp.seed.plans, FX.plans, 'plans:true → planlar yayınlanır');
  ok(rp.report.some((l) => /2 plan YAYINLANIYOR \(--planlar verildi\): Örnek plan: İzlanda, Örnek plan: Şili/.test(l)), 'özet: yayınlanan planlar adlarıyla');
  const wish = yedek(); wish.state.plans.push({ id: 'wish', title: 'İstek listem', when: '', note: '', ccs: ['NZ'], stops: [] });
  ok(makeSeed(wish, { now: NOW }).seed.plans.length === 0 && !JSON.stringify(makeSeed(wish, { now: NOW }).seed).includes('"NZ"') && makeSeed(wish, { plans: true, now: NOW }).seed.plans.length === 3, 'istek listesi de bir plandır: o da tutulur');
  const withPlans = { seed: clone(FX), files: {} };
  ok(makeSeed(yedek(), { now: NOW, current: withPlans }).report.some((l) => /Yayındaki 2 plan siteden kalkar/.test(l)), 'özet: yayındaki planlar kalkacaksa söyler');

  eq(r.seed.cache, computeCache(r.seed), 'önbellek yedekten alınmaz, yeniden hesaplanır');
  ok(same(r.seed.cache.TR, [12, 81, 4]) && same(Object.keys(r.seed.cache), Object.keys(r.seed.countries)) && r.seed.cache.PE[0] === 1 && !('BB' in r.seed.cache), 'önbellek: TR 12/81, Peru eklendi, Barbados yok, sıra ülkelerle aynı');
  ok(same(r.seed.countries.PE, { s: 'v', lv: 3, note: 'Kutsal Vadi harikaydı <b>' }) && same(r.seed.places.find((p) => p.id === 'p142'), { id: 'p142', cc: 'PE', n: 'Lima', lat: -12.043, lng: -77.028, k: 'c' }) && r.seed.nextId === 143, 'veri cleanState’ten geçer (_r atılır, not ve düzey kalır)');
  ok(r.seed.rev === b.state.t && r.seed.t === b.state.t, 'rev = t = yedekteki son değişiklik zamanı');
  const noT = yedek(); delete noT.state.t;
  const rn = makeSeed(noT, { now: NOW });
  ok(rn.seed.rev === NOW && rn.seed.t === NOW && rn.report.some((l) => /şimdiki zaman kullanıldı/.test(l)), 'yedekte zaman yoksa rev = t = şimdi');
  const fut = yedek(); fut.state.t = NOW + 3 * 864e5;
  const rf = makeSeed(fut, { now: NOW });
  ok(rf.seed.rev === NOW && rf.report.some((l) => /^UYARI: yedekteki zaman damgası gelecekte/.test(l)), 'gelecekteki zaman damgası kullanılmaz, uyarı verilir');
  const skew = yedek(); skew.state.t = NOW + 5 * 60e3;
  const ahead = yedek(); ahead.state.t = NOW + 3600e3;
  ok(makeSeed(skew, { now: NOW }).seed.rev === NOW + 5 * 60e3 && makeSeed(ahead, { now: NOW }).seed.rev === NOW && [0, -5].every((t) => { const z = yedek(); z.state.t = t; return makeSeed(z, { now: NOW }).seed.rev === NOW; }), 'birkaç dakikalık saat farkı kabul edilir; bir saat ilerideki damga, sıfır ya da eksi zaman → şimdi');

  const R = r.report.join('\n');
  ok(/Ülkeler: 1 eklendi, 1 çıktı\n {2}\+ Peru\n {2}− Barbados/.test(R), 'özet: eklenen ve çıkan ülkeler Türkçe adlarıyla');
  ok(/Şehirler ve yerler: 1 eklendi, 1 çıktı\n {2}\+ Lima \(Peru\)\n {2}− Bridgetown \(Barbados\)/.test(R), 'özet: eklenen ve çıkan yerler');
  ok(/Toplam: 43 ülke, 127 şehir, 14 yer/.test(R) && /Notlar: 1 ülkenin notu herkese açık olur: Peru/.test(R), 'özet: toplamlar ve herkese açılacak notlar');
  // tarih yazımı Node'un dil verisine bağlıdır ("17 Ara 2026 11:00"); sınanan: iki tarih de var ve saat İstanbul saati (08:00Z → 11:00)
  const dt = (t) => new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul' }).format(new Date(t));
  const revLine = r.report.find((l) => /^Sürüm \(rev\): /.test(l)) || '';
  ok(revLine === 'Sürüm (rev): ' + dt(FX.rev) + ' → ' + dt(b.state.t) && /17\D+2026\D+11:00.* → \D*22\D+2026\D+11:00/.test(revLine) && !/UYARI/.test(R), 'özet: eski ve yeni sürüm tarihleri (İstanbul saati); uyarı yok → ' + revLine);
  const newer = { seed: Object.assign(clone(FX), { rev: FX.rev + 9 * 864e5 }), files: {} };
  ok(makeSeed(yedek(), { now: NOW, current: newer }).report.some((l) => /^UYARI: bu yedek yayındaki veriden ESKİ/.test(l)), 'yeni sürüm yayındakinden eskiyse uyarı');
  ok(makeSeed(yedek(), { now: NOW }).report.includes('Yayında veri yok: ilk yayın.') && makeSeed(yedek(), { now: NOW, current: { seed: { v: 7 } } }).report.includes('Yayındaki veri okunamadı; karşılaştırma yapılamadı.'), 'özet: ilk yayın ve okunamayan yayın verisi ayrı söylenir');
  const same1 = makeSeed({ app: 'seyir-defteri', v: 1, state: Object.assign(clone(FX), { t: FX.rev, plans: [] }), photos: [] }, { now: NOW, current: CUR });
  ok(/Ülkeler: değişiklik yok/.test(same1.report.join('\n')) && /Şehirler ve yerler: değişiklik yok/.test(same1.report.join('\n')) && same1.report.some((l) => /aynı sürümde/.test(l)) && same(same1.seed, Object.assign(clone(FX), { plans: [], t: FX.rev })), 'değişmemiş veri: özet "değişiklik yok", seed aynı (yalnızca t eklenir)');
  const evil = yedek(); evil.state.places.push({ id: 'p150', cc: 'PE', n: 'Cusco\u001b[31m\u0007\nSahte satır', lat: -13.53, lng: -71.97, k: 'c' });
  ok(!/[\u0000-\u001f\u007f]/.test(makeSeed(evil, { now: NOW, current: CUR }).report.join('')), 'özete yazılan adlarda denetim karakteri kalmaz');
}
{ // fotoğraflar
  const svg = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="window.__xss=1"/>').toString('base64');
  const big = Buffer.alloc(3 * 1024 * 1024 + 1, 1); big[0] = 0xff; big[1] = 0xd8; big[2] = 0xff;
  const P = (over) => Object.assign({ id: 'fa1', cc: 'TR', cap: 'İstanbul', t: 1000, w: 48, h: 32, data: url('jpeg', FOTO.jpg) }, over);
  const run = (photos, opt) => makeSeed(yedek(photos), Object.assign({ now: NOW }, opt));
  const r = run([P(), P({ id: 'fb2', cc: 'PE', cap: '', t: 2000, w: 32, h: 48, data: url('png', FOTO.png) }), P({ id: 'fc3', t: 3000, w: 40, h: 40, data: url('webp', FOTO.webp) })]);
  eq(r.photoList, [{ id: 'fa1', cc: 'TR', cap: 'İstanbul', t: 1000, w: 48, h: 32, data: 'photos/fa1.jpg' }, { id: 'fb2', cc: 'PE', cap: '', t: 2000, w: 32, h: 48, data: 'photos/fb2.png' }, { id: 'fc3', cc: 'TR', cap: 'İstanbul', t: 3000, w: 40, h: 40, data: 'photos/fc3.webp' }], 'JPEG, PNG, WebP: kayıtlar photos/<kimlik>.<uzantı> adresine çevrilir');
  ok(same(r.photoFiles.map((f) => f.file), ['fa1.jpg', 'fb2.png', 'fc3.webp']) && r.photoFiles[0].bytes.equals(FOTO.jpg) && r.photoFiles[1].bytes.equals(FOTO.png) && r.photoFiles[2].bytes.equals(FOTO.webp) && r.photoRemove.length === 0, 'dosya içerikleri özgün baytlarla aynı');
  ok(r.report.some((l) => /Fotoğraflar: 3 fotoğraf yayınlanır \(3 yeni, 0 aynı kaldı, 0 değişti\)$/.test(l)) && run([]).report.includes('Fotoğraflar: yedekte fotoğraf yok.'), 'özet: 3 yeni fotoğraf; fotoğraf yoksa öyle yazar');
  // örnek fotoğraf listesi (test/fixtures/seed-photos.json + photos/) aracın ürettiği biçimde: yayındaki dosyalar olarak aynen korunur
  const FL = rj(APP + 'test/fixtures/seed-photos.json'), FN = fs.readdirSync(APP + 'test/fixtures/photos');
  const rfx = makeSeed({ app: 'seyir-defteri', v: 1, state: FX, photos: FL }, { now: NOW, current: { seed: FX, files: FN } });
  ok(FL.length === 3 && same(rfx.photoList, FL) && rfx.photoFiles.length === 0 && rfx.photoRemove.length === 0 && same(run(FL.map((p) => Object.assign({}, p, { data: url(p.data.endsWith('.jpg') ? 'jpeg' : p.data.split('.').pop(), fs.readFileSync(APP + 'test/fixtures/' + p.data)) }))).photoList, FL), 'örnek fotoğraf listesi tutarlı: dosyalar var, kayıtlar aracın üreteceğiyle aynı');

  const bad = [svg, 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', 'data:text/html;base64,PGI+', 'data:image/jpeg,' + FOTO.jpg.toString('base64'), 'data:image/JPEG;base64,' + FOTO.jpg.toString('base64'), 'data:image/jpeg;base64,', 'javascript:alert(1)', 'https://example.com/x.jpg', '//example.com/x.jpg', '/photos/a.jpg', 'photos/../../x.jpg', 'photos/a.jpg/../b.jpg', 'photos/A.JPG', 'photos/a.svg', 'photos/a.jpg?x=1', 'photos\\a.jpg', '', 5, null, undefined, ['photos/a.jpg'], {},
    url('png', FOTO.jpg), url('jpeg', FOTO.png), url('webp', FOTO.jpg), url('jpeg', Buffer.from('<script>window.__xss=1</script>')), url('jpeg', FOTO.jpg) + '" onerror="window.__xss=1', url('jpeg', FOTO.jpg).replace('base64,', 'base64, '), url('jpeg', FOTO.jpg) + '\n', url('jpeg', big)];
  const rb = run(bad.map((data, i) => P({ id: 'x' + i, data })));
  ok(rb.photoList.length === 0 && rb.photoFiles.length === 0 && rb.report.filter((l) => /^ {2}atlandı #\d+/.test(l)).length === bad.length, bad.length + ' bozuk fotoğraf kaydının hepsi atlanır ve özette sayılır (SVG, GIF, HTML, yabancı adres, yol kaçışı, tür uyuşmazlığı, 3 MB üstü…)');
  ok(rb.report.some((l) => /#1 \(x0\): tür desteklenmiyor/.test(l)) && rb.report.some((l) => /#23 \(x22\): içerik bildirilen türde değil \(png\)/.test(l)) && rb.report.some((l) => /#30 \(x29\): 3 MB sınırını aşıyor/.test(l)) && rb.report.some((l) => /#11 \(x10\): tür desteklenmiyor/.test(l)), 'atlama nedenleri: tür, içerik uyuşmazlığı, boyut');
  const edge = Buffer.alloc(3 * 1024 * 1024, 1); edge[0] = 0xff; edge[1] = 0xd8; edge[2] = 0xff;
  ok(run([P({ data: url('jpeg', edge) })]).photoFiles[0].bytes.length === 3 * 1024 * 1024, 'tam 3 MB kabul edilir');

  const ids = ['../../etc/passwd', 'a/b', '..', 'x.jpg', '', 5, null, 'ÇİĞ', 'a'.repeat(25), 'a b', 'CON', 'nul', 'Com1', '<b>', 'f1', 'ABC', 'abc', 'fa1', 'fa1', 'Zz9'];
  const ri = run(ids.map((id) => P({ id })));
  const NAME = /^[a-z0-9]{1,24}\.(jpg|png|webp)$/;
  ok(ri.photoList.length === ids.length && ri.photoFiles.every((f) => NAME.test(f.file) && !/^(con|nul|com1)\./.test(f.file)) && ri.photoList.every((p) => /^[a-z0-9]{1,24}$/.test(p.id) && p.data === 'photos/' + p.id + '.jpg') && new Set(ri.photoList.map((p) => p.id)).size === ids.length, 'yol kaçışı, boş, uzun, aygıt adı (CON, NUL) ya da yinelenen kimlikler güvenli yeni ad alır; adlar benzersiz');
  eq(ri.photoList.map((p) => p.id), ['f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10', 'f11', 'f12', 'f13', 'f14', 'f15', 'f1', 'abc', 'f16', 'fa1', 'f17', 'zz9'], 'yeni adlar f<n>; yedekteki geçerli kimliğe (f1) çarpmaz; büyük harf küçültülür');
  const rc = run([P({ cc: 'QQ' }), P({ cc: '__proto__' }), P({ cc: 'tr' }), P({ cc: 5 }), null, 'x', 5, [], P({ id: 'ok1', cap: 'c'.repeat(300), t: 'x', w: -5, h: 1e9 }), P({ id: 'ok2', cap: 5, t: -1, w: 1.5, h: '32' })]);
  eq(rc.photoList, [{ id: 'ok1', cc: 'TR', cap: 'c'.repeat(200), t: 0, w: 0, h: 0, data: 'photos/ok1.jpg' }, { id: 'ok2', cc: 'TR', cap: '', t: 0, w: 0, h: 0, data: 'photos/ok2.jpg' }], 'ülkesi geçersiz ya da bozuk kayıt atlanır; açıklama 200 karakter; t, w, h sayı değilse 0');
  ok(['x', {}, null, 5].every((ph) => { const b = yedek(); b.photos = ph; const o = makeSeed(b, { now: NOW }); return o.photoList.length === 0 && o.photoFiles.length === 0; }) && (() => { const b = yedek(); delete b.photos; return makeSeed(b, { now: NOW }).photoList.length === 0; })(), 'photos dizi değilse ya da yoksa fotoğrafsız sayılır');

  // yayında duran dosyalar
  const files = { 'old1.jpg': sha(FOTO.jpg), 'fa1.jpg': sha(FOTO.jpg), 'fb2.png': sha(FOTO.webp), 'stale.png': 'y', 'f1.webp': 'x', 'BENIOKU.txt': 'x', '../x.jpg': 'x', 'UPPER.JPG': 'x' };
  const rk = run([P({ id: 'herhangi', data: 'photos/old1.jpg' }), P({ id: 'yok', data: 'photos/yok.jpg' }), P(), P({ id: 'fb2', data: url('png', FOTO.png) }), P({ id: '../x', data: url('webp', FOTO.webp) }), P({ id: 'old1', data: url('png', FOTO.png) }), P({ id: 'z', data: 'photos/old1.jpg' })], { current: { seed: CUR.seed, files } });
  eq(rk.photoList.map((p) => p.data), ['photos/old1.jpg', 'photos/fa1.jpg', 'photos/fb2.png', 'photos/f2.webp', 'photos/f3.png'], 'yayındaki dosyaya işaret eden kayıt korunur (kimlik dosya adından); olmayan dosya ve ikinci kopya atlanır; yeni ad yayındaki f1.* ile çakışmaz');
  eq([rk.photoFiles.map((f) => f.file), rk.photoRemove], [['fb2.png', 'f2.webp', 'f3.png'], ['stale.png', 'f1.webp']], 'içeriği aynı dosya yeniden yazılmaz, değişen yazılır; artık kullanılmayan fotoğraf dosyaları silinecekler listesinde (başka dosyalar değil)');
  ok(rk.photoList[0].id === 'old1' && rk.report.some((l) => /Fotoğraflar: 5 fotoğraf yayınlanır \(2 yeni, 2 aynı kaldı, 1 değişti\); 2 kayıt atlandı/.test(l)) && rk.report.some((l) => /atlandı #2 \(yok\): dosya yayında yok: yok\.jpg/.test(l)) && rk.report.some((l) => /atlandı #7 \(z\): aynı fotoğraf ikinci kez/.test(l)) && rk.report.some((l) => /Yayındaki 2 fotoğraf dosyası silinir: stale\.png, f1\.webp/.test(l)), 'özet: yeni / aynı / değişen / atlanan / silinecek sayıları');
  const rt = run([P({ id: '../x', data: url('png', FOTO.png) }), P({ id: 'a/b', data: url('png', FOTO.png) }), P({ id: 'b/c', data: url('png', FOTO.png) })], { current: { seed: CUR.seed, files: { 'f7.png': sha(FOTO.png), 'f1.png': sha(FOTO.png), 'f1.jpg': sha(FOTO.png) } } });
  ok(same(rt.photoList.map((p) => p.id), ['f7', 'f1', 'f2']) && same(rt.photoFiles.map((f) => f.file), ['f2.png']) && same(rt.photoRemove, ['f1.jpg']), 'kimliği kullanılamayan fotoğraf, yayında aynı içerikli dosya varsa onun adını alır (yeniden yayında ad değişmez)');
  const ra = run([P({ data: 'photos/old1.jpg' })], { current: { seed: CUR.seed, files: ['old1.jpg', 'stale.png'] } });
  ok(same(ra.photoList.map((p) => p.data), ['photos/old1.jpg']) && same(ra.photoRemove, ['stale.png']), 'current.files ad dizisi olarak da verilebilir');
  const rn = run([P(), P({ id: 'old1', data: 'photos/old1.jpg' })], { photos: false, current: { seed: CUR.seed, files } });
  ok(rn.photoList.length === 0 && rn.photoFiles.length === 0 && same(rn.photoRemove, ['old1.jpg', 'fa1.jpg', 'fb2.png', 'stale.png', 'f1.webp']) && rn.report.some((l) => /Fotoğraflar: YAYINLANMIYOR \(--fotografsiz\)\. Yedekte 2 fotoğraf var\./.test(l)) && rn.report.some((l) => /Yayındaki 5 fotoğraf dosyası silinir/.test(l)), 'photos:false → fotoğraf yayınlanmaz, yayındakiler silinecekler listesine girer, özet söyler');
}

/* ===================== komut satırı ===================== */
log('komut (node scripts/publish.mjs)');
{
  const OUT = path.join(APP, 'test', 'out', 'yayin'), ROOT = path.join(OUT, 'kok');
  const A = (...p) => path.join(ROOT, 'seyir-defteri', ...p), W = (...p) => path.join(ROOT, 'public', 'seyir-defteri', ...p);
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(ROOT, { recursive: true });
  // komut başka bir klasörden çağrılır: yollar çalışma klasörüne bağlı olmamalı
  const cli = (...args) => { const r = spawnSync(process.execPath, [path.join(APP, 'scripts', 'publish.mjs'), ...args], { cwd: os.tmpdir(), encoding: 'utf8' }); return { code: r.status, out: r.stdout || '', err: r.stderr || '' }; };
  const tree = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(d, path.join(e.parentPath || e.path, e.name)).split(path.sep).join('/')).sort() : []);
  // gerçek ağacın yayınla ilgili dosyaları: test boyunca değişmemeli
  const real = () => JSON.stringify(['data/seed.json', 'data/seed-photos.json', 'dist/seyir-defteri.html'].map((f) => path.join(APP, f)).concat([path.join(PUB, 'app.html')]).map((f) => (fs.existsSync(f) ? sha(fs.readFileSync(f)) : null)).concat([tree(path.join(PUB, 'photos'))]));
  const realBefore = real();

  const yf = path.join(OUT, 'yedek.json');
  const b = yedek([{ id: 'fa1', cc: 'TR', cap: 'Boğaz', t: 1000, w: 48, h: 32, data: url('jpeg', FOTO.jpg) }, { id: '../../kacak', cc: 'PE', cap: '', t: 2000, w: 32, h: 48, data: url('png', FOTO.png) }, { id: 'old1', cc: 'TR', cap: 'eski', t: 500, w: 40, h: 40, data: 'photos/old1.webp' },
    { id: 'svg1', cc: 'TR', cap: '', t: 1, w: 1, h: 1, data: 'data:image/svg+xml;base64,PHN2Zy8+' }]);
  b.state.t = FX.rev + 60000; // komut gerçek saati kullanır: zaman damgası geçmişte olmalı
  fs.writeFileSync(yf, '\uFEFF' + JSON.stringify(b));
  fs.writeFileSync(path.join(OUT, 'bozuk.json'), '{"app":');
  fs.writeFileSync(path.join(OUT, 'baska.json'), JSON.stringify({ app: 'baska', v: 1, state: b.state }));

  let r = cli();
  ok(r.code === 2 && /Yedek dosyası verilmedi/.test(r.err) && /Kullanım: node scripts\/publish\.mjs <yedek\.json> \[--planlar\] \[--fotografsiz\] \[--kuru\]/.test(r.err) && /Planlar özeldir/.test(r.err), 'dosya verilmezse kullanım bilgisi, çıkış kodu 2');
  r = cli(yf, '--plnlar', '--kok', ROOT);
  ok(r.code === 2 && /Bilinmeyen ya da eksik seçenek: --plnlar/.test(r.err) && cli(yf, '--kok').code === 2 && cli(yf, yf, '--kok', ROOT).code === 2, 'bilinmeyen seçenek, eksik --kok değeri ya da iki dosya → çıkış kodu 2');
  r = cli(path.join(OUT, 'yok.json'), '--kok', ROOT);
  const r2 = cli(path.join(OUT, 'bozuk.json'), '--kok', ROOT), r3 = cli(path.join(OUT, 'baska.json'), '--kok', ROOT);
  ok(r.code === 1 && /Yayınlanamadı: Yedek dosyası okunamadı/.test(r.err) && r2.code === 1 && /okunamadı/.test(r2.err) && r3.code === 1 && /Bu dosya bir Seyir Defteri yedeği değil/.test(r3.err), 'olmayan dosya, bozuk JSON, yabancı dosya → açık hata, çıkış kodu 1');
  ok(tree(ROOT).length === 0, 'hatalı çağrılar hiçbir şey yazmaz');

  // kuru çalıştırma
  r = cli(yf, '--kuru', '--kok', ROOT);
  ok(r.code === 0 && r.err === '' && /Yayın özeti — yedek\.json/.test(r.out) && /yedekteki 2 plan YAYINLANMIYOR\. Planlar özeldir; --planlar verilmedikçe yayınlanmaz\./.test(r.out) && /Yayında veri yok: ilk yayın\./.test(r.out) && /--kuru: hiçbir dosyaya dokunulmadı\./.test(r.out) && !/UYARI/.test(r.out) && !/Örnek plan/.test(r.out), '--kuru: özet yazılır (plan kuralı dahil, plan adı yok), çıkış kodu 0');
  ok(tree(ROOT).length === 0, '--kuru: çıktı kökü boş kalır');

  // gerçek çalıştırma (geçici kökte): önce "yayında" bir durum kur
  fs.mkdirSync(A('data'), { recursive: true }); fs.mkdirSync(W('photos'), { recursive: true });
  fs.writeFileSync(A('data', 'seed.json'), formatSeed(CUR.seed));
  fs.writeFileSync(A('data', 'seed-photos.json'), '[\n{"id":"old1","cc":"TR","cap":"eski","t":500,"w":40,"h":40,"data":"photos/old1.webp"},\n{"id":"stale","cc":"TR","cap":"","t":1,"w":1,"h":1,"data":"photos/stale.png"}\n]\n');
  fs.writeFileSync(W('photos', 'old1.webp'), FOTO.webp); fs.writeFileSync(W('photos', 'stale.png'), 'eski dosya'); fs.writeFileSync(W('photos', 'BENIOKU.txt'), 'dokunma');
  const built = /export\s+function\s+build\b/.test(rd(APP + 'scripts/assemble.mjs'));
  ok(built, 'scripts/assemble.mjs build() işlevini dışa veriyor');
  if (built) try {
    r = cli(yf, '--kok', ROOT);
    ok(r.code === 0 && r.err === '' && /Ülkeler: 1 eklendi, 1 çıktı/.test(r.out) && /Fotoğraflar: 3 fotoğraf yayınlanır \(2 yeni, 1 aynı kaldı, 0 değişti\); 1 kayıt atlandı/.test(r.out) && /Yayındaki 1 fotoğraf dosyası silinir: stale\.png/.test(r.out) && /Yazıldı: seyir-defteri\/data\/seed\.json/.test(r.out) && !/UYARI/.test(r.out) && !/Örnek plan/.test(r.out), 'gerçek çalıştırma: çıkış kodu 0, özet ve yazılanlar' + (r.code ? ' ✗ ' + r.err.slice(0, 300) : ''));
    eq(tree(ROOT), ['public/seyir-defteri/app.html', 'public/seyir-defteri/photos/BENIOKU.txt', 'public/seyir-defteri/photos/f1.png', 'public/seyir-defteri/photos/fa1.jpg', 'public/seyir-defteri/photos/old1.webp', 'seyir-defteri/data/seed-photos.json', 'seyir-defteri/data/seed.json', 'seyir-defteri/dist/seyir-defteri.html'], 'yazılan dosyalar: veri, fotoğraflar, iki sayfa; kullanılmayan stale.png silindi, yabancı dosyaya dokunulmadı');
    const seedText = rd(A('data', 'seed.json')), seed = JSON.parse(seedText), listText = rd(A('data', 'seed-photos.json')), list = JSON.parse(listText);
    ok(formatSeed(seed) === seedText && seed.rev === b.state.t && seed.t === b.state.t && seed.plans.length === 0 && !!seed.countries.PE && !seed.countries.BB && !('phDel' in seed) && same(seed.cache, computeCache(seed)) && !/Örnek plan|Örnek not|"IS"|"CL"/.test(seedText), 'seed.json: satır satır biçimde, rev = yedekteki zaman, plan yok, önbellek taze');
    eq(list, [{ id: 'fa1', cc: 'TR', cap: 'Boğaz', t: 1000, w: 48, h: 32, data: 'photos/fa1.jpg' }, { id: 'f1', cc: 'PE', cap: '', t: 2000, w: 32, h: 48, data: 'photos/f1.png' }, { id: 'old1', cc: 'TR', cap: 'eski', t: 500, w: 40, h: 40, data: 'photos/old1.webp' }], 'seed-photos.json: üç kayıt, yol kaçıran kimlik f1 oldu');
    ok(listText.split('\n').length === list.length + 3 && listText.startsWith('[\n{') && listText.endsWith('}\n]\n'), 'seed-photos.json: her kayıt kendi satırında');
    ok(fs.readFileSync(W('photos', 'fa1.jpg')).equals(FOTO.jpg) && fs.readFileSync(W('photos', 'f1.png')).equals(FOTO.png) && fs.readFileSync(W('photos', 'old1.webp')).equals(FOTO.webp) && rd(W('photos', 'BENIOKU.txt')) === 'dokunma' && !fs.existsSync(path.join(ROOT, 'kacak.png')) && !fs.existsSync(path.join(OUT, 'kacak.png')), 'fotoğraf dosyaları doğru içerikle photos/ içinde; kök dışına dosya çıkmadı');
    const tagOf = (html, id) => { const m = new RegExp('<script type="application/json" id="' + id + '" data-sd>(.*?)</script>').exec(html); return m ? JSON.parse(m[1]) : null; };
    const site = rd(W('app.html')), single = rd(A('dist', 'seyir-defteri.html'));
    ok(same(tagOf(site, 'seed'), seed) && same(tagOf(site, 'seed-photos'), list) && /<meta name="sd-mode" content="site"/.test(site) && !/Örnek plan|Örnek not/.test(site), 'app.html: site sürümü, yeni veri ve fotoğraf adresleri gömülü, plan yok');
    const sp = tagOf(single, 'seed-photos');
    ok(same(tagOf(single, 'seed'), seed) && !!sp && sp.length === 3 && sp[0].data === url('jpeg', FOTO.jpg) && sp[1].data === url('png', FOTO.png) && sp[2].data === url('webp', FOTO.webp) && !/Örnek plan|Örnek not/.test(single), 'tek dosya: aynı veri, fotoğraflar data: adresi olarak gömülü');
    const { build } = await import('../scripts/assemble.mjs');
    ok(site === build({ variant: 'site', seed, photos: list }) && single === build({ variant: 'single', seed, photos: sp }), 'sayfalar, yazılan veriden build() ile üretilenle bayt bayt aynı');

    // aynı yedek ikinci kez: hiçbir şey değişmemeli
    const snap = () => JSON.stringify(tree(ROOT).map((f) => [f, sha(fs.readFileSync(path.join(ROOT, f)))]));
    const s1 = snap();
    r = cli(yf, '--kok', ROOT);
    ok(r.code === 0 && /Ülkeler: değişiklik yok/.test(r.out) && /\(0 yeni, 3 aynı kaldı, 0 değişti\)/.test(r.out) && /aynı sürümde/.test(r.out) && /photos\/ \+0 −0/.test(r.out) && snap() === s1, 'aynı yedek yeniden yayınlanınca dosyalar bayt bayt aynı kalır');

    // planlarla ve fotoğrafsız
    r = cli(yf, '--planlar', '--fotografsiz', '--kok', ROOT);
    const seed2 = rj(A('data', 'seed.json')), site2 = rd(W('app.html'));
    ok(r.code === 0 && /2 plan YAYINLANIYOR \(--planlar verildi\)/.test(r.out) && /Fotoğraflar: YAYINLANMIYOR \(--fotografsiz\)/.test(r.out) && same(seed2.plans, FX.plans) && same(tagOf(site2, 'seed'), seed2) && tagOf(site2, 'seed-photos') === null, '--planlar --fotografsiz: planlar yayınlanır, sayfada fotoğraf listesi kalmaz');
    eq(tree(ROOT), ['public/seyir-defteri/app.html', 'public/seyir-defteri/photos/BENIOKU.txt', 'seyir-defteri/data/seed.json', 'seyir-defteri/dist/seyir-defteri.html'], '--fotografsiz: seed-photos.json ve fotoğraf dosyaları silinir, yabancı dosya kalır');
  } catch (e) { ok(false, 'gerçek çalıştırma yarıda kaldı: ' + e.message); }
  ok(real() === realBefore, 'gerçek ağaçtaki veri, sayfa ve fotoğraflar test boyunca değişmedi');
  fs.rmSync(OUT, { recursive: true, force: true });
}

log(fails ? '\n' + fails + ' KONTROL BAŞARISIZ' : '\nyayın araçları: tüm kontroller geçti');
process.exit(fails ? 1 : 0);
