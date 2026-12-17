// Seyir Defteri — ekran görüntüsü aracı: node test/shot.mjs [kök] ['<adımlar JSON>'] [çıktı klasörü]   (npm run shots)
//   kök      sunulacak klasör ya da tek bir .html dosyası. Verilmezse (ya da '' ise) yayındaki site sürümü: ../public/seyir-defteri/app.html?yalniz=1
//            tek dosyalık sürüm için:  node test/shot.mjs dist '[{"name":"tek","w":1280,"h":800}]'
//   adımlar  [{ name, w, h, dpr, mobile, dark, owner, file, hash, wait, js, wait2 }]; verilmezse aşağıdaki ADIMLAR
//            owner: yönetici bayrağıyla (sahibi görünümü) · file: kökün altındaki başka bir sayfa ya da sorgu (örn. "app.html?gorunum=deniz")
//            js: görüntüden önce sayfada çalışacak ifade (sonucu yazılır), ardından wait2 ms beklenir
//   çıktı    varsayılan test/out
// Site sürümünde adrese yalniz=1 kendiliğinden eklenir; kökte olmayan data/, vendor/, fonts/ dosyaları yayın klasöründen sunulur.
import fs from 'fs';
import path from 'path';
import { OUT, pick, target, rooted, launch, open, ready, foreign, sleep } from './lib.mjs';

const ADIMLAR = [
  { name: 'harita-masaustu', w: 1280, h: 800, dpr: 1 },
  { name: 'harita-telefon', w: 390, h: 760, mobile: true },
  { name: 'karne-telefon', w: 390, h: 760, mobile: true, hash: 'karne' },
];
const T = pick(process.argv[2]);
let steps;
try { steps = process.argv[3] ? JSON.parse(process.argv[3]) : ADIMLAR; if (!Array.isArray(steps)) throw new Error('dizi değil'); } catch (e) { console.error('Adımlar okunamadı (JSON dizisi olmalı): ' + e.message); process.exit(2); }
const out = process.argv[4] ? path.resolve(process.argv[4]) : OUT;
fs.mkdirSync(out, { recursive: true });
const S = await rooted(T.root);
const browser = await launch();
const errors = [];
for (const st of steps) {
  const U = target(T.root, st.file || T.file);
  const ctx = await browser.createBrowserContext(); // her adım temiz: önceki adımın yönetici bayrağı ya da taslağı kalmaz
  const page = await open(ctx, S.origin + U.path + (st.hash ? '#' + st.hash : ''), { vp: { width: st.w || 1280, height: st.h || 800, deviceScaleFactor: st.dpr || 2, isMobile: !!st.mobile, hasTouch: !!st.mobile }, dark: !!st.dark, owner: !!st.owner, single: !U.site });
  if (!(await ready(page))) errors.push(st.name + ': uygulama açılmadı (' + U.path + ')');
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await sleep(st.wait || 400);
  if (st.js) { const res = await page.evaluate(st.js); if (res !== undefined) console.log(st.name, 'js →', JSON.stringify(res)); await sleep(st.wait2 || 900); }
  const f = path.join(out, st.name + '.png');
  await page.screenshot({ path: f, fullPage: false });
  console.log(f);
  for (const e of page.rec.err) errors.push(st.name + ': ' + e);
  if (U.site) for (const u of foreign(page)) errors.push(st.name + ': başka sunucuya istek ' + u);
  await ctx.close();
}
console.log(errors.length ? 'HATALAR:\n' + errors.join('\n') : 'konsol hatası yok');
await browser.close(); S.close();
process.exit(errors.length ? 1 : 0);
