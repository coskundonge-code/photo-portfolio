// Seyir Defteri — gömme köprüsünün gerçek sitedeki testi (Next.js sayfası + menü + çerçeve birlikte):
//   SD_HOST_URL=http://127.0.0.1:3000 node test/host.mjs
// Site ayrıca derlenip başlatılmış olmalı. Bu betik onu yalnızca gezer: hiçbir şey yayınlamaz, sunucuda bir şey
// değiştirmez (sahibi denemesi yalnızca bu tarayıcı oturumunun kendi belleğine yazar).
// Denetlenenler: yönlendirme kuralları (HTTP); menüden girip çıkma; bölümün kendi menü bağlantısına 1., 2., 3. basış
// (masaüstü menüsü ve telefon menüsü); router.push / back / refresh; site dışından değişen adres; Geri/İleri'de boşa
// giden basış olmaması; derin bağlantıda yenileme; hızlı girdi; bölümden çıkarken tıklama; menüden başka sayfaya basılır
// basılmaz gelen ikinci iş; tam sayfa gezinmesiyle çıkıp Geri (geri/ileri belleği); çerçevenin hiç yeniden kurulmaması;
// hatasız konsol.
// Her şey Navigation API varken ve gizliyken, ziyaretçi ve sahibi olarak ayrı ayrı koşulur (ikinci iş yarışı: ziyaretçi).
// Chrome yolu: CHROME_PATH (yoksa /opt/pw-browsers/chromium). Hata varsa çıkış kodu 1, adres verilmemişse 2.
import puppeteer from 'puppeteer-core';
import http from 'http';
import https from 'https';

const BASE = (process.env.SD_HOST_URL || '').replace(/\/+$/, '');
if (!/^https?:\/\/[^/]+$/.test(BASE)) {
  console.error('kullanım: SD_HOST_URL=http://127.0.0.1:3000 node test/host.mjs   (çalışan sitenin kök adresi; site ayrıca başlatılmış olmalı)');
  process.exit(2);
}
const SECTION = '/seyir-defteri', APP_URL = '/seyir-defteri/app.html';
const log = (...a) => console.log(...a);
let fails = 0, total = 0, skipped = 0;
const ok = (c, m) => { total++; if (!c) fails++; log((c ? '  ok   ' : '  FAIL ') + m); return !!c; };
const skip = (m) => { skipped++; log('  atla ' + m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* koşul sağlanana kadar bekler (sabit bekleme yerine); süre dolarsa false */
async function until(fn, ms = 15000) {
  const t0 = Date.now();
  for (;;) {
    let v = false;
    try { v = await fn(); } catch (e) { v = false; } // sayfa değişirken okuma düşebilir: yeniden dene
    if (v) return v;
    if (Date.now() - t0 > ms) return false;
    await sleep(20);
  }
}

/* ===== 0. Yönlendirme kuralları (tarayıcısız, düz HTTP) ===== */
function get(pathname, headers) {
  return new Promise((resolve, reject) => {
    const u = new URL(BASE + pathname);
    const req = (u.protocol === 'https:' ? https : http).request(u, { method: 'GET', headers: headers || {} }, (res) => {
      const parts = [];
      res.on('data', (c) => parts.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts).toString('utf8') }));
    });
    req.on('error', reject);
    req.setTimeout(30000, () => req.destroy(new Error('zaman aşımı: ' + pathname)));
    req.end();
  });
}
async function rules() {
  log('--- yönlendirme kuralları (HTTP)');
  let r = await get(APP_URL + '?gorunum=deniz&x=1', { 'Sec-Fetch-Dest': 'document' });
  ok(r.status === 307 && r.headers.location === SECTION + '?gorunum=deniz&x=1', 'app.html belge olarak istenince (Sec-Fetch-Dest: document) → 307, sorgu korunur → ' + r.status + ' ' + r.headers.location);
  r = await get(APP_URL, { 'Sec-Fetch-Dest': 'document' });
  ok(r.status === 307 && r.headers.location === SECTION, '… sorgusuz → 307 ' + SECTION + ' → ' + r.status + ' ' + r.headers.location);
  r = await get(APP_URL, { 'Sec-Fetch-Dest': 'iframe' });
  const csp = String(r.headers['content-security-policy'] || '');
  ok(r.status === 200 && /frame-ancestors 'self'/.test(csp) && /default-src 'self'/.test(csp) && /<div id="app"/.test(r.body), 'app.html çerçeve olarak istenince (Sec-Fetch-Dest: iframe) → 200, Content-Security-Policy başlığıyla → ' + r.status + ' “' + csp.slice(0, 60) + '…”');
  ok(r.headers['x-content-type-options'] === 'nosniff', '… X-Content-Type-Options: nosniff → ' + r.headers['x-content-type-options']);
  r = await get(APP_URL + '?yalniz=1', { 'Sec-Fetch-Dest': 'document' });
  ok(r.status === 200 && /<div id="app"/.test(r.body), 'app.html?yalniz=1 belge olarak → 200 (yönlendirilmez) → ' + r.status);
  r = await get(SECTION, { 'Sec-Fetch-Dest': 'document' });
  const tag = (/<iframe\b[^>]*>/.exec(r.body) || [''])[0];
  ok(r.status === 200 && /\bdata-sd-host\b/.test(tag) && tag.indexOf('src="' + APP_URL + '"') > 0, SECTION + ' sunucudan gelen HTML’de çerçeve var → ' + r.status + ' ' + tag.slice(0, 110));
}

