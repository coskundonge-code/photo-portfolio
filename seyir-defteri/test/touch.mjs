// Seyir Defteri — haritada dokunma ve tekerlek denemesi: node test/touch.mjs [kök]
// Telefon: tek parmakla sürüklemek haritayı oynatmaz (sayfa kayar) · iki parmak yakınlaştırır · yakınken tek parmak haritayı kaydırır · ülkeye dokununca kartı açılır · tam ekran.
// Masaüstü: kıta düğmesi, tekerlekle yakınlaştırma, imlecin koordinatı. Görüntüler test/out altına: m-zoomed, m-sa, m-full, d-eu, d-zoom.
// kök verilmezse yayındaki site sürümü (../public/seyir-defteri/app.html?yalniz=1); kural shot.mjs ile aynı.
import fs from 'fs';
import path from 'path';
import { OUT, pick, target, rooted, launch, open, ready, clean, until, sleep, checker, click } from './lib.mjs';

const C = checker(), ok = C.ok;
const T = pick(process.argv[2]), U = target(T.root, T.file);
const S = await rooted(T.root);
const browser = await launch();
fs.mkdirSync(OUT, { recursive: true });
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name + '.png') });
const tr = (page) => page.evaluate(() => document.querySelector('#wmap > g').getAttribute('transform') || 'yok');
/* "translate(x,y) scale(k)" → [x, y, k]; dönüşüm yoksa [0, 0, 1] */
const nums = (s) => { const a = /translate\(\s*([-\d.e]+)[\s,]+([-\d.e]+)\s*\)/.exec(s), b = /scale\(\s*([-\d.e]+)/.exec(s); return [a ? +a[1] : 0, a ? +a[2] : 0, b ? +b[1] : 1]; };
/* geçiş bitene dek bekler: dönüşüm art arda birkaç okumada aynı kalınca döner */
const settle = async (page) => { let last = await tr(page), same = 0; for (let i = 0; i < 150 && same < 5; i++) { await sleep(40); const now = await tr(page); same = now === last ? same + 1 : 0; last = now; } return last; };
const scrollTop = (page) => page.evaluate(() => Math.round(document.querySelector('#v-harita').scrollTop));

await C.part('telefon 390×760: dokunma (' + U.path + ')', async () => {
  const ctx = await browser.createBrowserContext();
  const page = await open(ctx, S.origin + U.path, { vp: { width: 390, height: 760, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, single: !U.site });
  ok(!!(await ready(page)), 'uygulama açıldı, harita çizildi');
  const cdp = await page.createCDPSession();
  const rect = await page.evaluate(() => { const r = document.querySelector('#wmap').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const cx = rect.x + rect.w * 0.52, cy = rect.y + rect.h * 0.35;
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p[0], y: p[1], id: i })) });
  // tek parmak sürükleme (yakınlaştırılmamışken): harita kıpırdamamalı, sayfa kayabilmeli
  const t0 = await tr(page), sc0 = await scrollTop(page), room = await page.evaluate(() => { const v = document.querySelector('#v-harita'); return v.scrollHeight - v.clientHeight; });
  await touch('touchStart', [[cx, cy]]); for (let i = 1; i <= 8; i++) { await touch('touchMove', [[cx, cy - i * 14]]); await sleep(16); } await touch('touchEnd', []);
  const sc1 = room > 40 ? await until(async () => { const s = await scrollTop(page); return s > sc0 ? s : false; }, 2000) : sc0;
  const t1 = await settle(page);
  ok(t1 === t0 && nums(t1)[2] === 1, 'tek parmakla sürüklemek haritayı oynatmadı → dönüşüm ' + t0 + ' → ' + t1);
  ok(room > 40 ? sc1 > sc0 : true, room > 40 ? 'sayfa parmakla kaydı → ' + sc0 + ' → ' + sc1 + ' px (kayacak yer ' + room + ' px)' : 'sayfa bu veride kaymaya gerek duymuyor (kayacak yer ' + room + ' px)');
  await page.evaluate(() => { document.querySelector('#v-harita').scrollTop = 0; });
  await until(async () => (await scrollTop(page)) === 0, 2000);
  // iki parmak: yakınlaştırma
  await touch('touchStart', [[cx - 20, cy], [cx + 20, cy]]);
  for (let i = 1; i <= 10; i++) { await touch('touchMove', [[cx - 20 - i * 9, cy], [cx + 20 + i * 9, cy]]); await sleep(16); }
  await touch('touchEnd', []);
  const t2 = await settle(page);
  ok(nums(t2)[2] > 1.5, 'iki parmak açınca harita yakınlaştı → ' + t2);
  // yakınken tek parmak: harita kaymalı
  await touch('touchStart', [[cx, cy]]); for (let i = 1; i <= 6; i++) { await touch('touchMove', [[cx + i * 10, cy + i * 6]]); await sleep(16); } await touch('touchEnd', []);
  const t3 = await settle(page), d = [nums(t3)[0] - nums(t2)[0], nums(t3)[1] - nums(t2)[1]];
  ok(Math.abs(nums(t3)[2] - nums(t2)[2]) < 0.01 && d[0] > 20 && d[1] > 10, 'yakınken tek parmak haritayı kaydırdı, ölçek aynı kaldı → ' + t3 + ' (kayma ' + d.map((x) => Math.round(x)).join(', ') + ')');
  await shot(page, 'm-zoomed');
  // dokunarak ülke seçme
  await click(page, '[data-act=cont][data-k=SA]');
  await until(async () => (await tr(page)) !== t3, 3000);
  const t4 = await settle(page);
  const br = await page.evaluate(() => { const r = document.querySelector('path[data-cc=BR]').getBoundingClientRect(); return [r.left + r.width * 0.55, r.top + r.height * 0.45]; });
  await page.touchscreen.tap(br[0], br[1]);
  const title = await until(() => page.evaluate(() => { const h = document.querySelector('#layer .sheet-h h2'); return h ? h.textContent.trim() : false; }), 5000);
  ok(t4 !== t3 && typeof title === 'string' && title.includes('Brezilya'), 'Güney Amerika’ya gidip Brezilya’ya dokununca kartı açıldı → ' + JSON.stringify(title) + ' (dönüşüm ' + t4 + ')');
  await sleep(350); // kart yerine otursun (görüntü için)
  await shot(page, 'm-sa');
  await click(page, '#layer [data-act=close]');
  await until(async () => !(await page.evaluate(() => !!document.querySelector('#layer').firstChild)), 3000);
  // tam ekran
  const mapH = () => page.evaluate(() => Math.round(document.querySelector('#mapbox').getBoundingClientRect().height));
  const full = () => page.evaluate(() => document.querySelector('#mw').classList.contains('full'));
  const h0 = await mapH();
  await click(page, '[data-act=full]');
  const h1 = await until(async () => { const h = await mapH(); return h > h0 * 1.5 ? h : false; }, 5000);
  ok((await full()) && h1 > h0 * 1.5, 'tam ekran: harita bölümü kapladı → harita yüksekliği ' + h0 + ' → ' + h1 + ' px');
  await settle(page);
  await sleep(350);
  await shot(page, 'm-full');
  await click(page, '[data-act=full]');
  ok(await until(async () => !(await full()) && (await mapH()) === h0, 3000), 'tam ekrandan çıkıldı → harita yüksekliği ' + (await mapH()) + ' px');
  clean(page, ok, 'telefon');
  await ctx.close();
});

