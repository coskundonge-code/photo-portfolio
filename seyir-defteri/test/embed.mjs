// Seyir Defteri — gömme köprüsünün testi, düz bir sarmalayıcı sayfayla (web sitesi gerekmez): node test/embed.mjs
// Kural: uygulama site sayfasının içindeyken (iframe data-sd-host) tarayıcı geçmişi ana sayfanındır; her bölüm
// değişimi ana sayfanın geçmişine kendi adresiyle bir kayıttır, çerçeve kendi geçmişine kayıt eklemez.
// Her şeyi kendi kurar: site sürümünü örnek veriyle üretir, boş bir kapıdan sanal bir ağaç sunar:
//   /seyir-defteri                        sarmalayıcı: 64 px sabit başlık + altını dolduran <iframe data-sd-host>
//   /seyir-defteri/app.html               site sürümü (örnek veri; plansız, fotoğrafsız → ziyaretçide üç sekme)
//   /seyir-defteri/{data,vendor,fonts}/…  → ../public/seyir-defteri/
//   /baska                                başka bir sayfa (bölümden çıkıp dönmek için)
//   /sabit                                çerçevenin adresi bölümle verilmiş sarmalayıcı (src="…app.html#karne")
//   /duz                                  data-sd-host'suz çerçeve (köprü devreye girmemeli)
// Çerçeve hep ana sayfanın içinden okunur (aynı köken): sayfa geri/ileri belleğinden dönünce de çalışsın diye.
// Chrome yolu: CHROME_PATH (yoksa /opt/pw-browsers/chromium). Hata varsa çıkış kodu 1.
import puppeteer from 'puppeteer-core';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { build } from '../scripts/assemble.mjs';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.resolve(APP, '../public/seyir-defteri');
const log = (...a) => console.log(...a);
let fails = 0, total = 0, skipped = 0;
const ok = (c, m) => { total++; if (!c) fails++; log((c ? '  ok   ' : '  FAIL ') + m); return !!c; };
const skip = (m) => { skipped++; log('  atla ' + m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* koşul sağlanana kadar bekler (sabit bekleme yerine); süre dolarsa false */
async function until(fn, ms = 10000) {
  const t0 = Date.now();
  for (;;) {
    let v = false;
    try { v = await fn(); } catch (e) { v = false; } // sayfa değişirken okuma düşebilir: yeniden dene
    if (v) return v;
    if (Date.now() - t0 > ms) return false;
    await sleep(20);
  }
}

/* ----- sanal ağaç ----- */
const fx = JSON.parse(fs.readFileSync(path.join(APP, 'test/fixtures/seed.json'), 'utf8'));
const SITE = build({ variant: 'site', seed: Object.assign({}, fx, { plans: [] }), photos: [] });
const wrap = (attr, src) => '<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sarmalayıcı</title><link rel="icon" href="data:,">' +
  '<style>html,body{margin:0;height:100%}header{position:fixed;top:0;left:0;right:0;height:64px;box-sizing:border-box;display:flex;align-items:center;gap:16px;padding:0 16px;background:#fff;border-bottom:1px solid #ddd;font:16px sans-serif}iframe{position:fixed;top:64px;left:0;width:100%;height:calc(100% - 64px);border:0}</style></head>' +
  '<body><header><b>SİTE</b><a href="/seyir-defteri">Seyir Defteri</a><a href="#ulkeler" id="l-ulkeler">#ulkeler</a><a href="/baska">Başka</a></header>' +
  '<iframe ' + attr + ' src="' + src + '" title="Seyir Defteri"></iframe></body></html>';
const PAGES = {
  '/seyir-defteri': wrap('data-sd-host', '/seyir-defteri/app.html'),
  '/seyir-defteri/app.html': SITE,
  '/sabit': wrap('data-sd-host', '/seyir-defteri/app.html#karne'),
  '/duz': wrap('data-baska', '/seyir-defteri/app.html'),
  '/baska': '<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>Başka</title><link rel="icon" href="data:,"></head><body><p>Başka sayfa</p><a href="/seyir-defteri">Seyir Defteri</a></body></html>',
};
const MIME = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
const srv = http.createServer((q, s) => {
  const p = decodeURIComponent(q.url.split('?')[0]);
  // "no-store" yok: sayfa geri/ileri belleğine (bfcache) girebilsin
  if (PAGES[p]) { s.writeHead(200, { 'content-type': MIME['.html'], 'cache-control': 'no-cache' }); s.end(PAGES[p]); return; }
  if (p === '/favicon.ico') { s.writeHead(204); s.end(); return; }
  // sitenin canlı veri adresi: "kurulmadı" yanıtı (uygulama gömülü veriyle sürer; canlı kayıt test/live.mjs'te sınanır)
  if (p === '/api/seyir-defteri' || p.startsWith('/api/seyir-defteri/')) { s.writeHead(q.method === 'GET' ? 200 : 503, { 'content-type': 'application/json', 'cache-control': 'no-store' }); s.end(q.method === 'GET' ? '{"rev":0,"data":null,"off":true}' : '{"error":"kurulmadi"}'); return; }
  const m = /^\/seyir-defteri\/((?:data|vendor|fonts)\/[A-Za-z0-9._-]+)$/.exec(p);
  const f = m ? path.join(PUB, m[1]) : '';
  if (!f || !fs.existsSync(f)) { s.writeHead(404, { 'content-type': MIME['.txt'] }); s.end('yok: ' + p); return; }
  s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' });
  fs.createReadStream(f).pipe(s);
}).listen(0, '127.0.0.1');
await new Promise((r) => srv.once('listening', r));
const base = 'http://127.0.0.1:' + srv.address().port;
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--disable-component-update', '--disable-background-networking'] });

/* ----- sayfa açma ve durum okuma ----- */
const DESKTOP = { width: 1280, height: 800, deviceScaleFactor: 1 };
const PHONE = { width: 390, height: 760, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
/* her belgede (ana sayfa ve çerçeve) en başta çalışır: belge kimliği + geçmiş çağrılarının ve olayların sayacı */
const INIT = (o) => {
  if (o.noNav) { try { delete window.navigation; } catch (e) { /* yok */ } }
  if (o.owner) { try { localStorage.setItem('adminAuth', 'true'); } catch (e) { /* yok */ } }
  window.__mark = Math.random();
  const c = (window.__say = { push: 0, replace: 0, hash: 0, pop: 0, show: [], len0: history.length });
  ['pushState', 'replaceState'].forEach((k) => { const f = History.prototype[k]; History.prototype[k] = function () { c[k === 'pushState' ? 'push' : 'replace']++; return f.apply(this, arguments); }; });
  addEventListener('hashchange', () => { c.hash++; });
  addEventListener('popstate', () => { c.pop++; });
  addEventListener('pageshow', (e) => { c.show.push(e.persisted); });
  /* bundan sonra takılan dinleyicilerin kaydı: uygulamanın ana sayfaya takıp söktüklerini saymak ve doğrudan çağırabilmek için */
  const reg = (window.__ears = { hashchange: [], currententrychange: [] });
  const hook = (target, type) => {
    if (!target) return;
    const add = target.addEventListener, rem = target.removeEventListener;
    target.addEventListener = function (t, f) { if (t === type && reg[type].indexOf(f) < 0) reg[type].push(f); return add.apply(this, arguments); };
    target.removeEventListener = function (t, f) { const i = t === type ? reg[type].indexOf(f) : -1; if (i >= 0) reg[type].splice(i, 1); return rem.apply(this, arguments); };
  };
  hook(window, 'hashchange');
  hook(window.navigation, 'currententrychange');
};
/* ana sayfada çalışır; çerçeveyi de oradan okur. self: uygulama çerçevesiz açılmış, kendisi okunur */
const READ = (self) => {
  const say = (w) => JSON.parse(JSON.stringify(w.__say || {}));
  const top = { url: location.href.slice(location.origin.length), hash: location.hash, len: history.length, mark: window.__mark, say: say(window), nav: typeof window.navigation === 'object' };
  let f = null;
  try {
    const el = self ? null : document.querySelector('iframe');
    const w = self ? window : el && el.contentWindow;
    const d = w && w.document, app = d && d.querySelector('#app');
    if (app) {
      const v = Array.from(d.querySelectorAll('section.view')).find((x) => !x.hidden);
      const t = d.querySelector('.tab[aria-current]'), dr = d.querySelector('#b-draft'), h = d.querySelector('#v-ulke:not([hidden]) h1'), n = d.querySelector('#t-c');
      f = { hash: w.location.hash, cls: app.className, view: v ? v.id.slice(2) : '', tab: t ? t.getAttribute('data-tab') : '', cc: h ? h.textContent : '', n: n ? n.textContent : '', editing: app.classList.contains('editing'), draft: !!dr && !dr.hidden, skin: d.documentElement.getAttribute('data-skin'), mark: w.__mark, say: say(w) };
    }
  } catch (e) { /* çerçeve o an okunamıyor */ }
  return { top, f };
};
async function open(url, o = {}) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(o.vp || DESKTOP);
  const rec = { errors: [], reqs: [] };
  page.on('console', (m) => { if (m.type() === 'error') rec.errors.push('konsol: ' + m.text()); });
  page.on('pageerror', (e) => rec.errors.push('sayfa hatası: ' + e.message));
  page.on('request', (r) => rec.reqs.push(r.url()));
  await page.evaluateOnNewDocument(INIT, { noNav: !!o.noNav, owner: !!o.owner });
  page.rec = rec; page.ctx = ctx;
  if (url) await page.goto(url.startsWith('file:') ? url : base + url, { waitUntil: 'load', timeout: 60000 });
  return page;
}
const shut = (page) => page.ctx.close();
async function state(page, self) {
  for (let i = 0; ; i++) {
    try { return await page.evaluate(READ, !!self); }
    catch (e) { if (i >= 100) throw e; await sleep(20); } // sayfa değişirken okuma düşebilir
  }
}
/* koşul sağlanana kadar durumu okur; sağlanmazsa son okunanı döndürür (çağıran "FAIL" yazar) */
async function settle(page, pred, self) {
  let s = null;
  await until(async () => { s = await state(page, self); return pred(s); });
  return s || (await state(page, self));
}
/* durum bir süre hiç değişmeyene kadar bekler (art arda gelen olaylar bitsin diye) */
async function quiet(page, ms = 300) {
  const t0 = Date.now();
  let last = '', since = Date.now();
  for (;;) {
    const s = await state(page), k = JSON.stringify(s);
    if (k !== last) { last = k; since = Date.now(); } else if (Date.now() - since >= ms) return s;
    if (Date.now() - t0 > 10000) return s;
    await sleep(25);
  }
}
const SEC = /^\/seyir-defteri(?:[?#]|$)/;
const viewOf = (hash) => (hash === '' || hash === '#harita' ? 'harita' : hash === '#ulkeler' || hash === '#karne' ? hash.slice(1) : /^#ulke-[a-z]{2}$/.test(hash) ? 'ulke' : null);
const up = (s) => !!s.f && /\bsite\b/.test(s.f.cls); // uygulama çerçevede açılmış
const agree = (s, hash, view) => up(s) && s.top.hash === hash && s.f.hash === hash && s.f.view === view;
const consistent = (s) => up(s) && s.f.hash === s.top.hash && (viewOf(s.top.hash) === null || viewOf(s.top.hash) === s.f.view);
const screen = (s) => s.top.url.split('#')[0] + ' ' + (s.f ? s.f.view + ' ' + s.f.cc : '-');
const brief = (s) => JSON.stringify({ adres: s.top.url, uzunluk: s.top.len, cerceve: s.f ? s.f.hash : null, gorunum: s.f ? s.f.view : null });
/* çerçevenin içindeki öğeye tıklar (ana sayfadan); öğe yoksa bunu hata sayar */
async function fclick(page, sel) {
  const hit = await page.evaluate((q) => { const el = document.querySelector('iframe').contentWindow.document.querySelector(q); if (!el) return false; el.click(); return true; }, sel);
  if (!hit) ok(false, 'tıklanacak öğe çerçevede yok: ' + sel);
  return hit;
}
const fhas = (page, sel) => until(() => page.evaluate((q) => !!document.querySelector('iframe').contentWindow.document.querySelector(q), sel));
const tab = (page, t) => fclick(page, '.tab[data-tab=' + t + ']');
const setHash = (page, h) => page.evaluate((x) => { location.hash = x; }, h);
/* Geri / İleri: bir şey değişene (adres ya da belge) ve çerçeve adresle aynı bölümü gösterene kadar bekler.
   live: basış boşa gitmedi (ekranda başka bir şey var) */
async function press(page, dir) {
  const a = await state(page);
  await page.evaluate((d) => { history[d](); }, dir).catch(() => {});
  let b = a;
  const moved = await until(async () => { b = await state(page); return b.top.url !== a.top.url || b.top.mark !== a.top.mark; });
  const calm = moved && await until(async () => { b = await state(page); return !SEC.test(b.top.url) || consistent(b); });
  return { a, b, moved: !!moved, live: !!calm && screen(a) !== screen(b) };
}
const clean = (page, what) => {
  const other = Array.from(new Set(page.rec.reqs.filter((u) => !u.startsWith(base + '/') && !u.startsWith('data:') && !u.startsWith('blob:'))));
  ok(page.rec.errors.length === 0 && other.length === 0, what + ': sayfa hatası yok, konsol hatası yok, başka sunucuya istek yok' + (page.rec.errors.length ? ' → ' + JSON.stringify(page.rec.errors) : '') + (other.length ? ' → ' + JSON.stringify(other) : ''));
};
/* uygulamanın ana sayfaya taktığı dinleyiciler: [window'da hashchange, window.navigation'da currententrychange] */
const ears = (page) => page.evaluate(() => [window.__ears.hashchange.length, window.__ears.currententrychange.length]);
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
/* aynı sayım tarayıcının kendi listesinden (DevTools); hashchange'te biri testin sayacıdır */
async function earsReal(page) {
  const cdp = await page.createCDPSession();
  const count = async (expr, type) => {
    const r = await cdp.send('Runtime.evaluate', { expression: expr });
    if (!r.result || !r.result.objectId) return 0;
    const l = await cdp.send('DOMDebugger.getEventListeners', { objectId: r.result.objectId });
    return l.listeners.filter((x) => x.type === type).length;
  };
  try { return [await count('window', 'hashchange'), await count('window.navigation', 'currententrychange')]; }
  finally { await cdp.detach().catch(() => {}); }
}

/* ===== 1. Temel akış: sekme, ülke, Geri ile bölümden çıkış, İleri ile dönüş ===== */
async function core(o, name) {
  log('--- temel akış (' + name + ')');
  const page = await open('/baska', o);
  await page.goto(base + '/seyir-defteri', { waitUntil: 'load' });
  const s0 = await settle(page, (s) => agree(s, '', 'harita'));
  ok(s0.top.url === '/seyir-defteri' && agree(s0, '', 'harita') && s0.f.cls === 'site visitor' && s0.f.tab === 'harita', 'tam yükleme: harita, adreste bölüm yok, ziyaretçi → ' + brief(s0) + ' ' + (s0.f ? s0.f.cls : ''));
  ok(s0.top.nav === !o.noNav, 'Navigation API bu koşuda ' + (o.noNav ? 'gizli' : 'var') + ' → ana sayfada ' + (s0.top.nav ? 'var' : 'yok'));
  await tab(page, 'karne');
  let s = await settle(page, (x) => agree(x, '#karne', 'karne'));
  ok(agree(s, '#karne', 'karne') && s.top.url === '/seyir-defteri#karne', 'Karne sekmesi: ana sayfanın adresi #karne, çerçeve de → ' + brief(s));
  ok(s.top.len === s0.top.len + 1 && s.top.say.push === s0.top.say.push + 1 && s.top.say.replace === s0.top.say.replace && s.f.say.push === 0,
    'kayıt ana sayfanın geçmişine eklendi (uzunluk +1, ana sayfada pushState +1, çerçevede 0) → uzunluk ' + s0.top.len + '→' + s.top.len + ', ana pushState ' + s.top.say.push + ', çerçeve pushState ' + s.f.say.push);
  const cc = await page.evaluate(() => { const b = document.querySelector('iframe').contentWindow.document.querySelector('#v-karne [data-act=country]'); if (!b) return ''; b.click(); return b.getAttribute('data-cc').toLowerCase(); });
  const s2 = await settle(page, (x) => agree(x, '#ulke-' + cc, 'ulke'));
  ok(!!cc && agree(s2, '#ulke-' + cc, 'ulke') && s2.top.len === s.top.len + 1, 'karneden ülke açıldı: #ulke-' + cc + ', uzunluk +1 → ' + brief(s2) + ' “' + (s2.f ? s2.f.cc : '') + '”');
  let p = await press(page, 'back');
  ok(p.live && agree(p.b, '#karne', 'karne'), 'Geri → Karne → ' + brief(p.b));
  p = await press(page, 'back');
  ok(p.live && agree(p.b, '', 'harita') && p.b.top.url === '/seyir-defteri', 'Geri → harita, adreste bölüm yok → ' + brief(p.b));
  ok(p.b.f.mark === s0.f.mark && p.b.top.len === s2.top.len, 'buraya kadar çerçeve hiç yeniden yüklenmedi, Geri geçmişi uzatmadı → uzunluk ' + p.b.top.len);
  clean(page, 'bölüm içinde');
  p = await press(page, 'back');
  ok(p.live && p.b.top.url === '/baska', 'Geri → bölümden çıkıldı → ' + p.b.top.url);
  p = await press(page, 'forward');
  ok(p.live && agree(p.b, '', 'harita') && p.b.top.url === '/seyir-defteri', 'İleri → bölüme dönüldü: harita → ' + brief(p.b) + (p.b.top.mark === s0.top.mark ? ' (sayfa bellekten geri geldi)' : ' (sayfa yeniden yüklendi)'));
  p = await press(page, 'forward');
  ok(p.live && agree(p.b, '#karne', 'karne'), 'İleri → Karne → ' + brief(p.b));
  p = await press(page, 'forward');
  ok(p.live && agree(p.b, '#ulke-' + cc, 'ulke') && p.b.top.len === s2.top.len, 'İleri → ülke sayfası; geçmiş uzamadı → ' + brief(p.b));
  /* ülke sayfasındaki geri düğmesi: son sekmeye döner, adres de izler */
  await fclick(page, '#v-ulke [data-act=back]');
  s = await settle(page, (x) => agree(x, '#karne', 'karne'));
  ok(agree(s, '#karne', 'karne') && s.top.len === s2.top.len + 1, 'ülke sayfasının geri düğmesi: son sekme (Karne), adres #karne, yeni kayıt → ' + brief(s));
  /* sekmeden az önce açılan ülke sayfasında geri oku geçmişte bir adım geri gider: yeni kayıt açmaz, İleri ülkeye döner
     (yoksa tarayıcının Geri tuşu liste ile ülke sayfası arasında gidip gelirdi) */
  const c3 = await page.evaluate(() => { const b = document.querySelector('iframe').contentWindow.document.querySelector('#v-karne [data-act=country]'); if (!b) return ''; b.click(); return b.getAttribute('data-cc').toLowerCase(); });
  const s3 = await settle(page, (x) => agree(x, '#ulke-' + c3, 'ulke'));
  await fclick(page, '#v-ulke [data-act=back]');
  const s4 = await settle(page, (x) => agree(x, '#karne', 'karne'));
  ok(!!c3 && agree(s4, '#karne', 'karne') && s4.top.len === s3.top.len && s4.top.say.push === s3.top.say.push, 'sekmeden açılan ülke sayfasında geri oku: Karne’ye bir adım geri, yeni kayıt yok → ' + brief(s4) + ', ana pushState ' + s3.top.say.push + '→' + s4.top.say.push);
  p = await press(page, 'forward');
  ok(p.live && agree(p.b, '#ulke-' + c3, 'ulke') && p.b.top.len === s3.top.len, 'İleri → aynı ülke sayfası (geri oku gerçekten geri gitmişti) → ' + brief(p.b));
  clean(page, 'temel akış');
  await shut(page);
}

/* ===== 2. Derin bağlantı, yenileme, yenilemeden sonra Geri; açılışta ana sayfa belirler ===== */
async function deep(o, name) {
  log('--- derin bağlantı ve yenileme (' + name + ')');
  let page = await open('/seyir-defteri#ulke-tr', o);
  const s0 = await settle(page, (s) => agree(s, '#ulke-tr', 'ulke'));
  ok(agree(s0, '#ulke-tr', 'ulke') && s0.f.cc === 'Türkiye' && s0.top.len === s0.top.say.len0 && s0.top.say.push === 0 && s0.top.say.replace === 0, '/seyir-defteri#ulke-tr → Türkiye sayfası, geçmişe dokunulmadı → ' + brief(s0) + ' “' + (s0.f ? s0.f.cc : '') + '”');
  await page.reload({ waitUntil: 'load' });
  let s = await settle(page, (x) => agree(x, '#ulke-tr', 'ulke') && x.top.mark !== s0.top.mark);
  ok(agree(s, '#ulke-tr', 'ulke') && s.f.cc === 'Türkiye' && s.top.len === s0.top.len, 'yenileme: aynı ülke sayfası, geçmiş uzamadı → ' + brief(s));
  await tab(page, 'karne');
  s = await settle(page, (x) => agree(x, '#karne', 'karne'));
  const m1 = s.top.mark;
  await page.reload({ waitUntil: 'load' });
  s = await settle(page, (x) => agree(x, '#karne', 'karne') && x.top.mark !== m1);
  ok(agree(s, '#karne', 'karne') && s.top.len === s0.top.len + 1, 'sekme değiştirip yenileme: ikisi de #karne → ' + brief(s));
  let p = await press(page, 'back');
  ok(p.live && agree(p.b, '#ulke-tr', 'ulke') && p.b.f.cc === 'Türkiye', 'yenilemeden sonra Geri boşa gitmiyor: ülke sayfası → ' + brief(p.b));
  p = await press(page, 'forward');
  ok(p.live && agree(p.b, '#karne', 'karne'), 'İleri → Karne → ' + brief(p.b));
  clean(page, 'derin bağlantı');
  await shut(page);

  /* çerçeve başka bir bölümle yüklenmiş olsa da açılışta ana sayfanın adresi geçerlidir */
  page = await open('/sabit', o);
  s = await settle(page, (x) => up(x) && x.f.view === 'harita' && x.f.hash === '');
  ok(s.top.url === '/sabit' && s.f.hash === '' && s.f.view === 'harita' && s.top.say.push === 0 && s.top.say.replace === 0 && s.f.say.push === 0, 'çerçeve …app.html#karne ile yüklendi, ana sayfada bölüm yok → harita; ana sayfanın adresine dokunulmadı → ' + brief(s));
  await tab(page, 'karne');
  s = await settle(page, (x) => agree(x, '#karne', 'karne'));
  ok(s.top.url === '/sabit#karne' && agree(s, '#karne', 'karne'), '… sekme: ana sayfanın kendi yolu korunur (/sabit#karne) → ' + brief(s));
  await page.goto(base + '/baska', { waitUntil: 'load' });
  await page.goto(base + '/sabit#ulkeler', { waitUntil: 'load' });
  s = await settle(page, (x) => agree(x, '#ulkeler', 'ulkeler'));
  ok(s.top.url === '/sabit#ulkeler' && agree(s, '#ulkeler', 'ulkeler'), 'çerçeve …app.html#karne ile yüklendi, ana sayfa #ulkeler → Ülkeler → ' + brief(s));
  clean(page, 'açılışta ana sayfa belirler');
  await shut(page);
}

/* ===== 3. Ana sayfanın adresi uygulamayı sürer; gizli sekme; tanınmayan bölüm; aynı bölüme Geri ===== */
async function drive(o, name) {
  log('--- ana sayfadan sürme (' + name + ')');
  const page = await open('/seyir-defteri', o);
  const s0 = await settle(page, (s) => agree(s, '', 'harita'));
  await setHash(page, 'karne');
  let s = await settle(page, (x) => agree(x, '#karne', 'karne'));
  ok(agree(s, '#karne', 'karne') && s.top.len === s0.top.len + 1 && s.top.say.push === 0 && s.top.say.replace === 0 && s.f.mark === s0.f.mark,
    'ana sayfada location.hash = "karne" → çerçeve Karne; ana sayfanın geçmişine uygulama dokunmadı → ' + brief(s));
  await page.click('#l-ulkeler');
  s = await settle(page, (x) => agree(x, '#ulkeler', 'ulkeler'));
  ok(agree(s, '#ulkeler', 'ulkeler') && s.top.len === s0.top.len + 2, 'sayfadaki #ulkeler bağlantısı → çerçeve Ülkeler → ' + brief(s));
  /* tanınmayan bölüm: görünüm aynı kalır, adres yazıldığı gibi durur, döngü olmaz */
  let before = s;
  await setHash(page, 'abc');
  await settle(page, (x) => up(x) && x.top.hash === '#abc' && x.f.hash === '#abc');
  let later = await quiet(page);
  ok(later.top.url === '/seyir-defteri#abc' && later.f.hash === '#abc' && later.f.view === 'ulkeler' && later.f.tab === 'ulkeler', 'tanınmayan bölüm #abc: görünüm değişmedi (Ülkeler), adres yazıldığı gibi → ' + brief(later));
  ok(later.top.len === before.top.len + 1 && later.top.say.push === 0 && later.top.say.replace === 0 && later.f.say.hash === before.f.say.hash + 1 && later.top.say.hash === before.top.say.hash + 1,
    '… döngü yok: çerçevede tek hashchange, ana sayfanın geçmişine yazı yok → çerçeve hashchange ' + before.f.say.hash + '→' + later.f.say.hash + ', ana ' + before.top.say.hash + '→' + later.top.say.hash);
  await setHash(page, 'ulke-zz');
  await settle(page, (x) => up(x) && x.f.hash === '#ulke-zz');
  s = await quiet(page);
  ok(s.top.url === '/seyir-defteri#ulke-zz' && s.f.hash === '#ulke-zz' && s.f.view === 'ulkeler' && s.top.say.replace === 0, 'olmayan ülke #ulke-zz: görünüm değişmedi, adres yazıldığı gibi → ' + brief(s));
  /* boşluk, %, Türkçe harf, < içeren bölüm: tarayıcı adresi kendince yazar; iki adres aynı yazımla eşitlenmeli, döngü olmamalı */
  before = s;
  await setHash(page, 'a b%ü<');
  await settle(page, (x) => up(x) && x.top.hash !== '#ulke-zz' && x.f.hash === x.top.hash);
  s = await quiet(page);
  ok(s.top.hash.length > 1 && s.f.hash === s.top.hash && s.f.view === 'ulkeler' && s.top.say.push === 0 && s.top.say.replace === 0 && s.f.say.hash === before.f.say.hash + 1 && s.top.say.hash === before.top.say.hash + 1,
    'garip yazılmış bölüm (boşluk, %, ü, <): iki adres aynı, görünüm değişmedi, tek hashchange → ana ' + s.top.hash + ' çerçeve ' + (s.f ? s.f.hash : '-'));
  await tab(page, 'karne');
  s = await settle(page, (x) => agree(x, '#karne', 'karne'));
  ok(agree(s, '#karne', 'karne'), 'tanınmayan bölümden sonra sekme yine çalışıyor → ' + brief(s));
  /* ziyaretçide gizli sekme (#album): harita; iki adres de #harita olur, yazılan kaydın üstüne (yeni kayıt yok) */
  before = s;
  await setHash(page, 'album');
  s = await settle(page, (x) => agree(x, '#harita', 'harita'));
  ok(agree(s, '#harita', 'harita') && s.top.len === before.top.len + 1 && s.top.say.push === before.top.say.push && s.top.say.replace === before.top.say.replace + 1,
    'gizli sekme #album → harita, iki adres de #harita (replaceState, yeni kayıt yok) → ' + brief(s));
  /* gösterilen sekmeye basmak: aynı bölüm, kayıt yok */
  await tab(page, 'harita');
  later = await quiet(page);
  ok(agree(later, '#harita', 'harita') && later.top.len === s.top.len && later.top.say.push === s.top.say.push, 'gösterilen sekmeye basmak kayıt eklemez → ' + brief(later));
  /* aynı bölüm, farklı kayıt: Geri hiçbir şey yapmamalı */
  await tab(page, 'karne');
  await settle(page, (x) => agree(x, '#karne', 'karne'));
  await page.evaluate(() => { history.pushState(null, '', location.href); });
  before = await quiet(page);
  await page.evaluate(() => { history.back(); });
  s = await settle(page, (x) => x.top.say.pop === before.top.say.pop + 1);
  later = await quiet(page);
  ok(s.top.say.pop === before.top.say.pop + 1 && agree(later, '#karne', 'karne') && later.f.mark === s0.f.mark && later.f.say.hash === before.f.say.hash && later.top.say.replace === before.top.say.replace && later.top.say.push === before.top.say.push,
    'aynı bölümü gösteren kayda Geri: hiçbir şey olmadı (yeniden yükleme yok, çerçevede hashchange yok, geçmişe yazı yok) → ' + brief(later));
  /* '' ile '#' aynıdır: bölüm yok */
  await setHash(page, '');
  s = await settle(page, (x) => up(x) && x.top.hash === '' && x.f.hash === '' && x.f.view === 'harita');
  ok(s.top.url === '/seyir-defteri#' && s.f.hash === '' && s.f.view === 'harita' && s.f.mark === s0.f.mark, 'ana sayfada location.hash = "" (adres “#” ile biter) → harita, çerçeve yeniden yüklenmedi → ' + brief(s));
  const p = await press(page, 'back');
  ok(p.live && agree(p.b, '#karne', 'karne'), 'Geri → Karne → ' + brief(p.b));
  clean(page, 'ana sayfadan sürme');
  await shut(page);

  /* gizli sekmeye derin bağlantı: harita, #harita, fazladan kayıt yok */
  const q = await open('/baska', o);
  await q.goto(base + '/seyir-defteri#planlar', { waitUntil: 'load' });
  s = await settle(q, (x) => agree(x, '#harita', 'harita'));
  ok(agree(s, '#harita', 'harita') && s.top.url === '/seyir-defteri#harita' && s.top.len === s.top.say.len0 && s.top.say.push === 0 && s.top.say.replace === 1 && s.f.say.push === 0,
    'gizli sekmeye derin bağlantı (#planlar, plan yok): harita, ana adres #harita, fazladan kayıt yok → ' + brief(s) + ' (açılışta uzunluk ' + s.top.say.len0 + ')');
  const p2 = await press(q, 'back');
  ok(p2.live && p2.b.top.url === '/baska', '… Geri tek basışta bölümden çıkarır → ' + p2.b.top.url);
  /* tanınmayan bölümle açılış: harita, adres olduğu gibi */
  await q.goto(base + '/seyir-defteri#abc', { waitUntil: 'load' });
  await settle(q, (x) => up(x) && x.f.hash === '#abc');
  s = await quiet(q);
  ok(s.top.url === '/seyir-defteri#abc' && s.f.hash === '#abc' && s.f.view === 'harita' && s.top.say.push === 0 && s.top.say.replace === 0, 'tanınmayan bölümle açılış: harita, adres olduğu gibi → ' + brief(s));
  clean(q, 'gizli ve tanınmayan bölümle açılış');
  await shut(q);
}

/* ===== 4. Hızlı girdi: bir saniyeden kısa sürede 20 bölüm değişimi, sonra 20 Geri ===== */
const SEQ = ['ulkeler', 'karne', 'harita', 'ulkeler', 'harita', 'karne', 'ulkeler', 'karne', 'harita', 'karne', 'ulkeler', 'harita', 'karne', 'harita', 'ulkeler', 'karne', 'ulkeler', 'harita', 'ulkeler', 'karne'];
async function rapid(o, name) {
  log('--- hızlı girdi (' + name + ')');
  for (const burst of [false, true]) {
    const page = await open('/seyir-defteri#karne', o);
    const s0 = await settle(page, (s) => agree(s, '#karne', 'karne'));
    const took = await page.evaluate((seq, gap) => new Promise((res) => {
      const d = document.querySelector('iframe').contentWindow.document, t = performance.now();
      let i = 0;
      const step = () => { d.querySelector('.tab[data-tab=' + seq[i++] + ']').click(); if (i >= seq.length) res(performance.now() - t); else if (gap) setTimeout(step, gap); else step(); };
      step();
    }), SEQ, burst ? 0 : 10);
    let s = await settle(page, (x) => agree(x, '#karne', 'karne') && x.top.len === s0.top.len + 20);
    const how = burst ? 'tek görevde art arda 20 sekme tıklaması' : '20 bölüm değişimi ' + Math.round(took) + ' ms içinde';
    ok(took < 1000 && agree(s, '#karne', 'karne') && s.top.len === s0.top.len + 20 && s.top.say.push === 20 && s.f.say.push === 0, how + ': 20 yeni kayıt, son durum adresle aynı → ' + brief(s) + ' ana pushState ' + s.top.say.push);
    const want = SEQ.slice(0, 19).reverse().map((x) => '#' + x).concat(['#karne']);
    const trail = [];
    let live = 0;
    for (let i = 0; i < 20; i++) { const p = await press(page, 'back'); if (p.live && consistent(p.b)) live++; trail.push(p.b.top.hash + (p.b.f && p.b.f.hash === p.b.top.hash ? '' : '!')); }
    ok(JSON.stringify(trail) === JSON.stringify(want) && live === 20, '20 Geri: her basış başka bir bölüm, her adımda adres = çerçeve = görünüm (' + live + '/20) → ' + trail.join(' '));
    s = await state(page);
    ok(agree(s, '#karne', 'karne') && s.top.len === s0.top.len + 20 && s.f.mark === s0.f.mark && s.top.mark === s0.top.mark, 'başa dönüldü, hiçbir şey yeniden yüklenmedi → ' + brief(s));
    if (!burst) {
      /* beklemeden basışlar: tarayıcı kaçını işlerse işlesin sonunda adres, çerçeve ve görünüm aynı olmalı */
      for (const dir of ['forward', 'back']) {
        await page.evaluate((d) => new Promise((res) => { let i = 0; const step = () => { history[d](); if (++i < 20) setTimeout(step, 20); else res(); }; step(); }), dir);
        await settle(page, (x) => consistent(x) && x.top.say.pop >= (dir === 'forward' ? 40 : 60));
        const e = await quiet(page);
        ok(consistent(e) && SEC.test(e.top.url) && e.f.mark === s0.f.mark && e.top.len === s0.top.len + 20, 'beklemeden art arda 20 ' + (dir === 'forward' ? 'İleri' : 'Geri') + ': sonunda adres = çerçeve = görünüm → ' + brief(e) + ' (toplam popstate ' + e.top.say.pop + ')');
      }
    }
    clean(page, 'hızlı girdi');
    await shut(page);
  }
}

/* ===== 5. Yarışlar ve emniyet yolu ===== */
async function races(o, name) {
  log('--- yarışlar ve emniyet yolu (' + name + ')');
  let page = await open('/seyir-defteri', o);
  let s0 = await settle(page, (s) => agree(s, '', 'harita'));
  /* aynı görevde: önce çerçevede sekme, hemen ardından ana sayfada başka bölüm → son söz ana sayfanın, kayıtlar bozulmaz */
  await page.evaluate(() => { document.querySelector('iframe').contentWindow.document.querySelector('.tab[data-tab=karne]').click(); location.hash = 'ulkeler'; });
  await settle(page, (x) => agree(x, '#ulkeler', 'ulkeler'));
  let s = await quiet(page);
  ok(agree(s, '#ulkeler', 'ulkeler') && s.top.len === s0.top.len + 2, 'aynı anda sekme (Karne) + ana sayfada #ulkeler: sonuç Ülkeler, iki kayıt → ' + brief(s));
  let p = await press(page, 'back');
  ok(p.live && agree(p.b, '#karne', 'karne'), '… Geri → Karne (kaydın üstüne yazılmamış) → ' + brief(p.b));
  p = await press(page, 'back');
  ok(p.live && agree(p.b, '', 'harita'), '… Geri → harita → ' + brief(p.b));
  /* ters sıra: önce ana sayfada bölüm, hemen ardından çerçevede sekme */
  await page.evaluate(() => { location.hash = 'karne'; document.querySelector('iframe').contentWindow.document.querySelector('.tab[data-tab=ulkeler]').click(); });
  await settle(page, (x) => agree(x, '#ulkeler', 'ulkeler'));
  s = await quiet(page);
  ok(agree(s, '#ulkeler', 'ulkeler') && s.top.len === s0.top.len + 2, 'aynı anda ana sayfada #karne + sekme (Ülkeler): sonuç Ülkeler, iki kayıt → ' + brief(s));
  p = await press(page, 'back');
  ok(p.live && agree(p.b, '#karne', 'karne'), '… Geri → Karne → ' + brief(p.b));
  /* Geri basılır basılmaz (olay daha çerçeveye ulaşmadan) gösterilen sekmeye (Karne) tıklama.
     Navigation API yokken çerçeve Geri'yi henüz görmemiştir: tıklama “aynı bölüm”dür, Geri geçerli kalır, kaydın üstüne yazılmaz.
     Varken çerçeve Geri'yi anında izlemiştir: tıklama Geri'den sonra gelmiş sayılır ve yeni bir Karne kaydı açar. */
  await page.evaluate(() => { addEventListener('popstate', () => { document.querySelector('iframe').contentWindow.document.querySelector('.tab[data-tab=karne]').click(); }, { once: true }); history.back(); });
  await settle(page, (x) => (o.noNav ? agree(x, '', 'harita') : agree(x, '#karne', 'karne')) && x.top.say.pop >= 1);
  s = await quiet(page);
  if (o.noNav) {
    ok(agree(s, '', 'harita') && s.top.url === '/seyir-defteri' && s.top.len === s0.top.len + 2, 'Geri + aynı anda gösterilen sekmeye tıklama: Geri geçerli, kaydın üstüne yazılmadı → ' + brief(s));
    p = await press(page, 'forward');
    ok(p.live && agree(p.b, '#karne', 'karne'), '… İleri → Karne → ' + brief(p.b));
    p = await press(page, 'forward');
    ok(p.live && agree(p.b, '#ulkeler', 'ulkeler'), '… İleri → Ülkeler → ' + brief(p.b));
  } else {
    ok(agree(s, '#karne', 'karne') && s.top.len === s0.top.len + 1, 'Geri + aynı anda sekmeye tıklama: tıklama Geri’den sonra sayıldı, yeni Karne kaydı → ' + brief(s));
    p = await press(page, 'back');
    ok(p.live && agree(p.b, '', 'harita') && p.b.top.url === '/seyir-defteri', '… Geri → harita (bölümsüz kaydın üstüne yazılmamış) → ' + brief(p.b));
    p = await press(page, 'forward');
    ok(p.live && agree(p.b, '#karne', 'karne'), '… İleri → Karne → ' + brief(p.b));
  }
  clean(page, 'yarışlar');
  await shut(page);

  /* ana sayfanın geçmişine yazılamazsa (pushState hata verir): eski yol — çerçeve kendi kaydını ekler, adres düzeltilir */
  page = await open('/seyir-defteri#karne', o);
  s0 = await settle(page, (x) => agree(x, '#karne', 'karne'));
  await page.evaluate(() => { history.pushState = () => { throw new DOMException('deneme', 'SecurityError'); }; });
  await tab(page, 'ulkeler');
  s = await settle(page, (x) => agree(x, '#ulkeler', 'ulkeler'));
  ok(agree(s, '#ulkeler', 'ulkeler') && s.top.len === s0.top.len + 1 && s.top.say.push === 0 && s.top.say.replace === 1, 'pushState hata verince: bölüm yine değişti, ana adres replaceState ile düzeltildi, bir kayıt → ' + brief(s) + ' ana replaceState ' + s.top.say.replace);
  p = await press(page, 'back');
  ok(p.live && agree(p.b, '#karne', 'karne') && p.b.f.mark === s0.f.mark, '… Geri → ikisi de Karne, çerçeve yeniden yüklenmedi → ' + brief(p.b));
  ok(page.rec.errors.length === 0, 'emniyet yolu: hata yok' + (page.rec.errors.length ? ' → ' + JSON.stringify(page.rec.errors) : ''));
  await shut(page);

  /* tarayıcı kaydı sessizce eklemezse (Chrome'un aşırı sık gezinme sınırı böyle davranır: hata vermez, yok sayar):
     bölüm de değişmemeli; yoksa çerçeve ile adres çubuğu ayrışır */
  page = await open('/seyir-defteri#karne', o);
  s0 = await settle(page, (x) => agree(x, '#karne', 'karne'));
  await page.evaluate(() => { window.__push = history.pushState; history.pushState = () => {}; });
  await tab(page, 'ulkeler');
  s = await quiet(page);
  ok(agree(s, '#karne', 'karne') && s.top.len === s0.top.len && s.top.say.replace === 0 && s.f.say.hash === s0.f.say.hash && s.f.say.push === 0,
    'pushState sessizce yok sayılınca: bölüm değişmedi, adres ve çerçeve aynı kaldı, çerçeve kendi kaydını eklemedi → ' + brief(s));
  await page.evaluate(() => { history.pushState = window.__push; });
  await tab(page, 'ulkeler');
  s = await settle(page, (x) => agree(x, '#ulkeler', 'ulkeler'));
  ok(agree(s, '#ulkeler', 'ulkeler') && s.top.len === s0.top.len + 1, '… sınır kalkınca sekme yine çalışıyor → ' + brief(s));
  ok(page.rec.errors.length === 0, 'yok sayılan kayıt: hata yok' + (page.rec.errors.length ? ' → ' + JSON.stringify(page.rec.errors) : ''));
  await shut(page);
}

/* ===== 6. Ana sayfa başka bir sayfaya geçerken: adres çoktan değişmiş, çerçeve henüz yerinde =====
   Site (tek sayfalı yönlendirici) Geri'de önce adresi değiştirir, sayfayı kısa bir an sonra çizer. O arada uygulama
   öteki sayfanın adresine ve geçmişine dokunmamalı. Burada aynı durum adres elle başka yola çevrilerek kurulur */
async function leaving(o, name) {
  log('--- ana sayfa başka sayfaya geçerken (' + name + ')');
  const page = await open('/seyir-defteri#karne', o);
  const s0 = await settle(page, (s) => agree(s, '#karne', 'karne'));
  await page.evaluate(() => { history.pushState(null, '', '/gidiyor'); });
  let s = await quiet(page);
  ok(s.top.url === '/gidiyor' && up(s) && s.f.view === 'karne' && s.f.hash === '#karne' && s.f.say.hash === s0.f.say.hash, 'adres başka bir sayfanınki oldu (/gidiyor): çerçeve olduğu gibi kaldı → ' + brief(s));
  await tab(page, 'ulkeler');
  s = await quiet(page);
  ok(s.top.url === '/gidiyor' && s.top.len === s0.top.len + 1 && s.top.say.push === 1 && s.top.say.replace === 0 && up(s) && s.f.view === 'karne' && s.f.hash === '#karne' && s.f.say.push === 0,
    '… o sırada sekmeye tıklama yok sayıldı: öteki sayfanın adresine ve geçmişine yazı yok, çerçeve de kayıt eklemedi → ' + brief(s) + ' (ana pushState ' + s.top.say.push + ': testin kendi çağrısı)');
  await setHash(page, 'x');
  await settle(page, (x) => x.top.url === '/gidiyor#x');
  s = await quiet(page);
  ok(s.top.url === '/gidiyor#x' && up(s) && s.f.hash === '#karne' && s.f.view === 'karne' && s.top.say.replace === 0, '… öteki sayfanın kendi bölüm değişimi (#x) de izlenmedi → ' + brief(s));
  await page.evaluate(() => { history.go(-2); });
  await settle(page, (x) => x.top.url === '/seyir-defteri#karne');
  s = await quiet(page);
  ok(agree(s, '#karne', 'karne') && s.f.mark === s0.f.mark && s.top.say.replace === 0, 'adres yeniden bölümünki olunca (Geri) her şey yerinde → ' + brief(s));
  await tab(page, 'ulkeler');
  s = await settle(page, (x) => agree(x, '#ulkeler', 'ulkeler'));
  ok(agree(s, '#ulkeler', 'ulkeler') && s.top.url === '/seyir-defteri#ulkeler' && s.top.len === s0.top.len + 1, '… sekme yine çalışıyor, kayıt bölümün kendi adresiyle → ' + brief(s));
  clean(page, 'başka sayfaya geçerken');
  await shut(page);
}

/* ===== 7. Geri/ileri belleği (bfcache) ve dinleyicinin ömrü ===== */
async function cache(o, name) {
  log('--- geri/ileri belleği, dinleyicinin ömrü (' + name + ')');
  const own = o.noNav ? [1, 0] : [1, 1]; // uygulamanın ana sayfaya taktığı dinleyiciler
  let page = await open('/seyir-defteri', o);
  const s0 = await settle(page, (s) => agree(s, '', 'harita'));
  let e = await ears(page);
  const real = await earsReal(page);
  ok(same(e, own) && same([real[0] - 1, real[1]], own), 'uygulama ana sayfayı dinliyor: hashchange' + (o.noNav ? '' : ' ve currententrychange') + ' → ' + e.join(', ') + ' (tarayıcının listesinde, testin sayacıyla: ' + real.join(', ') + ')');
  await tab(page, 'karne');
  await settle(page, (x) => agree(x, '#karne', 'karne'));
  await page.goto(base + '/baska', { waitUntil: 'load' });
  let p = await press(page, 'back');
  let s = p.b;
  if (s.top.mark === s0.top.mark && s.top.say.show.includes(true)) {
    ok(p.live && agree(s, '#karne', 'karne') && s.f.mark === s0.f.mark && s.f.say.show.includes(true), 'başka sayfaya gidip Geri: sayfa bellekten geri geldi (pageshow persisted), çerçeve Karne’de → ' + brief(s));
    await setHash(page, 'ulkeler');
    s = await settle(page, (x) => agree(x, '#ulkeler', 'ulkeler'));
    ok(agree(s, '#ulkeler', 'ulkeler'), '… bellekten dönüşten sonra ana sayfanın adresi yine izleniyor → ' + brief(s));
    p = await press(page, 'back');
    ok(p.live && agree(p.b, '#karne', 'karne'), '… Geri → Karne → ' + brief(p.b));
    await tab(page, 'ulkeler');
    s = await settle(page, (x) => agree(x, '#ulkeler', 'ulkeler'));
    ok(agree(s, '#ulkeler', 'ulkeler') && s.f.mark === s0.f.mark, '… sekme de çalışıyor → ' + brief(s));
    e = await ears(page);
    ok(same(e, own), '… dinleyici çoğalmadı → ' + e.join(', '));
  } else {
    skip('bu tarayıcı sayfayı bellekten geri getirmedi (yeniden yükledi): gerçek geri/ileri belleği dönüşü denenemedi → ' + brief(s));
    ok(p.live && agree(s, '#karne', 'karne'), 'başka sayfaya gidip Geri (yeniden yüklemeyle): çerçeve Karne’de → ' + brief(s));
  }
  /* aynı mantık, olayları elle göndererek (tarayıcının belleğe alıp almamasından bağımsız) */
  const send = (type, persisted) => page.evaluate((t, v) => { const w = document.querySelector('iframe').contentWindow; w.dispatchEvent(new w.PageTransitionEvent(t, { persisted: v })); }, type, persisted);
  await setHash(page, 'harita');
  await settle(page, (x) => agree(x, '#harita', 'harita'));
  await send('pagehide', true);
  await setHash(page, 'karne');
  s = await settle(page, (x) => agree(x, '#karne', 'karne'));
  ok(agree(s, '#karne', 'karne'), 'pagehide (persisted: true) dinleyiciyi kaldırmaz: adres izleniyor → ' + brief(s));
  await send('pagehide', false);
  e = await ears(page);
  const before = await state(page);
  await setHash(page, 'ulkeler');
  await settle(page, (x) => x.top.say.hash === before.top.say.hash + 1);
  s = await quiet(page);
  ok(same(e, [0, 0]) && s.top.hash === '#ulkeler' && s.f.hash === '#karne', 'pagehide (persisted: false, belge gerçekten gidiyor) dinleyicileri kaldırır → kalan ' + e.join(', ') + '; çerçeve artık izlemiyor: ' + brief(s));
  await send('pageshow', true);
  s = await settle(page, (x) => agree(x, '#ulkeler', 'ulkeler'));
  e = await ears(page);
  ok(agree(s, '#ulkeler', 'ulkeler') && same(e, own), 'pageshow (persisted: true) yeniden dinler ve kaçırdığı adresi yakalar → ' + brief(s));
  clean(page, 'geri/ileri belleği');

  /* çerçeve sayfadan kaldırılırsa: ana sayfada dinleyici kalmaz, hata olmaz; yenisi takılınca adresi o alır */
  await page.evaluate(() => { document.querySelector('iframe').remove(); });
  e = await ears(page);
  await setHash(page, 'karne');
  s = await settle(page, (x) => x.top.hash === '#karne');
  ok(same(e, [0, 0]) && s.top.hash === '#karne' && page.rec.errors.length === 0, 'çerçeve kaldırıldı: ana sayfada uygulamanın dinleyicisi kalmadı, adres değişince hata yok → kalan ' + e.join(', '));
  await page.evaluate(() => { const f = document.createElement('iframe'); f.setAttribute('data-sd-host', ''); f.src = '/seyir-defteri/app.html'; document.body.appendChild(f); });
  s = await settle(page, (x) => agree(x, '#karne', 'karne'));
  e = await ears(page);
  ok(agree(s, '#karne', 'karne') && s.f.mark !== s0.f.mark && same(e, own), 'yeni çerçeve takıldı: ana sayfanın bölümünü aldı (Karne), tek dinleyici → ' + brief(s) + ' ' + e.join(', '));
  await shut(page);

  /* dinleyicisini sökemeden sayfadan kaldırılmış çerçeve (deneme: kaldırılırken sökme işlemi boşa düşürülür): dinleyici
     ana sayfada takılı kalır. Tarayıcı onu yine de çağırırsa (burada doğrudan çağrılıyor) zararsız olmalı:
     adrese, geçmişe dokunmaz, hata vermez, kendini söker */
  page = await open('/seyir-defteri#karne', o);
  await settle(page, (x) => agree(x, '#karne', 'karne'));
  await page.evaluate(() => {
    const n = window.navigation, w = window.removeEventListener, v = n && n.removeEventListener;
    window.removeEventListener = () => {}; if (n) n.removeEventListener = () => {};
    document.querySelector('iframe').remove();
    window.removeEventListener = w; if (n) n.removeEventListener = v;
  });
  const e4 = await ears(page);
  const r = await page.evaluate(() => {
    const fns = window.__ears.hashchange.concat(window.__ears.currententrychange);
    let err = '';
    location.hash = 'ulkeler';
    fns.forEach((f) => { try { f(new Event('hashchange')); } catch (x) { err += String(x); } });
    return { n: fns.length, err };
  });
  const t = (await quiet(page)).top;
  const e5 = await ears(page);
  ok(same(e4, own) && r.n === own[0] + own[1], 'dinleyicisini sökemeden kaldırılan çerçevenin dinleyicisi ana sayfada kaldı (deneme koşulu) → ' + e4.join(', '));
  ok(r.err === '' && t.url === '/seyir-defteri#ulkeler' && t.say.push === 0 && t.say.replace === 0 && same(e5, [0, 0]) && page.rec.errors.length === 0,
    '… çağrılınca zararsız: hata yok, adres yazıldığı gibi, geçmişe yazı yok, kendini söktü → ' + t.url + ' kalan ' + e5.join(', ') + (r.err ? ' hata: ' + r.err : ''));
  await shut(page);
}

/* ===== 8. Sitede sahibi: düzenleme kipi ve “Taslak” gezinmeden etkilenmez ===== */
async function owner(o, name) {
  log('--- sahibi (' + name + ')');
  const page = await open('/seyir-defteri', Object.assign({ owner: true }, o));
  const s0 = await settle(page, (s) => agree(s, '', 'harita'));
  ok(s0.f.cls.indexOf('site owner') === 0 && !s0.f.draft && !s0.f.editing, 'çerçevede sahibi, taslak yok, düzenleme kapalı → ' + s0.f.cls);
  await fclick(page, '#b-edit');
  await tab(page, 'ulkeler');
  await settle(page, (x) => agree(x, '#ulkeler', 'ulkeler'));
  await fclick(page, '#l-f [data-act=filter][data-f=a]');
  await fhas(page, '#v-ulkeler [data-act=country][data-cc=PE]');
  await fclick(page, '#v-ulkeler [data-act=country][data-cc=PE]');
  await settle(page, (x) => agree(x, '#ulke-pe', 'ulke'));
  await fhas(page, '#v-ulke [data-act=visit]');
  await fclick(page, '#v-ulke [data-act=visit]');
  let s = await settle(page, (x) => agree(x, '#ulke-pe', 'ulke') && x.f.draft && x.f.n === String(+s0.f.n + 1));
  ok(agree(s, '#ulke-pe', 'ulke') && s.f.editing && s.f.draft && s.f.n === String(+s0.f.n + 1), 'düzenleme açık, Peru eklendi: ülke sayısı ' + s0.f.n + '→' + s.f.n + ', “Taslak” göründü → ' + brief(s));
  const keeps = (x) => x.f.editing && x.f.draft && x.f.n === s.f.n && x.f.mark === s0.f.mark;
  let p = await press(page, 'back');
  ok(p.live && agree(p.b, '#ulkeler', 'ulkeler') && keeps(p.b), 'Geri → Ülkeler: düzenleme kipi, taslak ve değişiklik duruyor → ' + brief(p.b));
  p = await press(page, 'back');
  ok(p.live && agree(p.b, '', 'harita') && keeps(p.b), 'Geri → harita: aynı → ' + brief(p.b));
  p = await press(page, 'forward');
  ok(p.live && agree(p.b, '#ulkeler', 'ulkeler') && keeps(p.b), 'İleri → Ülkeler: aynı → ' + brief(p.b));
  await tab(page, 'karne');
  s = await settle(page, (x) => agree(x, '#karne', 'karne'));
  ok(agree(s, '#karne', 'karne') && keeps(s), 'sekme (Karne): aynı → ' + brief(s));
  await setHash(page, 'ulke-pe');
  s = await settle(page, (x) => agree(x, '#ulke-pe', 'ulke'));
  ok(agree(s, '#ulke-pe', 'ulke') && s.f.cc === 'Peru' && keeps(s), 'ana sayfadan #ulke-pe: aynı, çerçeve yeniden yüklenmedi → ' + brief(s));
  clean(page, 'sahibi');
  await shut(page);
}

/* ===== 9. Telefon boyutunda temel akışın kısası (gerçek dokunuşla) ===== */
async function phone(o, name) {
  log('--- telefon 390×760 (' + name + ')');
  const page = await open('/seyir-defteri', Object.assign({ vp: PHONE }, o));
  const s0 = await settle(page, (s) => agree(s, '', 'harita'));
  const at = await page.evaluate(() => { const f = document.querySelector('iframe'), el = f.contentWindow.document.querySelector('.tab[data-tab=ulkeler]'), a = f.getBoundingClientRect(), b = el.getBoundingClientRect(); return { x: a.left + b.left + b.width / 2, y: a.top + b.top + b.height / 2 }; });
  await page.touchscreen.tap(at.x, at.y);
  let s = await settle(page, (x) => agree(x, '#ulkeler', 'ulkeler'));
  ok(agree(s, '#ulkeler', 'ulkeler') && s.top.len === s0.top.len + 1, 'dokunarak Ülkeler (' + Math.round(at.x) + ', ' + Math.round(at.y) + ') → ' + brief(s));
  await fclick(page, '#v-ulkeler [data-act=country][data-cc=TR]');
  s = await settle(page, (x) => agree(x, '#ulke-tr', 'ulke'));
  ok(agree(s, '#ulke-tr', 'ulke') && s.top.len === s0.top.len + 2, 'Türkiye → ' + brief(s));
  let p = await press(page, 'back');
  ok(p.live && agree(p.b, '#ulkeler', 'ulkeler'), 'Geri → Ülkeler → ' + brief(p.b));
  p = await press(page, 'back');
  ok(p.live && agree(p.b, '', 'harita') && p.b.f.mark === s0.f.mark, 'Geri → harita → ' + brief(p.b));
  clean(page, 'telefon');
  await shut(page);
}

/* ===== 10. Çerçevesiz açılış ve köprünün devreye girmediği hâller ===== */
async function solo() {
  log('--- çerçevesiz açılış, ?yalniz=1, data-sd-host’suz çerçeve, dosyadan açılış');
  let page = await open('/seyir-defteri/app.html#karne');
  let s = await settle(page, (x) => agree(x, '#karne', 'karne'));
  ok(s.top.url === '/seyir-defteri#karne' && agree(s, '#karne', 'karne'), 'çerçevesiz /seyir-defteri/app.html#karne → /seyir-defteri#karne, çerçeve Karne’de → ' + brief(s));
  await page.goto(base + '/seyir-defteri/app.html?gorunum=deniz#ulke-tr', { waitUntil: 'load' });
  s = await settle(page, (x) => agree(x, '#ulke-tr', 'ulke'));
  ok(s.top.url === '/seyir-defteri?gorunum=deniz#ulke-tr' && agree(s, '#ulke-tr', 'ulke') && s.f.skin === 'deniz', '… sorgu ve bölüm taşınır (?gorunum=deniz#ulke-tr) → ' + brief(s) + ' görünüm=' + (s.f ? s.f.skin : ''));
  await tab(page, 'karne');
  s = await settle(page, (x) => agree(x, '#karne', 'karne'));
  ok(s.top.url === '/seyir-defteri?gorunum=deniz#karne', '… sekme değişince ana sayfanın sorgusu korunur → ' + s.top.url);
  clean(page, 'çerçevesiz açılış');
  await shut(page);

  /* ?yalniz=1: olduğu yerde kalır ve eskisi gibi kendi adresiyle çalışır */
  page = await open('/seyir-defteri/app.html?yalniz=1#karne');
  let a = await settle(page, (x) => up(x) && x.f.view === 'karne', true);
  ok(a.top.url === '/seyir-defteri/app.html?yalniz=1#karne' && a.f.view === 'karne' && a.f.cls === 'site visitor', '?yalniz=1 yerinde kalır, Karne açık → ' + a.top.url);
  await page.evaluate(() => document.querySelector('.tab[data-tab=ulkeler]').click());
  let b = await settle(page, (x) => up(x) && x.f.view === 'ulkeler', true);
  ok(b.top.url === '/seyir-defteri/app.html?yalniz=1#ulkeler' && b.top.len === a.top.len + 1 && b.top.say.push === 0 && b.top.say.replace === 0, '… sekme kendi adresini değiştirir (location.hash), uzunluk +1 → ' + b.top.url);
  await page.evaluate(() => history.back());
  b = await settle(page, (x) => up(x) && x.f.view === 'karne', true);
  ok(b.top.url === '/seyir-defteri/app.html?yalniz=1#karne' && b.f.view === 'karne', '… Geri → Karne → ' + b.top.url);
  /* çerçevesizken de: sekmeden açılan ülke sayfasının geri oku bir adım geri gider, kayıt eklemez */
  const k = await page.evaluate(() => { const x = document.querySelector('#v-karne [data-act=country]'); if (!x) return ''; x.click(); return x.getAttribute('data-cc').toLowerCase(); });
  const u = await settle(page, (x) => up(x) && x.f.view === 'ulke' && x.top.hash === '#ulke-' + k, true);
  await page.evaluate(() => document.querySelector('#v-ulke [data-act=back]').click());
  b = await settle(page, (x) => up(x) && x.f.view === 'karne', true);
  ok(!!k && u.top.len === b.top.len && b.top.url === '/seyir-defteri/app.html?yalniz=1#karne', '… ülke sayfasının geri oku: Karne’ye bir adım geri, kayıt eklenmedi → ' + b.top.url + ', uzunluk ' + u.top.len + '→' + b.top.len);
  await page.goto(base + '/seyir-defteri/app.html?yalniz=1', { waitUntil: 'load' });
  a = await settle(page, (x) => up(x) && x.f.view === 'harita', true);
  await page.evaluate(() => document.querySelector('.tab[data-tab=harita]').click());
  b = await settle(page, (x) => x.top.hash === '#harita', true);
  ok(b.top.hash === '#harita' && b.top.len === a.top.len + 1, '… çerçevesizken davranış eskisi gibi: bölümsüz adreste “Harita” #harita kaydı ekler → ' + b.top.url);
  ok(page.rec.errors.length === 0, '?yalniz=1: hata yok' + (page.rec.errors.length ? ' → ' + JSON.stringify(page.rec.errors) : ''));
  await shut(page);

  /* data-sd-host'suz çerçeve: uygulama kendi başına; ana sayfanın adresi okunmaz, yazılmaz, dinlenmez */
  page = await open('/duz#karne');
  s = await settle(page, (x) => up(x) && x.f.view === 'harita');
  ok(s.top.url === '/duz#karne' && s.f.hash === '' && s.f.view === 'harita', 'data-sd-host yok: ana sayfanın bölümü alınmadı → ' + brief(s));
  await tab(page, 'ulkeler');
  const s1 = await settle(page, (x) => up(x) && x.f.view === 'ulkeler');
  ok(s1.top.url === '/duz#karne' && s1.f.hash === '#ulkeler' && s1.top.say.push === 0 && s1.top.say.replace === 0 && s1.top.len === s.top.len + 1, '… sekme: çerçeve kendi adresini değiştirdi, ana sayfanınki olduğu gibi → ' + brief(s1));
  const e = await ears(page), real = await earsReal(page);
  ok(same(e, [0, 0]) && same(real, [1, 0]), '… ana sayfada uygulamanın dinleyicisi yok → ' + e.join(', ') + ' (tarayıcının listesinde yalnız testin sayacı: ' + real.join(', ') + ')');
  clean(page, 'data-sd-host’suz çerçeve');
  await shut(page);

  /* dosyadan açılan site sürümü hiçbir yere yönlenmez (geçici kopya test/out altında, iş bitince silinir) */
  fs.mkdirSync(path.join(APP, 'test/out'), { recursive: true });
  const dir = fs.mkdtempSync(path.join(APP, 'test/out/embed-'));
  try {
    fs.writeFileSync(path.join(dir, 'app.html'), SITE);
    const url = pathToFileURL(path.join(dir, 'app.html')).href + '#karne';
    page = await open(url);
    /* uygulama açılışta önce yönlenip yönlenmeyeceğine bakar, sonra kipini (site, ziyaretçi) yazar: kip yazıldıysa yönlenmemiştir */
    const f = await settle(page, (x) => up(x), true);
    ok(up(f) && f.top.url.length > 0 && (await page.evaluate(() => location.href)) === url, 'dosyadan (file:) açılınca yönlendirme yok, uygulama yerinde açıldı → …/' + url.split('/').slice(-1)[0] + ' ' + (f.f ? f.f.cls : '-'));
    await shut(page);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

try {
  for (const o of [{ noNav: false }, { noNav: true }]) {
    const name = o.noNav ? 'Navigation API gizli' : 'Navigation API var';
    log('===== ' + name + ' =====');
    await core(o, name);
    await deep(o, name);
    await drive(o, name);
    await rapid(o, name);
    await races(o, name);
    await leaving(o, name);
    await cache(o, name);
    await owner(o, name);
    await phone(o, name);
  }
  log('===== köprünün dışında kalan hâller =====');
  await solo();
} catch (e) {
  fails++;
  log('  FAIL beklenmeyen hata: ' + (e && e.stack ? e.stack : e));
} finally {
  await browser.close();
  srv.close();
}
log(fails ? 'gömme testi: ' + fails + ' BAŞARISIZ (' + total + ' denetimden)' : 'gömme testi: hepsi geçti (' + total + ' denetim' + (skipped ? ', ' + skipped + ' atlandı' : '') + ')');
process.exit(fails ? 1 : 0);