/* ===== tarayıcı ===== */
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium', headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--disable-component-update', '--disable-background-networking'] });
const DESKTOP = { width: 1440, height: 900, deviceScaleFactor: 1 };
const PHONE = { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
/* her belgede (site sayfası ve çerçeve) en başta çalışır: belge kimliği, geçmiş çağrılarının ve olayların sayacı,
   pencereye sonradan takılan dinleyicilerin kaydı */
const INIT = (o) => {
  if (o.noNav) {
    try { delete window.navigation; } catch (e) { /* yok */ }
    try { if (window.navigation) Object.defineProperty(window, 'navigation', { value: undefined, configurable: true }); } catch (e) { /* yok */ }
  }
  if (o.owner) { try { localStorage.setItem('adminAuth', 'true'); } catch (e) { /* yok */ } }
  window.__mark = Math.random();
  const c = (window.__say = { push: 0, replace: 0, hash: 0, pop: 0, len0: history.length });
  ['pushState', 'replaceState'].forEach((k) => { const f = History.prototype[k]; History.prototype[k] = function () { c[k === 'pushState' ? 'push' : 'replace']++; return f.apply(this, arguments); }; });
  addEventListener('hashchange', () => { c.hash++; });
  /* __onPop: testin popstate anına bıraktığı iş. Bu dinleyici sitenin kendi dinleyicisinden önce takıldığı için iş,
     adres değişmiş ama site sayfayı henüz değiştirmemişken çalışır */
  addEventListener('popstate', () => { c.pop++; const f = window.__onPop; if (f) { window.__onPop = null; f(); } });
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
/* site sayfasında çalışır; çerçeveyi de oradan okur (aynı köken). self: uygulama çerçevesiz açılmış, kendisi okunur.
   known: site (Next.js) bu geçmiş kaydını tanıyor (history.state dolu). el / mark: çerçeve öğesinin ve belgelerin kimliği */
const READ = (self) => {
  const say = (w) => JSON.parse(JSON.stringify(w.__say || {}));
  const st = history.state, el = self ? null : document.querySelector('iframe[data-sd-host]');
  if (el && !el.__sd) el.__sd = Math.random();
  const top = {
    url: location.href.slice(location.origin.length), hash: location.hash, len: history.length, mark: window.__mark, say: say(window),
    known: !!st && typeof st === 'object' && Object.keys(st).length > 0, el: el ? el.__sd : null,
    ears: window.__ears ? [window.__ears.hashchange.length, window.__ears.currententrychange.length] : [-1, -1],
    nav: typeof window.navigation === 'object' && !!window.navigation, ready: !!(window.next && window.next.router && window.next.router.push),
  };
  let f = null;
  try {
    const w = self ? window : el && el.contentWindow;
    const d = w && w.document, app = d && d.querySelector('#app');
    if (app) {
      const v = Array.from(d.querySelectorAll('section.view')).find((x) => !x.hidden);
      const dr = d.querySelector('#b-draft'), h = d.querySelector('#v-ulke:not([hidden]) h1'), n = d.querySelector('#t-c');
      f = { hash: w.location.hash, cls: app.className, view: v ? v.id.slice(2) : '', cc: h ? h.textContent : '', n: n ? n.textContent : '', editing: app.classList.contains('editing'), draft: !!dr && !dr.hidden, off: Array.from(d.querySelectorAll('.tab[hidden]')).map((x) => x.getAttribute('data-tab')), mark: w.__mark, say: say(w) };
    }
  } catch (e) { /* çerçeve o an okunamıyor */ }
  return { top, f };
};
async function open(url, o = {}) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(o.phone ? PHONE : DESKTOP);
  const rec = { errors: [], hydration: [] };
  page.on('console', (m) => {
    const t = m.text();
    if (/hydrat|did not match|Minified React error #(418|419|421|422|423|425)\b/i.test(t)) rec.hydration.push(m.type() + ': ' + t.slice(0, 300));
    else if (m.type() === 'error') rec.errors.push('konsol: ' + t.slice(0, 300) + ' @ ' + String(m.location().url || '').slice(0, 120));
  });
  page.on('pageerror', (e) => rec.errors.push('sayfa hatası: ' + e.message));
  await page.evaluateOnNewDocument(INIT, { noNav: !!o.noNav, owner: !!o.owner });
  page.rec = rec; page.ctx = ctx; page.phone = !!o.phone;
  if (url) await page.goto(BASE + url, { waitUntil: 'load', timeout: 60000 });
  return page;
}
const shut = (page) => page.ctx.close();
async function state(page, self) {
  for (let i = 0; ; i++) {
    try { return await page.evaluate(READ, !!self); }
    catch (e) { if (i >= 150) throw e; await sleep(20); } // sayfa değişirken okuma düşebilir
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
    if (Date.now() - t0 > 15000) return s;
    await sleep(25);
  }
}
const inSection = (url) => url === SECTION || url.indexOf(SECTION + '#') === 0 || url.indexOf(SECTION + '?') === 0;
const viewOf = (hash) => (hash === '' || hash === '#harita' ? 'harita' : hash === '#ulkeler' || hash === '#karne' ? hash.slice(1) : /^#ulke-[a-z]{2}$/.test(hash) ? 'ulke' : null);
const up = (s) => !!s.f && /\bsite\b/.test(s.f.cls); // uygulama çerçevede açılmış
/* adres çubuğu = çerçevenin adresi = görünen bölüm */
const agree = (s, hash) => up(s) && s.top.url === SECTION + hash && s.f.hash === hash && s.f.view === viewOf(hash);
const consistent = (s) => up(s) && s.f.hash === s.top.hash && (viewOf(s.top.hash) === null || viewOf(s.top.hash) === s.f.view);
const screen = (s) => s.top.url.split('#')[0] + ' ' + (s.f ? s.f.view + ' ' + s.f.cc : '-');
const brief = (s) => JSON.stringify({ adres: s.top.url, uzunluk: s.top.len, tanıdık: s.top.known, cerceve: s.f ? s.f.hash : null, gorunum: s.f ? s.f.view : null });
const id = (x) => String(x).slice(2, 7); // kimliklerin kısa hâli (günlük için)
/* çerçevenin içindeki öğe: tıklama (masaüstü) ya da gerçek dokunuş (telefon); öğe yoksa bunu hata sayar */
async function inner(page, sel) {
  const at = await page.evaluate((q, tap) => {
    const fr = document.querySelector('iframe[data-sd-host]'), el = fr && fr.contentWindow.document.querySelector(q);
    if (!el) return null;
    if (!tap) { el.click(); return {}; }
    el.scrollIntoView({ block: 'center' });
    const a = fr.getBoundingClientRect(), b = el.getBoundingClientRect();
    return { x: a.left + b.left + b.width / 2, y: a.top + b.top + b.height / 2 };
  }, sel, page.phone);
  if (!at) { ok(false, 'öğe çerçevede yok: ' + sel); return false; }
  if (page.phone) await page.touchscreen.tap(at.x, at.y);
  return true;
}
const tab = (page, t) => inner(page, '.tab[data-tab=' + t + ']');
/* sitenin üst menüsündeki bağlantıya gerçek fareyle (telefonda dokunuşla) basar; telefonda önce menü düğmesi açılır.
   Menü bazı sayfalarda veriler gelince çizilir: görünene kadar beklenir */
async function menu(page, href) {
  const spot = () => page.evaluate((h) => {
    const nav = document.querySelector('nav');
    const a = nav && Array.from(nav.querySelectorAll('a[href="' + h + '"]')).find((x) => x.getClientRects().length);
    if (!a) return null;
    const r = a.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, href);
  const burger = () => page.evaluate(() => {
    const nav = document.querySelector('nav'), all = nav ? Array.from(nav.querySelectorAll('button')).filter((x) => x.getClientRects().length) : [];
    const btn = all.filter((x) => String(x.getAttribute('class')).split(/\s+/).indexOf('lg:hidden') >= 0).pop() || all[all.length - 1];
    if (!btn) return null;
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  let at = null, b = null;
  await until(async () => !!(at = await spot()) || (page.phone && !!(b = await burger())));
  if (!at && b) { await page.touchscreen.tap(b.x, b.y); await until(async () => !!(at = await spot()), 5000); }
  if (!at) { ok(false, 'menüde görünür bağlantı yok: ' + href); return false; }
  if (page.phone) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
  return true;
}
/* Geri / İleri: bir şey değişene ve (bölümdeysek) çerçeve adresle aynı bölümü gösterene kadar bekler.
   live: basış boşa gitmedi (ekranda başka bir şey var) */
async function press(page, dir) {
  const a = await state(page);
  await page.evaluate((d) => { history[d](); }, dir).catch(() => {});
  let b = a;
  const moved = await until(async () => { b = await state(page); return b.top.url !== a.top.url || b.top.mark !== a.top.mark; });
  const calm = moved && await until(async () => { b = await state(page); return inSection(b.top.url) ? consistent(b) && b.top.known : b.top.el === null; });
  return { a, b, live: !!calm && screen(a) !== screen(b) };
}
const clean = (page, what) => ok(page.rec.errors.length === 0 && page.rec.hydration.length === 0, what + ': sayfa hatası yok, konsol hatası yok, hydration uyarısı yok' +
  (page.rec.errors.length ? ' → ' + JSON.stringify(page.rec.errors.slice(0, 5)) : '') + (page.rec.hydration.length ? ' → ' + JSON.stringify(page.rec.hydration.slice(0, 5)) : ''));
const same = (a, b) => a[0] === b[0] && a[1] === b[1];

/* ===== 1. Büyük gezinti: menüden gir, bölüm değiştir, kendi bağlantısına üç kez bas, router, dış adres, menüden çık,
   sonra bütün geçmişi Geri ve İleri ile baştan sona yürü ===== */
async function journey(o, name, OTHER) {
  log('--- gezinti, masaüstü 1440×900 (' + name + ')');
  const page = await open(OTHER, o);
  let s = await settle(page, (x) => x.top.ready && x.top.el === null);
  const top0 = s.top.mark, len0 = s.top.len;
  ok(s.top.url === OTHER && s.top.ready && s.top.nav === !o.noNav, 'başlangıç: ' + OTHER + ', site etkileşime hazır, Navigation API ' + (s.top.nav ? 'var' : 'yok'));
  const E = [OTHER]; // beklenen geçmiş kayıtları (adresler), sırayla
  const at = (hash) => (x) => agree(x, hash) && x.top.len === len0 + E.length - 1 && x.top.known;
  const arrive = async (hash, what) => {
    E.push(SECTION + hash);
    const x = await settle(page, at(hash));
    ok(at(hash)(x) && x.top.mark === top0, what + ' → ' + brief(x) + (x.top.mark === top0 ? '' : ' SAYFA YENİDEN YÜKLENDİ'));
    return x;
  };
  /* menüden giriş */
  await menu(page, SECTION);
  s = await arrive('', 'menüdeki bağlantıyla giriş: harita, adreste bölüm yok, sayfa yeniden yüklenmedi');
  const fm = s.f ? s.f.mark : null, em = s.top.el, ears0 = s.top.ears;
  ok(up(s) && s.f.cls.indexOf(o.owner ? 'site owner' : 'site visitor') === 0, 'çerçevede ' + (o.owner ? 'sahibi' : 'ziyaretçi') + ' görünümü → ' + (s.f ? s.f.cls : '-'));
  ok(s.top.ears[0] >= 1 && s.top.ears[1] === (o.noNav ? 0 : 1), 'site sayfasına takılı dinleyiciler: hashchange ' + s.top.ears[0] + ', currententrychange ' + s.top.ears[1]);
  if (o.owner) await inner(page, '#b-edit');
  /* iki bölüm değişimi */
  await tab(page, 'ulkeler');
  s = await arrive('#ulkeler', 'Ülkeler sekmesi: adres #ulkeler, uzunluk +1');
  let cc = '';
  if (o.owner) {
    /* sahibi: gidilmemiş, planda da olmayan bir ülke seçilir ve “Gittim” denir → yayınlanmamış değişiklik (Taslak) */
    const pick = await page.evaluate(async () => {
      const d = document.querySelector('iframe[data-sd-host]').contentWindow.document;
      const codes = () => Array.from(d.querySelectorAll('#v-ulkeler [data-act=country]')).map((b) => b.getAttribute('data-cc'));
      const chip = (f) => { const b = d.querySelector('#l-f [data-act=filter][data-f=' + f + ']'); if (b) b.click(); return !!b; };
      const taken = codes();
      if (chip('p')) taken.push(...codes());
      chip('a');
      return codes().find((c) => taken.indexOf(c) < 0) || '';
    });
    cc = pick.toLowerCase();
    await inner(page, '#v-ulkeler [data-act=country][data-cc=' + pick + ']');
  } else {
    cc = await page.evaluate(() => { const b = document.querySelector('iframe[data-sd-host]').contentWindow.document.querySelector('#v-ulkeler [data-act=country]'); if (!b) return ''; b.click(); return b.getAttribute('data-cc').toLowerCase(); });
  }
  s = await arrive('#ulke-' + cc, 'listeden ülke (' + cc + '): adres #ulke-' + cc + ', uzunluk +1');
  const title = s.f ? s.f.cc : '';
  let keeps = () => true;
  if (o.owner) {
    const n0 = s.f.n;
    await until(() => page.evaluate(() => !!document.querySelector('iframe[data-sd-host]').contentWindow.document.querySelector('#v-ulke [data-act=visit]')));
    await inner(page, '#v-ulke [data-act=visit]');
    s = await settle(page, (x) => up(x) && x.f.draft && x.f.editing);
    const n1 = s.f.n;
    ok(s.f.editing && s.f.draft && n1 === String(+n0 + 1), 'sahibi: düzenleme açık, ülke eklendi (' + n0 + '→' + n1 + '), “Taslak” göründü');
    keeps = (x) => up(x) && x.f.editing && x.f.draft && x.f.n === n1;
  }
  /* bölümün kendi menü bağlantısına 1., 2., 3. basış: her seferinde harita ve bölümsüz adres */
  const back = ['#karne', '#ulkeler'];
  for (let i = 1; i <= 3; i++) {
    await menu(page, SECTION);
    s = await arrive('', 'kendi menü bağlantısına ' + i + '. basış: harita, adreste bölüm yok, yeni kayıt');
    if (i < 3) { await tab(page, back[i - 1].slice(1)); await arrive(back[i - 1], 'sekme (' + back[i - 1] + ')'); }
  }
  let p = await press(page, 'back');
  ok(p.live && agree(p.b, '#ulkeler') && p.b.top.len === s.top.len, '… ardından Geri → önceki bölüm (Ülkeler) → ' + brief(p.b));
  p = await press(page, 'forward');
  ok(p.live && agree(p.b, ''), '… İleri → harita → ' + brief(p.b));
  /* yönlendirici (router) çağrıları */
  await tab(page, 'karne');
  await arrive('#karne', 'sekme (#karne)');
  await page.evaluate((u) => { window.next.router.push(u); }, SECTION);
  s = await arrive('', 'router.push("' + SECTION + '"): harita, adreste bölüm yok');
  await page.evaluate(() => { window.next.router.back(); });
  E.pop();
  s = await settle(page, (x) => agree(x, '#karne') && x.top.known);
  ok(agree(s, '#karne') && s.top.len === len0 + E.length, 'router.back(): Karne → ' + brief(s));
  const refresh = async (hash, what) => {
    const r0 = (await state(page)).top.say.replace;
    await page.evaluate(() => { window.next.router.refresh(); });
    await until(async () => (await state(page)).top.say.replace > r0);
    const x = await quiet(page);
    ok(agree(x, hash) && x.top.known && x.top.mark === top0 && x.f.mark === fm && x.top.el === em, what + ' → ' + brief(x));
  };
  await refresh('#karne', 'router.refresh(): bölüm adreste kaldı (#karne), çerçeve yerinde');
  /* adres sitenin dışından değişirse (elle yazılan bölüm gibi): uygulama izler, site de kaydı öğrenir */
  await page.evaluate(() => { location.hash = 'ulkeler'; }); // router.push ile açılmış ilerideki kaydın yerine geçer
  s = await arrive('#ulkeler', 'adres dışarıdan #ulkeler yapıldı: uygulama izledi, site kaydı tanıdı');
  await refresh('#ulkeler', '… ardından router.refresh(): adres eskiye dönmedi (#ulkeler)');
  s = await state(page);
  ok(s.f.mark === fm && s.top.el === em && s.top.mark === top0, 'bölümün içindeki bütün gezintide çerçeve hiç yeniden kurulmadı (öğe ' + id(em) + '=' + id(s.top.el) + ', belge ' + id(fm) + '=' + id(s.f.mark) + ')');
  ok(same(s.top.ears, ears0), '… dinleyiciler çoğalmadı → ' + s.top.ears.join(', '));
  if (o.owner) ok(keeps(s), 'sahibi: düzenleme kipi, “Taslak” ve değişiklik bütün gezintide yerinde');
  clean(page, 'bölümün içinde');
  /* menüden çıkış */
  await menu(page, OTHER);
  E.push(OTHER);
  s = await settle(page, (x) => x.top.url === OTHER && x.top.el === null && x.top.len === len0 + E.length - 1);
  ok(s.top.url === OTHER && s.top.el === null && s.top.len === len0 + E.length - 1 && s.top.mark === top0, 'menüden çıkış: ' + OTHER + ', çerçeve kaldırıldı, sayfa yeniden yüklenmedi → ' + brief(s));
  ok(same(s.top.ears, [0, 0]), '… bölümden çıkınca site sayfasında dinleyici kalmadı → ' + s.top.ears.join(', '));
  /* bütün geçmişi Geri ile başa, İleri ile sona kadar yürü: her basışta adres = çerçeve = görünüm ve bir şey değişmeli */
  const N = E.length - 1;
  for (const dir of ['back', 'forward']) {
    let good = 0, f1 = null, e1 = null, steady = true;
    const trail = [];
    for (let k = 1; k <= N; k++) {
      const i = dir === 'back' ? N - k : k;
      p = await press(page, dir);
      const sec = inSection(E[i]);
      let b = p.b;
      if (sec && o.owner && !keeps(b)) b = await settle(page, keeps); // yeni kurulan çerçevede “Taslak” veriler yüklenince görünür
      let fine = p.live && b.top.url === E[i] && b.top.len === len0 + N && b.top.mark === top0;
      if (sec) {
        fine = fine && agree(b, E[i].slice(SECTION.length)) && b.top.known && (viewOf(b.top.hash) !== 'ulke' || b.f.cc === title) && (!o.owner || keeps(b));
        if (f1 === null) { f1 = b.f ? b.f.mark : 0; e1 = b.top.el; } else if (!b.f || b.f.mark !== f1 || b.top.el !== e1) steady = false;
      } else { fine = fine && b.top.el === null; f1 = null; }
      if (fine) good++; else log('       ' + (dir === 'back' ? 'Geri' : 'İleri') + ' ' + k + ': beklenen ' + E[i] + ' → ' + brief(b) + (p.live ? '' : ' (BOŞA GİDEN BASIŞ)'));
      trail.push(b.top.url.replace(SECTION, '') || '/');
    }
    ok(good === N, N + ' kez ' + (dir === 'back' ? 'Geri' : 'İleri') + ': boşa giden basış yok, her adımda adres = çerçeve = görünüm (' + good + '/' + N + ') → ' + trail.join(' '));
    ok(steady, '… bölümün içindeki adımlarda çerçeve yeniden kurulmadı');
  }
  /* derin bağlantıda yenileme, ardından Geri */
  p = await press(page, 'back');
  const before = p.b;
  await page.reload({ waitUntil: 'load' });
  s = await settle(page, (x) => agree(x, '#ulkeler') && x.top.known && x.top.mark !== before.top.mark);
  ok(agree(s, '#ulkeler') && s.top.mark !== before.top.mark && s.top.len === before.top.len, 'derin bağlantıda yenileme (' + SECTION + '#ulkeler): aynı bölüm, geçmiş uzamadı → ' + brief(s));
  p = await press(page, 'back');
  ok(p.live && agree(p.b, '#karne') && p.b.top.mark === s.top.mark, 'yenilemeden sonra Geri boşa gitmiyor: Karne → ' + brief(p.b));
  p = await press(page, 'forward');
  ok(p.live && agree(p.b, '#ulkeler'), 'İleri → Ülkeler → ' + brief(p.b));
  clean(page, 'gezinti');
  await shut(page);
  return cc;
}

/* ===== 2. Telefon: menü düğmesi açılır, bağlantıya dokunulur ===== */
async function phoneTrip(o, name, OTHER) {
  log('--- telefon menüsü 390×844 (' + name + ')');
  const page = await open(OTHER, Object.assign({ phone: true }, o));
  let s = await settle(page, (x) => x.top.ready && x.top.el === null);
  const top0 = s.top.mark, len0 = s.top.len, E = [OTHER];
  const at = (hash) => (x) => agree(x, hash) && x.top.len === len0 + E.length - 1 && x.top.known;
  const arrive = async (hash, what) => {
    E.push(SECTION + hash);
    const x = await settle(page, at(hash));
    ok(at(hash)(x) && x.top.mark === top0, what + ' → ' + brief(x) + (x.top.mark === top0 ? '' : ' SAYFA YENİDEN YÜKLENDİ'));
    return x;
  };
  await menu(page, SECTION);
  s = await arrive('', 'telefon menüsünden giriş: harita');
  const fm = s.f ? s.f.mark : null, em = s.top.el;
  const tabs = ['karne', 'ulkeler', 'karne'];
  for (let i = 1; i <= 3; i++) {
    await tab(page, tabs[i - 1]);
    await arrive('#' + tabs[i - 1], 'dokunarak sekme (#' + tabs[i - 1] + ')');
    await menu(page, SECTION);
    s = await arrive('', 'telefon menüsünden kendi bağlantısına ' + i + '. basış: harita, adreste bölüm yok');
  }
  ok(s.f.mark === fm && s.top.el === em, 'çerçeve hiç yeniden kurulmadı (öğe ' + id(em) + '=' + id(s.top.el) + ', belge ' + id(fm) + '=' + id(s.f.mark) + ')');
  const N = E.length - 1;
  for (const dir of ['back', 'forward']) {
    let good = 0;
    const trail = [];
    for (let k = 1; k <= N; k++) {
      const i = dir === 'back' ? N - k : k, p = await press(page, dir), b = p.b;
      const fine = p.live && b.top.url === E[i] && b.top.mark === top0 && (inSection(E[i]) ? agree(b, E[i].slice(SECTION.length)) && b.top.known : b.top.el === null);
      if (fine) good++; else log('       ' + (dir === 'back' ? 'Geri' : 'İleri') + ' ' + k + ': beklenen ' + E[i] + ' → ' + brief(b) + (p.live ? '' : ' (BOŞA GİDEN BASIŞ)'));
      trail.push(b.top.url.replace(SECTION, '') || '/');
    }
    ok(good === N, N + ' kez ' + (dir === 'back' ? 'Geri' : 'İleri') + ': boşa giden basış yok (' + good + '/' + N + ') → ' + trail.join(' '));
  }
  clean(page, 'telefon');
  await shut(page);
}

/* ===== 3. Hızlı girdi, sitenin içinde ===== */
const SEQ = ['ulkeler', 'karne', 'harita', 'ulkeler', 'harita', 'karne', 'ulkeler', 'karne', 'harita', 'karne', 'ulkeler', 'harita', 'karne', 'harita', 'ulkeler', 'karne', 'ulkeler', 'harita', 'ulkeler', 'karne'];
async function rapid(o, name) {
  log('--- hızlı girdi (' + name + ')');
  const page = await open(SECTION + '#karne', o);
  const s0 = await settle(page, (x) => agree(x, '#karne') && x.top.known && x.top.ready);
  ok(agree(s0, '#karne') && s0.top.say.push === 0 && s0.top.len === s0.top.say.len0, 'derin bağlantıyla açılış (' + SECTION + '#karne): Karne, geçmişe kayıt eklenmedi → ' + brief(s0));
  const took = await page.evaluate((seq) => new Promise((res) => {
    const d = document.querySelector('iframe[data-sd-host]').contentWindow.document, t = performance.now();
    let i = 0;
    const step = () => { d.querySelector('.tab[data-tab=' + seq[i++] + ']').click(); if (i >= seq.length) res(performance.now() - t); else setTimeout(step, 10); };
    step();
  }), SEQ);
  let s = await settle(page, (x) => agree(x, '#karne') && x.top.len === s0.top.len + 20 && x.top.known);
  ok(took < 1000 && agree(s, '#karne') && s.top.len === s0.top.len + 20 && s.top.say.push === 20 && s.f.say.push === 0, '20 bölüm değişimi ' + Math.round(took) + ' ms içinde: 20 yeni kayıt, son durum adresle aynı → ' + brief(s));
  const want = SEQ.slice(0, 19).reverse().map((x) => '#' + x).concat(['#karne']);
  const trail = [];
  let live = 0;
  for (let i = 0; i < 20; i++) { const p = await press(page, 'back'); if (p.live && consistent(p.b) && p.b.top.known) live++; trail.push(p.b.top.hash + (p.b.f && p.b.f.hash === p.b.top.hash ? '' : '!')); }
  ok(JSON.stringify(trail) === JSON.stringify(want) && live === 20, '20 Geri: her basış başka bir bölüm, her adımda adres = çerçeve = görünüm (' + live + '/20) → ' + trail.join(' '));
  /* beklemeden basışlar: tarayıcı kaçını işlerse işlesin sonunda adres, çerçeve ve görünüm aynı olmalı; sayfa yeniden yüklenmemeli */
  for (const dir of ['forward', 'back']) {
    const pop0 = (await state(page)).top.say.pop;
    await page.evaluate((d) => new Promise((res) => { let i = 0; const step = () => { history[d](); if (++i < 20) setTimeout(step, 20); else res(); }; step(); }), dir);
    await settle(page, (x) => consistent(x) && x.top.say.pop >= pop0 + 20);
    const e = await quiet(page);
    ok(consistent(e) && inSection(e.top.url) && e.top.known && e.top.mark === s0.top.mark && e.f.mark === s0.f.mark && e.top.len === s0.top.len + 20, 'beklemeden art arda 20 ' + (dir === 'forward' ? 'İleri' : 'Geri') + ': sonunda adres = çerçeve = görünüm, hiçbir şey yeniden yüklenmedi → ' + brief(e) + ' (popstate +' + (e.top.say.pop - pop0) + ')');
  }
  clean(page, 'hızlı girdi');
  await shut(page);
}

/* ===== 4. Bölümden Geri ile çıkarken tıklama: adres çoktan öteki sayfanınkidir, ama site sayfayı değiştirene kadar
   (öteki sayfanın verisini beklerken bu an uzar) çerçeve yerindedir. O andaki tıklama öteki sayfanın adresine ve
   geçmişine dokunmamalı ===== */
async function leaving(o, name, OTHER) {
  log('--- bölümden çıkarken tıklama (' + name + ')');
  const page = await open(OTHER, o);
  let s = await settle(page, (x) => x.top.ready && x.top.el === null);
  const top0 = s.top.mark, len0 = s.top.len;
  await menu(page, SECTION);
  s = await settle(page, (x) => agree(x, '') && x.top.known && x.top.len === len0 + 1);
  const push0 = s.top.say.push;
  /* popstate anı: adres değişmiş, site sayfayı henüz değiştirmemiş → çerçevedeki Karne sekmesine tıklanır */
  const hit = await page.evaluate(() => new Promise((res) => {
    window.__onPop = () => {
      const fr = document.querySelector('iframe[data-sd-host]'), b = fr && fr.contentWindow.document.querySelector('.tab[data-tab=karne]');
      const url = location.href.slice(location.origin.length);
      if (b) b.click();
      res({ clicked: !!b, url });
    };
    history.back();
  }));
  await settle(page, (x) => x.top.el === null);
  s = await quiet(page);
  ok(hit.clicked && hit.url === OTHER, 'Geri basıldığı anda (adres ' + hit.url + ', çerçeve henüz yerinde) çerçevedeki sekmeye tıklandı');
  ok(s.top.url === OTHER && s.top.el === null && s.top.say.push === push0 && s.top.len === len0 + 1 && s.top.mark === top0, '… öteki sayfanın adresi olduğu gibi kaldı, geçmişine kayıt eklenmedi → ' + brief(s) + ' (pushState ' + push0 + '→' + s.top.say.push + ')');
  const p = await press(page, 'forward');
  ok(p.live && agree(p.b, '') && p.b.top.known && p.b.top.len === len0 + 1, '… İleri → bölüm yerinde duruyor: harita → ' + brief(p.b));
  clean(page, 'çıkarken tıklama');
  await shut(page);
}

/* ===== 5. Menüden başka sayfaya basılır basılmaz gelen ikinci iş (çerçevede sekmeye tıklama ya da adrese yazılan
   bölüm). Site o sırada öteki sayfayı arka planda hazırlıyordur; ikinci iş hazırlığın hangi anına denk gelirse gelsin
   son yapılan iş geçerli olmalı, iki işin yarısı birden uygulanmamalı: adres bölümü gösterirken ekranda öteki sayfa
   kalmamalı, öteki sayfa bir an görünüp çerçeve baştan kurulmamalı, geçmişe aynı adres iki kez yazılmamalı.
   İkinci iş önce aynı görevin içinde (araya hiç ya da yalnız mikro görev girerek) yapılır; sonra işlemci yavaşlatılıp
   birkaç ms arayla: yavaşlatma, sitenin öteki sayfayı hazırladığı kısacık anı yakalanabilir kılar. Aradaki süre
   bekleme değil, iki iş arasına bilerek konan boşluktur; beklenen sonuç ikinci işin yapıldığı andaki adrese göre seçilir.
   Sayfa önce öteki adreste açılır: site o sayfanın verisini elinde tutar, menüye basılınca ağı beklemeden hazırlamaya başlar */
const RACES = [['hash', { ticks: 0 }], ['hash', { ticks: 50 }], ['tab', { ticks: 0 }], ['tab', { ticks: 50 }],
  ['tab', { ms: 0, cpu: 20 }], ['tab', { ms: 15, cpu: 20 }], ['tab', { ms: 40, cpu: 20 }], ['hash', { ms: 15, cpu: 20 }]];
async function racing(o, name, OTHER) {
  log('--- menüden çıkarken ikinci iş (' + name + ')');
  const page = await open(OTHER, o);
  let s = await settle(page, (x) => x.top.ready && x.top.el === null);
  const top0 = s.top.mark;
  const cdp = await page.createCDPSession();
  const slow = (rate) => cdp.send('Emulation.setCPUThrottlingRate', { rate });
  const enter = async () => {
    await menu(page, SECTION);
    await settle(page, (x) => agree(x, '') && x.top.known);
    await tab(page, 'ulkeler');
    return settle(page, (x) => agree(x, '#ulkeler') && x.top.known);
  };
  s = await enter();
  let stayed = 0;
  for (const [mode, gap] of RACES) {
    const a = s;
    const what = 'menüden ' + OTHER + ', ' + (gap.ms !== undefined ? gap.ms + ' ms sonra (işlemci ' + gap.cpu + ' kat yavaşken)' : gap.ticks ? 'aynı görevde ' + gap.ticks + ' mikro görev sonra' : 'hemen ardından') +
      (mode === 'tab' ? ' çerçevede Karne sekmesine tıklama' : ' adrese #karne yazılması');
    if (gap.cpu) await slow(gap.cpu);
    const hit = await page.evaluate((other, mode, gap) => new Promise((res) => {
      const nav = document.querySelector('nav');
      const link = nav && Array.from(nav.querySelectorAll('a[href="' + other + '"]')).find((x) => x.getClientRects().length);
      if (!link) { res(null); return; }
      const second = () => {
        const fr = document.querySelector('iframe[data-sd-host]'), b = fr && fr.contentWindow.document.querySelector('.tab[data-tab=karne]');
        const url = location.href.slice(location.origin.length);
        if (mode === 'hash') location.hash = 'karne'; else if (b) b.click();
        res({ url, frame: !!b });
      };
      link.click();
      if (gap.ms !== undefined) setTimeout(second, gap.ms);
      else if (!gap.ticks) second();
      else { let p = Promise.resolve(); for (let i = 0; i < gap.ticks; i++) p = p.then(() => {}); p.then(second); }
    }), OTHER, mode, gap);
    if (gap.cpu) await slow(1);
    if (!hit) { ok(false, what + ': menüde görünür bağlantı yok: ' + OTHER); break; }
    if (inSection(hit.url) && (mode === 'hash' || hit.frame)) {
      /* ikinci iş, öteki sayfa görünmeden yapıldı: geçerli olan odur */
      await settle(page, (x) => agree(x, '#karne') && x.top.known && x.top.len === a.top.len + 1);
      s = await quiet(page, 500);
      const pushes = s.top.say.push - a.top.say.push;
      ok(agree(s, '#karne') && s.top.known && s.top.len === a.top.len + 1 && pushes === (mode === 'tab' ? 1 : 0) && s.top.el === a.top.el && s.f.mark === a.f.mark && s.top.mark === top0,
        what + ': son iş geçerli — Karne, tek yeni kayıt, öteki sayfa hiç görünmedi, çerçeve yerinde → ' + brief(s) + ' (uzunluk +' + (s.top.len - a.top.len) + ', pushState +' + pushes + ', çerçeve ' + (s.top.el === a.top.el && s.f && s.f.mark === a.f.mark ? 'aynı' : 'YENİDEN KURULDU') + ')');
      stayed++;
      await tab(page, 'ulkeler');
      s = await settle(page, (x) => agree(x, '#ulkeler') && x.top.known && x.top.len === a.top.len + 2);
    } else {
      /* öteki sayfa çoktan görünmüştü: ikinci iş ona yapıldı (sekme artık yok; yazılan bölüm öteki sayfanın adresine eklenir) */
      const want = OTHER + (mode === 'hash' ? '#karne' : '');
      await settle(page, (x) => x.top.url === want && x.top.el === null);
      s = await quiet(page, 500);
      ok(s.top.url === want && s.top.el === null && s.top.len === a.top.len + (mode === 'hash' ? 2 : 1) && s.top.mark === top0, what + ': öteki sayfa çoktan görünmüştü — temiz biçimde orada kalındı → ' + brief(s));
      s = await enter();
    }
  }
  log('  bilgi ' + RACES.length + ' denemenin ' + stayed + ' tanesinde ikinci iş öteki sayfa görünmeden yetişti');
  clean(page, 'çıkarken ikinci iş');
  await shut(page);
}

/* ===== 6. Tam sayfa gezinmesiyle çıkıp Geri (dış bağlantıya gidip dönmek gibi): tarayıcı sayfayı ya belleğinden
   (bfcache) geri getirir ya yeniden yükler; ikisinde de bölüm yerinde olmalı, gezinme sürmeli ===== */
async function hard(o, name, OTHER) {
  log('--- tam sayfa gezinmesiyle çıkıp Geri (' + name + ')');
  const page = await open(SECTION, o);
  await settle(page, (x) => agree(x, '') && x.top.known && x.top.ready);
  await tab(page, 'karne');
  const a = await settle(page, (x) => agree(x, '#karne') && x.top.known);
  await page.evaluate((u) => { location.href = u; }, OTHER);
  let s = await settle(page, (x) => x.top.url === OTHER && x.top.mark !== a.top.mark && x.top.ready);
  ok(s.top.url === OTHER && s.top.mark !== a.top.mark, 'tam sayfa gezinmesi: ' + OTHER + ' yeni belge olarak açıldı');
  let p = await press(page, 'back');
  const kept = p.b.top.mark === a.top.mark;
  ok(p.live && agree(p.b, '#karne') && p.b.top.known && same(p.b.top.ears, a.top.ears), 'Geri: bölüm yerinde (Karne), ' + (kept ? 'sayfa bellekten geri geldi' : 'sayfa yeniden yüklendi') + ', dinleyiciler çoğalmadı (' + p.b.top.ears.join(', ') + ') → ' + brief(p.b));
  p = await press(page, 'back');
  ok(p.live && agree(p.b, '') && p.b.top.known, '… Geri → harita → ' + brief(p.b));
  await tab(page, 'ulkeler');
  s = await settle(page, (x) => agree(x, '#ulkeler') && x.top.known);
  ok(agree(s, '#ulkeler') && s.top.known && s.top.len === a.top.len, '… sekme çalışıyor (Ülkeler) → ' + brief(s));
  await menu(page, SECTION);
  s = await settle(page, (x) => agree(x, '') && x.top.known && x.top.len === a.top.len + 1);
  ok(agree(s, '') && s.top.known && s.top.len === a.top.len + 1, '… bölümün kendi menü bağlantısı çalışıyor: harita, yeni kayıt → ' + brief(s));
  clean(page, 'tam sayfa gezinmesi');
  await shut(page);
}

/* ===== 7. Derin bağlantı, gizli sekme, çerçevesiz açılış ===== */
async function edges(o, name, cc) {
  log('--- derin bağlantı ve kenar durumlar (' + name + ')');
  let page = await open(SECTION + '#ulke-' + cc, o);
  let s = await settle(page, (x) => agree(x, '#ulke-' + cc) && x.top.known);
  ok(agree(s, '#ulke-' + cc) && s.top.say.push === 0 && s.top.len === s.top.say.len0, 'derin bağlantı ' + SECTION + '#ulke-' + cc + ': ülke sayfası, geçmişe kayıt eklenmedi → ' + brief(s));
  const off = s.f ? s.f.off : [];
  if (!o.owner && off.length) {
    /* ziyaretçide gizli sekme: harita; adres #harita olur, fazladan kayıt yok */
    const before = s;
    await page.evaluate((h) => { location.hash = h; }, off[0]);
    s = await settle(page, (x) => agree(x, '#harita') && x.top.known);
    ok(agree(s, '#harita') && s.top.len === before.top.len + 1 && s.top.say.push === before.top.say.push, 'gizli sekme #' + off[0] + ' → harita, adres #harita, fazladan kayıt yok → ' + brief(s));
    const p = await press(page, 'back');
    ok(p.live && agree(p.b, '#ulke-' + cc), '… Geri → ülke sayfası → ' + brief(p.b));
  } else if (!o.owner) skip('bu sitede ziyaretçiden gizlenen sekme yok (planlar ve albüm dolu): gizli sekme denemesi yapılmadı');
  /* tanınmayan bölüm (bir sekmedeyken): görünüm değişmez, adres yazıldığı gibi kalır, site kaydı yine tanır */
  await tab(page, 'karne');
  const b0 = await settle(page, (x) => agree(x, '#karne') && x.top.known);
  await page.evaluate(() => { location.hash = 'abc'; });
  await settle(page, (x) => up(x) && x.f.hash === '#abc' && x.top.known);
  s = await quiet(page);
  ok(s.top.url === SECTION + '#abc' && s.f.hash === '#abc' && s.f.view === b0.f.view && s.top.known && s.top.say.push === b0.top.say.push && s.top.mark === b0.top.mark, 'tanınmayan bölüm #abc: görünüm değişmedi, adres yazıldığı gibi, döngü yok → ' + brief(s));
  clean(page, 'kenar durumlar');
  await shut(page);
}
async function unframed() {
  log('--- çerçevesiz açılış (tarayıcıda)');
  let page = await open(APP_URL + '#karne');
  let s = await settle(page, (x) => agree(x, '#karne'));
  ok(agree(s, '#karne'), 'tarayıcıda ' + APP_URL + '#karne → ' + SECTION + '#karne, menülü sayfada Karne → ' + brief(s));
  clean(page, 'çerçevesiz açılış');
  await shut(page);
  page = await open(APP_URL + '?yalniz=1#karne');
  s = await settle(page, (x) => up(x) && x.f.view === 'karne', true);
  ok(s.top.url === APP_URL + '?yalniz=1#karne' && up(s) && s.f.view === 'karne', '?yalniz=1 yerinde kalır, uygulama tek başına açılır → ' + s.top.url);
  await page.evaluate(() => document.querySelector('.tab[data-tab=ulkeler]').click());
  const b = await settle(page, (x) => up(x) && x.f.view === 'ulkeler', true);
  ok(b.top.url === APP_URL + '?yalniz=1#ulkeler' && b.top.len === s.top.len + 1, '… sekme kendi adresini değiştirir → ' + b.top.url);
  await shut(page);
}

try {
  await rules();
  /* menüden girip çıkmak için öteki sayfa: menüde varsa /about, yoksa /contact, yoksa ilk iç bağlantı */
  const probe = await open(SECTION);
  await settle(probe, (x) => up(x));
  const links = await probe.evaluate(() => { const nav = document.querySelector('nav'); return nav ? Array.from(nav.querySelectorAll('a[href^="/"]')).map((a) => a.getAttribute('href')) : []; });
  await shut(probe);
  const OTHER = ['/about', '/contact'].find((h) => links.indexOf(h) >= 0) || links.find((h) => h !== '/' && h.indexOf(SECTION) !== 0 && !/[?#]/.test(h)) || '';
  if (!ok(!!OTHER && links.indexOf(SECTION) >= 0, 'menüde bölümün bağlantısı ve başka bir sayfa var → ' + SECTION + ', ' + OTHER)) throw new Error('menü okunamadı: ' + JSON.stringify(links));
  let cc = '';
  for (const o of [{ noNav: false, owner: false }, { noNav: true, owner: false }, { noNav: false, owner: true }, { noNav: true, owner: true }]) {
    const name = (o.noNav ? 'Navigation API gizli' : 'Navigation API var') + ', ' + (o.owner ? 'sahibi' : 'ziyaretçi');
    log('===== ' + name + ' =====');
    const c = await journey(o, name, OTHER);
    if (!o.owner) cc = c;
    await phoneTrip(o, name, OTHER);
    await rapid(o, name);
    await leaving(o, name, OTHER);
    if (!o.owner) await racing(o, name, OTHER);
    await hard(o, name, OTHER);
    await edges(o, name, cc || c);
  }
  log('===== köprünün dışında kalan hâller =====');
  await unframed();
} catch (e) {
  fails++;
  log('  FAIL beklenmeyen hata: ' + (e && e.stack ? e.stack : e));
} finally {
  await browser.close();
}
log(fails ? 'site testi: ' + fails + ' BAŞARISIZ (' + total + ' denetimden)' : 'site testi: hepsi geçti (' + total + ' denetim' + (skipped ? ', ' + skipped + ' atlandı' : '') + ')');
process.exit(fails ? 1 : 0);