await C.part('masaüstü 1366×820: kıta düğmesi ve tekerlek', async () => {
  const ctx = await browser.createBrowserContext();
  const page = await open(ctx, S.origin + U.path, { vp: { width: 1366, height: 820, deviceScaleFactor: 1 }, single: !U.site });
  ok(!!(await ready(page)), 'uygulama açıldı, harita çizildi');
  const t0 = await settle(page);
  await click(page, '[data-act=cont][data-k=EU]');
  await until(async () => (await tr(page)) !== t0, 3000);
  const t1 = await settle(page);
  ok(nums(t1)[2] > 1.5, 'Avrupa düğmesi haritayı yakınlaştırdı → ' + t1);
  await shot(page, 'd-eu');
  const home = await page.evaluate(() => document.querySelector('#coord').textContent);
  await page.mouse.move(560, 520);
  for (let i = 0; i < 9; i++) { await page.mouse.wheel({ deltaY: -240 }); await sleep(60); }
  await until(async () => (await tr(page)) !== t1, 3000);
  const t2 = await settle(page);
  ok(nums(t2)[2] > nums(t1)[2] * 1.5, 'tekerlek yakınlaştırdı → ' + t2);
  await page.mouse.move(566, 524);
  const coord = await until(() => page.evaluate(() => { const c = document.querySelector('#coord').textContent; return /^\d+°\d+′[KG] \d+°\d+′[DB]$/.test(c) ? c : false; }), 3000);
  ok(home.startsWith('EV · ') && !!coord, 'koordinat satırı: önce ev, imleç haritadayken imlecin yeri → ' + JSON.stringify(home) + ' → ' + JSON.stringify(coord));
  await shot(page, 'd-zoom');
  clean(page, ok, 'masaüstü');
  await ctx.close();
});

console.log(C.fails ? C.fails + ' KONTROL BAŞARISIZ (' + C.n + ' kontrolden)' : 'DOKUNMA DENEMESİ GEÇTİ (' + C.n + ' kontrol) — görüntüler: ' + OUT);
await browser.close(); S.close();
process.exit(C.fails ? 1 : 0);
