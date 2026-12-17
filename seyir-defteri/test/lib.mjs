// Seyir Defteri — tarayıcı testlerinin ortak parçaları (func.mjs, site.mjs, shot.mjs, touch.mjs). Hangi klasörden çağrıldığı fark etmez.
// Sınama sayfaları build() ile test/fixtures/seed.json'dan kurulur ve test/out/www altına yazılır; yayındaki veriye bağlı değildir.
// Tek bir yerel sunucu şu sanal ağacı sunar (tree):
//   /a/app.html              site sürümü, plansız ve fotoğrafsız
//   /b/app.html              site sürümü, 2 planlı, fotoğrafsız
//   /p/app.html              site sürümü, 2 planlı + 2 fotoğraf (dosyalar /p/photos/ altında)
//   /y/app.html              func.mjs'in ürettiği "yayın turu" sayfası: sahibinin yedeği → makeSeed → build (fotoğraflar /y/photos/)
//   /x/app.html              site.mjs'in ürettiği sayfa: kötü niyetli yedek → makeSeed → build (fotoğraflar /x/photos/)
//   /e/app.html              site.mjs'in ürettiği sayfa: boş veri (ülke yok, tek plan)
//   /{a,b,p,y,x,e}/data|vendor|fonts/…  → ../public/seyir-defteri/… (büyük dosyalar kopyalanmaz)
//   /tek/seyir-defteri.html  tek dosyalık sürüm, 2 planlı (cdnjs ve Google Fonts istekleri yerel kopyalarla yanıtlanır)
//   /seyir-defteri           web sitesini taklit eden sarmalayıcı: 64 px sabit başlık + <iframe data-sd-host src="/a/app.html">
import puppeteer from 'puppeteer-core';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { build } from '../scripts/assemble.mjs';

export const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PUB = path.resolve(APP, '../public/seyir-defteri');
export const OUT = path.join(APP, 'test', 'out');
export const WWW = path.join(OUT, 'www');
export const FIX = path.join(APP, 'test', 'fixtures');
export const PHONE = { width: 390, height: 760, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
export const DESK = { width: 1280, height: 800, deviceScaleFactor: 1 };
export const LS = 'seyir-defteri:v1';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* sabit bekleme yerine: koşul sağlanana dek yoklar, değerini döndürür; süre dolarsa false. fn hata verirse (sayfa geçiş hâlinde) yeniden dener */
export async function until(fn, ms = 10000) {
  const t0 = Date.now();
  for (;;) {
    let v = false;
    try { v = await fn(); } catch (e) { v = false; }
    if (v) return v;
    if (Date.now() - t0 > ms) return false;
    await sleep(30);
  }
}

/* ----- sınama derlemeleri ----- */
export const fixture = () => JSON.parse(fs.readFileSync(path.join(FIX, 'seed.json'), 'utf8'));
export const fixturePhotos = () => JSON.parse(fs.readFileSync(path.join(FIX, 'seed-photos.json'), 'utf8')).slice(0, 2);
export function put(rel, data) { const f = path.join(WWW, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); return f; }
export function prepare() {
  const fx = fixture(), photos = fixturePhotos();
  put('a/app.html', build({ variant: 'site', seed: Object.assign({}, fx, { plans: [] }), photos: [] }));
  put('b/app.html', build({ variant: 'site', seed: fx, photos: [] }));
  put('p/app.html', build({ variant: 'site', seed: fx, photos }));
  put('tek/seyir-defteri.html', build({ variant: 'single', seed: fx, photos: [] }));
  return { fx, photos };
}

/* ----- yerel sunucu ----- */
const MIME = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
const WRAP = '<!DOCTYPE html>\n<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Site (sınama sarmalayıcısı)</title><link rel="icon" href="data:,">' +
  '<style>html,body{margin:0;height:100%}header{position:fixed;left:0;right:0;top:0;height:64px;box-sizing:border-box;display:flex;align-items:center;gap:20px;padding:0 20px;border-bottom:1px solid #ddd;background:#fff;font:15px sans-serif}iframe{position:fixed;left:0;top:64px;width:100%;height:calc(100% - 64px);border:0}</style></head>' +
  '<body><header><b>Site</b><a href="/seyir-defteri">Seyir Defteri</a></header><iframe data-sd-host src="/a/app.html" title="Seyir Defteri"></iframe></body></html>\n';
/* Sitenin canlı veri adresi (/api/seyir-defteri): varsayılan olarak “kurulmadı” yanıtı verir, uygulama gömülü veriyle sürer.
   Canlı kayıt sınamaları kendi işleyicisini verir: serve(routes, { api(q, s, path, body) }). */
const API_OFF = (q, s) => { s.writeHead(q.method === 'GET' ? 200 : 503, { 'content-type': 'application/json', 'cache-control': 'no-store' }); s.end(q.method === 'GET' ? '{"rev":0,"data":null,"off":true}' : '{"error":"kurulmadi"}'); };
/* routes: [önek, hedef]. Hedef klasörse önekin altındaki dosyalar oradan sunulur; işlevse tam o adres için HTML üretir. En uzun önek kazanır. */
export function serve(routes, opt = {}) {
  const R = routes.slice().sort((a, b) => b[0].length - a[0].length);
  const api = opt.api || API_OFF;
  const srv = http.createServer((q, s) => {
    let p; try { p = decodeURIComponent(q.url.split('?')[0]); } catch (e) { p = ''; }
    if (p === '/api/seyir-defteri' || p.startsWith('/api/seyir-defteri/')) {
      let body = '';
      q.on('data', (d) => { body += d; }).on('end', () => api(q, s, p, body));
      return;
    }
    for (const [pre, to] of R) {
      if (typeof to === 'function') { if (p !== pre) continue; s.writeHead(200, { 'content-type': MIME['.html'], 'cache-control': 'no-store' }); s.end(to()); return; }
      if (!p.startsWith(pre)) continue;
      const f = path.join(to, p.slice(pre.length));
      if (!f.startsWith(to + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) continue;
      s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(f).pipe(s); return;
    }
    s.writeHead(404, { 'content-type': MIME['.txt'] }); s.end('yok: ' + p);
  });
  return new Promise((res) => srv.listen(0, '127.0.0.1', () => res({ origin: 'http://127.0.0.1:' + srv.address().port, close: () => { if (srv.closeAllConnections) srv.closeAllConnections(); srv.close(); } })));
}
export function tree() {
  const R = [['/seyir-defteri', () => WRAP], ['/tek/', path.join(WWW, 'tek')], ['/p/photos/', path.join(FIX, 'photos')]];
  for (const v of ['a', 'b', 'p', 'y', 'x', 'e']) { R.push(['/' + v + '/', path.join(WWW, v)]); for (const d of ['data', 'vendor', 'fonts']) R.push(['/' + v + '/' + d + '/', path.join(PUB, d)]); }
  return R;
}

/* ----- tarayıcı ----- */
export async function launch() {
  const exe = process.env.CHROME_PATH || '/usr/bin/google-chrome';
  if (!fs.existsSync(exe)) { console.error('Chrome bulunamadı: ' + exe + '\nYolunu ver: CHROME_PATH=<chrome> npm test'); process.exit(2); }
  return puppeteer.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--font-render-hinting=none'] });
}
const CDN = { 'https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js': 'node_modules/d3/dist/d3.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/topojson/3.0.2/topojson.min.js': 'node_modules/topojson/dist/topojson.min.js' };
const GF_CSS = 'https://fonts.googleapis.com/css2?', GF_FILE = 'https://fonts.gstatic.com/sd-yerel/';
const RECS = [];
/* Kayıt tutan sayfa (ctx: tarayıcı ya da tarayıcı bağlamı). page.rec = { url, site, req, err, dlg }:
   req bütün istek adresleri · err konsol hataları, sayfa hataları, 4xx/5xx yanıtlar, pencereler · dlg alert/confirm/prompt pencereleri.
   Yerel adresler, data: ve blob: geçer; tek dosyalık sürümün cdnjs ve Google Fonts istekleri yerel kopyalarla yanıtlanır; başka her istek kesilir.
   o: vp (görünüm) · owner (localStorage.adminAuth = 'true', sayfadan önce) · single (tek dosyalık sürüm: dış istek beklenir) · init (sayfadan önce çalışacak işlev) · dark */
export async function open(ctx, url, o = {}) {
  const page = await ctx.newPage(), origin = new URL(url).origin;
  const rec = page.rec = { url, origin, site: !o.single, req: [], err: [], dlg: [] };
  RECS.push(rec);
  await page.setViewport(o.vp || PHONE);
  if (o.dark) await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const u = r.url(); rec.req.push(u);
    const file = (f, type, cors) => r.respond({ status: 200, contentType: type, headers: cors ? { 'access-control-allow-origin': '*' } : {}, body: fs.readFileSync(f) });
    let w;
    if (u.startsWith(origin + '/') || u.startsWith('data:') || u.startsWith('blob:')) w = r.continue();
    else if (CDN[u]) w = file(path.join(APP, CDN[u]), 'text/javascript');
    else if (u.startsWith(GF_CSS)) w = r.respond({ status: 200, contentType: 'text/css', body: fs.readFileSync(path.join(APP, 'src', 'fonts.css'), 'utf8').replace(/url\(fonts\//g, 'url(' + GF_FILE) });
    else if (u.startsWith(GF_FILE) && /^[a-z0-9-]+\.woff2$/.test(u.slice(GF_FILE.length))) w = file(path.join(PUB, 'fonts', u.slice(GF_FILE.length)), 'font/woff2', true);
    else w = r.abort();
    w.catch(() => {});
  });
  page.on('response', (r) => { if (r.status() >= 400) rec.err.push('HTTP ' + r.status() + ' ' + r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') rec.err.push('konsol: ' + m.text() + ' @ ' + ((m.location() || {}).url || '')); });
  page.on('pageerror', (e) => rec.err.push('PAGEERROR ' + (e && e.message ? e.message : e)));
  page.on('dialog', (d) => { const m = d.type() + ': ' + d.message(); rec.dlg.push(m); rec.err.push('PENCERE ' + m); d.dismiss().catch(() => {}); });
  // indirilen dosyalar yakalanır (window.__dl), gerçekten inmez
  await page.evaluateOnNewDocument(() => { window.__dl = []; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__dl.push({ name: this.download, href: this.href }); }; });
  if (o.owner) await page.evaluateOnNewDocument(() => { try { localStorage.setItem('adminAuth', 'true'); } catch (e) { /* yok */ } });
  if (o.init) await page.evaluateOnNewDocument(o.init);
  await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
  return page;
}
/* site sürümünün yerel sunucu dışına attığı istekler (olmamalı) */
export const foreign = (page) => page.rec.req.filter((u) => !(u.startsWith(page.rec.origin + '/') || u.startsWith('data:') || u.startsWith('blob:')));
/* sayfayla iş bitince: site sürümü başka sunucuya gitmemiş, hata ve pencere çıkmamış olmalı */
export function clean(page, ok, label) {
  const f = foreign(page), r = page.rec;
  if (r.site) ok(f.length === 0, label + ': bütün istekler yerel sunucuda kaldı (' + r.req.length + ' istek)' + (f.length ? ' → ' + JSON.stringify(f.slice(0, 5)) : ''));
  ok(r.err.length === 0, label + ': konsol hatası, sayfa hatası, pencere yok' + (r.err.length ? ' → ' + JSON.stringify(r.err.slice(0, 5)) : ''));
  r.seen = r.err.length;
}
/* suit sonunda: clean() çağrısından sonra gelen ya da hiç bakılmamış hata kaldı mı */
export const leftovers = () => RECS.filter((r) => r.err.length > (r.seen || 0)).map((r) => r.url + ' → ' + JSON.stringify(r.err.slice(r.seen || 0, (r.seen || 0) + 5)));

/* ----- sayfa (ya da iframe) içinde küçük yardımcılar; t: Page ya da Frame ----- */
export const click = (t, sel) => t.evaluate((s) => { const el = document.querySelector(s); if (!el) return false; el.click(); return true; }, sel);
export const type = (t, sel, v) => t.evaluate((s, v) => { const el = document.querySelector(s); if (!el) return false; el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); return true; }, sel, v);
export const txt = (t, sel) => t.evaluate((s) => { const el = document.querySelector(s); return el ? el.textContent : null; }, sel);
export const count = (t, sel) => t.evaluate((s) => document.querySelectorAll(s).length, sel);
export const has = (t, sel) => t.evaluate((s) => !!document.querySelector(s), sel);
/* çizilmiş kutusu olan (gerçekten görünen) öğe sayısı */
export const shown = (t, sel) => t.evaluate((s) => Array.from(document.querySelectorAll(s)).filter((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden').length, sel);
export const hash = (t) => t.evaluate(() => location.hash);
export const tally = (t) => t.evaluate(() => ['#t-c', '#t-s', '#t-y'].map((s) => { const el = document.querySelector(s); return el ? el.textContent : '?'; }).join('/'));
/* açık olan bölüm: harita, ulkeler, karne, planlar, album, ulke */
export const view = (t) => t.evaluate(() => Array.from(document.querySelectorAll('.view')).filter((v) => !v.hidden).map((v) => v.id.slice(2)).join(','));
export const tabs = (t) => t.evaluate(() => Array.from(document.querySelectorAll('.tab')).filter((b) => !b.hidden && b.getClientRects().length > 0).map((b) => b.getAttribute('data-tab')).join(','));
export const mapClick = (t, cc) => t.evaluate((cc) => { const el = document.querySelector('#wmap path[data-cc="' + cc + '"]'); if (!el) return false; el.dispatchEvent(new MouseEvent('click', { bubbles: true })); return true; }, cc);
export const go = (t, h) => t.evaluate((h) => { location.hash = h; }, h);
export const stored = (t) => t.evaluate((k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, LS);
/* uygulama açıldı mı: kip belirlendi, dünya haritası çizildi, açılış işleri bitti (yan listedeki bayraklar resim oldu) */
export const ready = (t, ms = 20000) => until(() => t.evaluate(() => !document.documentElement.classList.contains('sd-boot') && document.querySelectorAll('#wmap path[data-cc]').length > 200 && !document.querySelector('#extra span.flag')), ms);
/* ülke sayfası çizildi mi: başlık o ülkenin, bölge haritası hazır */
export const countryReady = (t, cc, ms = 20000) => until(() => t.evaluate((cc) => location.hash === '#ulke-' + cc && !document.querySelector('#v-ulke').hidden && !!document.querySelector('#v-ulke h1') && document.querySelectorAll('#cmap path.rg').length > 0, cc), ms);
/* sahibinde: değişiklikten sonra bölge kapsaması yeniden hesaplanıp kaydedildi mi (uygulama o an sayfayı bir kez daha çizer; ondan önce tıklama boşa gidebilir) */
export const covered = (t, ms = 20000) => until(async () => { const s = await stored(t); return !!s && Object.keys(s.countries).every((cc) => s.cache && s.cache[cc]); }, ms);
/* sarmalayıcıdaki iframe'in içi */
export async function inner(page) { const h = await until(() => page.$('iframe[data-sd-host]')); return h ? h.contentFrame() : null; }
/* yakalanan son indirme: [ad, metin] */
export const download = (t) => t.evaluate(async () => { const d = window.__dl.pop(); return d ? [d.name, await (await fetch(d.href)).text()] : null; });

/* ----- shot.mjs ve touch.mjs: neyin sunulacağı ----- */
/* kök: klasör ya da tek bir .html dosyası (çağrılan klasöre göre); verilmezse yayındaki site sürümü. Dönen: { root, file } */
export function pick(arg) {
  let root = arg ? path.resolve(arg) : PUB, file = '';
  if (!fs.existsSync(root)) { console.error('Bulunamadı: ' + root); process.exit(2); }
  if (fs.statSync(root).isFile()) { file = path.basename(root); root = path.dirname(root); }
  if (!file) file = ['app.html', 'seyir-defteri.html', 'index.html'].find((f) => fs.existsSync(path.join(root, f)));
  if (!file) { console.error('Sunulacak sayfa yok (app.html, seyir-defteri.html ya da index.html): ' + root); process.exit(2); }
  return { root, file };
}
/* site sürümü doğrudan açılabilsin diye adrese yalniz=1 eklenir (yoksa asıl sayfaya yönlenir). Dönen: { site, path } */
export function target(root, file) {
  const i = file.indexOf('?'), p = i < 0 ? file : file.slice(0, i), q = i < 0 ? '' : file.slice(i + 1);
  let site = false;
  try { site = /<meta name="sd-mode" content="site"/.test(fs.readFileSync(path.join(root, p), 'utf8')); } catch (e) { /* dosya yok: sayfa 404 verir, hata olarak görünür */ }
  return { site, path: '/' + p + (site && !/(^|&)yalniz(=|&|$)/.test(q) ? '?' + (q ? q + '&' : '') + 'yalniz=1' : q ? '?' + q : '') };
}
/* kökte olmayan data/, vendor/, fonts/ dosyaları yayın klasöründen sunulur */
export const rooted = (root) => serve([['/', root], ['/', PUB]]);

/* ----- ok/FAIL satırları ----- */
export function checker() {
  const c = { n: 0, fails: 0 };
  c.ok = (cond, msg) => { c.n++; if (!cond) c.fails++; console.log((cond ? '  ok   ' : '  FAIL ') + msg); return !!cond; };
  /* bir bölümü çalıştırır; beklenmeyen bir hata bölümü yarıda keserse suit durmaz, bölüm başarısız sayılır */
  c.part = async (name, fn) => { console.log(name); try { await fn(); } catch (e) { c.ok(false, name + ': yarıda kaldı → ' + String(e && e.stack ? e.stack : e).split('\n').slice(0, 3).join(' | ')); } };
  return c;
}
