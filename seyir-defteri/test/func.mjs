// Seyir Defteri — uçtan uca işlev testi, sahibinin akışları: node test/func.mjs   (Chrome başka yerdeyse CHROME_PATH=…)
// 1. bölüm  site sürümü, sahibi (/b/app.html?yalniz=1, localStorage.adminAuth = 'true'): düzenleme akışları ve yedek
// 2. bölüm  tek dosyalık sürüm (/tek/seyir-defteri.html): düzenle, "Siteyi verimle indir", çıkan dosyayı temiz bir tarayıcıda aç
// 3. bölüm  yayın turu: 1. bölümde inen yedek → makeSeed → build → ziyaretçinin gördüğü sayfa
// Sayfalar test/fixtures/seed.json'dan kurulur (43 ülke, 127 şehir, 14 yer, 2 örnek plan); yayındaki veriye bağlı değildir.
import fs from 'fs';
import path from 'path';
import { OUT, FIX, DESK, prepare, put, serve, tree, launch, open, clean, leftovers, until, checker, click, type, txt, count, has, shown, hash, tally, view, tabs, mapClick, go, stored, ready, countryReady, covered, download, fixture } from './lib.mjs';
import { build } from '../scripts/assemble.mjs';
import { makeSeed } from '../scripts/publish.mjs';

const C = checker(), ok = C.ok;
prepare();
const S = await serve(tree());
const browser = await launch();
const NOTE = 'Kutsal Vadi harikaydı <b>';
const FOTO = path.join(FIX, 'photos', 'fb2.png');
const editing = (t) => t.evaluate(() => document.querySelector('#app').classList.contains('editing'));
const note = async (t, cc) => { const s = await stored(t); return s && s.countries[cc] ? s.countries[cc].note : undefined; };
/* ülke sayfasında fotoğraf ekleme: düğme gizli dosya girdisini tıklar, dosya ona verilir */
async function addPhoto(page) {
  await page.evaluate(() => { window.__clicked = 0; document.querySelector('#f-photo').click = () => { window.__clicked++; }; });
  await click(page, '#v-ulke [data-act=addphoto]');
  const asked = await page.evaluate(() => window.__clicked);
  await (await page.$('#f-photo')).uploadFile(FOTO);
  await until(async () => (await count(page, '#v-ulke .photos img')) > 0);
  return asked;
}
let backup = null, backupText = '';

await C.part('1. site sürümü, sahibi: /b/app.html?yalniz=1', async () => {
  const ctx = await browser.createBrowserContext();
  const page = await open(ctx, S.origin + '/b/app.html?yalniz=1', { owner: true });
  await ready(page);
  ok((await tally(page)) === '43/127/14', 'başlangıç sayıları 43/127/14 → ' + (await tally(page)));
  ok((await page.evaluate(() => document.querySelector('#app').className)) === 'site owner' && (await shown(page, '#b-edit')) === 1 && (await tabs(page)) === 'harita,ulkeler,karne,planlar,album', 'sahibi olarak açıldı: #app.site.owner, Düzenle düğmesi ve beş sekme görünüyor → ' + (await page.evaluate(() => document.querySelector('#app').className)) + ' | ' + (await tabs(page)));
  await click(page, '#b-edit');
  await mapClick(page, 'PE');
  ok(((await txt(page, '#layer .sheet-h h2')) || '').includes('Peru'), 'haritadan Peru kartı açıldı → ' + (await txt(page, '#layer .sheet-h h2')));
  // kart #app'in dışında (#layer) durur: düzenlerken düğmeleri gerçekten çizilmeli, üstte olmalı ve gerçek fare tıklamasıyla çalışmalı
  const vb = await page.evaluate(() => { const b = document.querySelector('#layer [data-act=visit]'); if (!b) return null; const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y); return { x, y, w: Math.round(r.width), h: Math.round(r.height), hit: !!top && (top === b || b.contains(top)), layer: document.querySelector('#layer').className, edits: Array.from(document.querySelectorAll('#layer [data-edit]')).filter((e) => e.getClientRects().length > 0).length }; });
  ok(!!vb && vb.w > 0 && vb.h >= 44 && vb.hit && vb.layer === 'editing' && vb.edits > 0, 'düzenlerken ülke kartındaki “Gezdim” düğmesi çiziliyor, üstte ve en az 44 px (#layer.editing) → ' + JSON.stringify(vb));
  await page.mouse.click(vb ? vb.x : 0, vb ? vb.y : 0);
  ok(await until(async () => (await tally(page)).startsWith('44/')), 'Peru gezdim → ' + (await tally(page)));
  const kt = await page.evaluate(() => { const b = document.querySelector('#layer .vtog'); return b ? [b.getAttribute('data-act'), b.getAttribute('aria-pressed'), b.textContent.trim(), (document.querySelector('#layer .pill') || {}).textContent] : null; });
  ok(JSON.stringify(kt) === '["unvisit","true","Gezdim","Gezdim"]', 'kart güncellendi: tek düğme “Gezdim” açık (basınca çıkarır), durum “Gezdim” → ' + JSON.stringify(kt));
  await covered(page);
  await click(page, '#layer [data-act=country]');
  await countryReady(page, 'pe');
  ok((await hash(page)) === '#ulke-pe' && (await view(page)) === 'ulke', 'ülke sayfası #ulke-pe → ' + (await hash(page)) + ', açık bölüm ' + (await view(page)));
  ok((await count(page, '#cmap path.rg')) > 5, 'Peru bölgeleri çizildi: ' + (await count(page, '#cmap path.rg')));
  await type(page, '#cp-q', 'lim');
  const sug = await until(() => txt(page, '#cp-sugg button b'));
  ok(sug === 'Lima', 'şehir önerisi Lima → ' + sug);
  await click(page, '#cp-sugg button');
  ok(await until(async () => (await tally(page)) === '44/128/14'), 'Lima eklendi → ' + (await tally(page)));
  ok(await until(async () => (await count(page, '#cmap path.rg.on')) === 1), 'Lima bölgesi boyandı → ' + (await count(page, '#cmap path.rg.on')) + ' bölge boyalı');
  await covered(page);
  await click(page, '#b-pick');
  await until(() => page.evaluate(() => document.querySelector('#cp-map').classList.contains('picking')));
  const box = await page.evaluate(() => { const r = document.querySelector('#cmap').getBoundingClientRect(); return [r.left + r.width * 0.55, r.top + r.height * 0.6]; });
  await page.mouse.click(box[0], box[1]);
  ok(await until(() => has(page, '#pk-n')), 'haritadan seçim formu açıldı');
  await type(page, '#pk-n', 'Machu Picchu'); await page.select('#pk-k', 's'); await click(page, '[data-act=picksave]');
  ok(await until(async () => (await tally(page)) === '44/128/15'), 'haritadan yer eklendi → ' + (await tally(page)));
  await covered(page);
  const one = await page.evaluate(() => { const b = document.querySelector('#v-ulke .vtog'); return { tog: b ? [b.getAttribute('data-act'), b.getAttribute('aria-pressed'), b.textContent.trim()] : null, lv: document.querySelectorAll('[data-act=lv], .lvsel').length, secs: Array.from(document.querySelectorAll('#v-ulke .sec h2')).map((h) => h.textContent).join(), cov: (document.querySelector('#v-ulke .cov-t') || {}).textContent }; });
  ok(JSON.stringify(one.tog) === '["unvisit","true","Gezdim"]' && one.lv === 0 && one.secs.startsWith('Bölgeler,') && !/Tanışıklık/.test(one.secs) && /^2\/\d+bölgeye ayak bastım$/.test(one.cov || ''), 'ülke sayfasında tek durum: “Gezdim” açık, düzey seçimi yok, Bölgeler yalnızca sayı → ' + JSON.stringify(one));
  await type(page, '#cp-note', NOTE);
  await until(async () => (await note(page, 'PE')) === NOTE);
  await page.reload({ waitUntil: 'networkidle0' });
  await ready(page); await countryReady(page, 'pe');
  ok((await tally(page)) === '44/128/15', 'yenilemeden sonra veri duruyor → ' + (await tally(page)));
  ok((await page.evaluate(() => { const n = document.querySelector('#cp-note'); return n ? n.value : null; })) === NOTE, 'not saklandı → ' + JSON.stringify(await note(page, 'PE')));
  ok(await editing(page), 'düzenleme modu hatırlandı');
  ok((await page.evaluate(() => document.querySelector('#layer').className)) === 'editing', 'yenilemeden sonra #layer da düzenleme modunda (kart düğmeleri çizilebilsin)');
  // fotoğraf
  const asked = await addPhoto(page);
  ok((await count(page, '#v-ulke .photos img')) === 1 && asked === 1, 'fotoğraf eklendi → ' + (await count(page, '#v-ulke .photos img')) + ' fotoğraf (dosya seçici ' + asked + ' kez istendi)');
  await click(page, '#v-ulke .photos button');
  ok(await until(() => page.evaluate(() => { const i = document.querySelector('#lightbox img'); return !!i && i.naturalWidth > 0; })), 'fotoğraf büyük açıldı: ' + (await txt(page, '#lb-cap')));
  await click(page, '[data-act=lbclose]');
  // planlar
  await go(page, 'planlar');
  await until(async () => (await view(page)) === 'planlar');
  await click(page, '[data-act=plannew]');
  await until(() => has(page, '#pf-title'));
  await type(page, '#pf-title', 'Deneme planı'); await type(page, '#pf-q', 'japon');
  await until(() => has(page, '#pf-sugg [data-act="pf-ac"]'));
  await click(page, '#pf-sugg [data-act="pf-ac"]');
  await type(page, '#pf-q', 'sapporo');
  await until(() => has(page, '#pf-sugg [data-act="pf-as"]'));
  await click(page, '#pf-sugg [data-act="pf-as"]');
  ok((await count(page, '#pf-chips .chip')) === 2, 'plana ülke ve durak eklendi → ' + (await txt(page, '#pf-chips')));
  await click(page, '[data-act=plansave]');
  ok(await until(async () => (await count(page, '.plan')) === 3), 'plan kaydedildi (3 plan) → ' + (await count(page, '.plan')) + ' plan');
  const pid = await page.evaluate(() => { const p = Array.from(document.querySelectorAll('.plan')).find((x) => x.textContent.includes('Deneme')); const b = p && p.querySelector('[data-act=plandone]'); return b ? b.getAttribute('data-id') : ''; });
  await click(page, `[data-act=plandone][data-id="${pid}"]`);
  await until(() => has(page, '[data-act=plandone2]'));
  await click(page, '[data-act=plandone2]');
  await until(async () => (await count(page, '.plan')) === 2);
  await covered(page);
  await go(page, 'harita');
  await until(async () => (await view(page)) === 'harita');
  ok((await tally(page)) === '44/129/15', 'plan gittim → Sapporo eklendi, Japonya zaten gidilmiş: ' + (await tally(page)));
  // ekle penceresi
  await click(page, '[data-act=add]');
  await until(() => has(page, '#add-q'));
  await type(page, '#add-q', 'viyana');
  ok(await until(async () => ((await txt(page, '#add-r')) || '').includes('Viyana')), 'aramada Viyana (Türkçe ad) bulundu');
  await type(page, '#add-q', 'isviç');
  ok(await until(async () => ((await txt(page, '#add-r')) || '').includes('İsviçre')), 'aramada İsviçre bulundu');
  await type(page, '#add-q', 'porto');
  await until(() => has(page, '#add-r [data-act=addcity][data-cc=PT]'));
  await click(page, '#add-r [data-act=addcity][data-cc=PT]');
  ok(await until(async () => (await tally(page)) === '44/130/15'), 'Porto eklendi → ' + (await tally(page)));
  await covered(page);
  await click(page, '[data-act=close]');
  // yedek
  await click(page, '#b-set');
  await until(() => has(page, '#layer [data-act=export]'));
  await click(page, '#layer [data-act=export]');
  await until(() => page.evaluate(() => window.__dl.length > 0));
  const d = await download(page);
  try { backupText = d[1]; backup = JSON.parse(d[1]); } catch (e) { backup = null; }
  const exp = backup ? [d[0], backup.app, backup.v, Object.keys(backup.state.countries).length, backup.state.places.length, backup.photos.length] : d;
  ok(!!backup && /^seyir-defteri-yedek-\d{4}-\d\d-\d\d\.json$/.test(exp[0]) && exp[1] === 'seyir-defteri' && exp[2] === 1 && exp[3] === 44 && exp[4] === 145 && exp[5] === 1, 'yedek dosyası: ' + JSON.stringify(exp));
  await click(page, '[data-act=close]');
  // Peru'yu çıkar
  await go(page, 'ulke-pe');
  await countryReady(page, 'pe');
  // yerleri olan ülkeyi çıkarmak önce sayfa içi şeritle sorulur; Vazgeç düğmeyi geri getirir
  await click(page, '#v-ulke [data-act=unvisit]');
  const ask = await until(() => page.evaluate(() => { const c = document.querySelector('#v-ulke .confirm'); return c ? c.textContent : false; }));
  ok(ask === 'Peru çıkarılırsa eklediğim 2 yer de silinir.ÇıkarVazgeç' && (await tally(page)).startsWith('44/'), '“Gezdim” kapatılınca önce soruluyor (2 yer silinecek), sayılar değişmedi → ' + JSON.stringify(ask) + ', ' + (await tally(page)));
  await click(page, '#v-ulke [data-act=unvisitno]');
  ok(await until(() => page.evaluate(() => { const b = document.querySelector('#v-ulke .vtog'); return !document.querySelector('#v-ulke .confirm') && !!b && b.getAttribute('aria-pressed') === 'true' && document.activeElement === b; })) && (await tally(page)).startsWith('44/'), 'Vazgeç: şerit kalktı, “Gezdim” açık kaldı (odak düğmede), hiçbir şey silinmedi → ' + (await tally(page)));
  await click(page, '#v-ulke [data-act=unvisit]');
  await until(() => has(page, '#v-ulke [data-act=unvisit2]'));
  await click(page, '#v-ulke [data-act=unvisit2]');
  await until(async () => (await tally(page)).startsWith('43/'));
  ok((await page.evaluate(() => { const b = document.querySelector('#v-ulke .vtog'); return b ? [b.getAttribute('data-act'), b.getAttribute('aria-pressed'), b.textContent.trim()].join() : null; })) === 'visit,false,Gezdim', 'Çıkar: Peru gezdiklerimden çıktı, düğme kapalı (“Gezdim”, basınca ekler)');
  await go(page, 'harita');
  await until(async () => (await view(page)) === 'harita');
  ok((await tally(page)) === '43/129/14', 'Peru çıkarıldı (2 yeriyle) → ' + (await tally(page)));
  // indirilen yedek geri yüklenir: ülke, yerler, not ve fotoğraf yerine gelir
  if (backup) {
    fs.mkdirSync(OUT, { recursive: true });
    const yf = path.join(OUT, 'yedek.json'); fs.writeFileSync(yf, backupText);
    await (await page.$('#f-import')).uploadFile(yf);
    ok(await until(async () => (await tally(page)) === '44/130/15'), 'yedekten yükleme: sayılar geri geldi → ' + (await tally(page)) + ' (' + (await txt(page, '#toast')) + ')');
    await covered(page);
    await go(page, 'ulke-pe');
    await countryReady(page, 'pe');
    const back = await page.evaluate(() => ({ note: document.querySelector('#cp-note').value, lv: document.querySelector('#v-ulke .vtog').getAttribute('aria-pressed'), foto: Array.from(document.querySelectorAll('#v-ulke .photos img')).map((i) => i.getAttribute('src').slice(0, 23)) }));
    ok(back.note === NOTE && back.lv === 'true' && back.foto.length === 1 && back.foto[0] === 'data:image/jpeg;base64,', 'yedekten yükleme: Peru’nun notu, “Gezdim” durumu ve fotoğrafı yerinde → ' + JSON.stringify(back));
  }
  clean(page, ok, 'site sürümü, sahibi');
  await ctx.close();
});

await C.part('2. tek dosyalık sürüm: /tek/seyir-defteri.html', async () => {
  let ctx = await browser.createBrowserContext();
  const page = await open(ctx, S.origin + '/tek/seyir-defteri.html', { single: true });
  await ready(page);
  ok((await page.evaluate(() => document.querySelector('#app').className)) === 'solo' && (await tally(page)) === '43/127/14' && (await shown(page, '#b-edit')) === 1 && (await shown(page, '#b-draft')) === 0, 'tek dosya: #app.solo, Düzenle herkese açık, Taslak rozeti yok → ' + (await page.evaluate(() => document.querySelector('#app').className)) + ', ' + (await tally(page)));
  await click(page, '#b-edit');
  await mapClick(page, 'PE');
  // özgün (deniz) görünümde de: düzenlerken karttaki düğme çizilir ve gerçek fare tıklamasıyla çalışır
  const vb = await page.evaluate(() => { const b = document.querySelector('#layer [data-act=visit]'); if (!b) return null; const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y); return { x, y, w: Math.round(r.width), h: Math.round(r.height), hit: !!top && (top === b || b.contains(top)), layer: document.querySelector('#layer').className }; });
  ok(!!vb && vb.w > 0 && vb.h >= 38 && vb.hit && vb.layer === 'editing', 'tek dosya: düzenlerken ülke kartındaki “Gezdim” düğmesi çiziliyor ve üstte (#layer.editing) → ' + JSON.stringify(vb));
  await page.mouse.click(vb ? vb.x : 0, vb ? vb.y : 0);
  await until(async () => (await tally(page)).startsWith('44/'));
  await covered(page);
  await click(page, '#layer [data-act=country]');
  await countryReady(page, 'pe');
  await type(page, '#cp-q', 'lim');
  await until(() => has(page, '#cp-sugg button'));
  await click(page, '#cp-sugg button');
  await until(async () => (await tally(page)) === '44/128/14');
  await covered(page);
  await type(page, '#cp-note', NOTE);
  await until(async () => (await note(page, 'PE')) === NOTE);
  await addPhoto(page);
  ok((await tally(page)) === '44/128/14' && (await note(page, 'PE')) === NOTE && (await count(page, '#v-ulke .photos img')) === 1, 'tek dosyada düzenleme: Peru, Lima, not ve fotoğraf eklendi → ' + (await tally(page)) + ', ' + (await count(page, '#v-ulke .photos img')) + ' fotoğraf');
  await click(page, '#b-set');
  await until(() => has(page, '#layer [data-act=bake]'));
  await click(page, '#layer [data-act=bake]');
  await until(() => page.evaluate(() => window.__dl.length > 0), 30000);
  const baked = await download(page);
  ok(!!baked && baked[0] === 'index.html' && baked[1].length > 3e6, 'site dosyası üretildi: ' + (baked ? baked[0] + ', ' + (baked[1].length / 1e6).toFixed(2) + ' MB' : 'yok'));
  if (baked) put('tek/baked/index.html', baked[1]);
  clean(page, ok, 'tek dosya');
  await ctx.close();
  // gömülü çıktı başka bir tarayıcı bağlamında
  ctx = await browser.createBrowserContext();
  const p2 = await open(ctx, S.origin + '/tek/baked/index.html', { single: true, vp: DESK });
  await ready(p2);
  ok((await tally(p2)) === '44/128/14', 'gömülü site kendi verisiyle açıldı → ' + (await tally(p2)));
  const more = p2.rec.req.filter((u) => u.startsWith(S.origin + '/') && u !== S.origin + '/tek/baked/index.html');
  ok(more.length === 0, 'gömülü site ek dosya istemedi → ' + JSON.stringify(more));
  ok(!(await editing(p2)), 'ziyaretçi için düzenleme kapalı açılıyor');
  await go(p2, 'ulke-pe');
  await countryReady(p2, 'pe');
  ok(await until(() => p2.evaluate(() => { const L = document.querySelectorAll('#v-ulke .photos img'); return L.length === 1 && L[0].naturalWidth > 0; })), 'gömülü sitede fotoğraf var → ' + (await count(p2, '#v-ulke .photos img')));
  ok((await txt(p2, '#v-ulke .notev')) === NOTE && (await count(p2, '#v-ulke .notev *')) === 0, 'gömülü sitede not düz metin olarak görünüyor → ' + JSON.stringify(await txt(p2, '#v-ulke .notev')));
  await p2.screenshot({ path: path.join(OUT, 'baked-pe.png') });
  clean(p2, ok, 'gömülü site');
  await ctx.close();
  // tek dosyalık sürüm, doğrudan ülke sayfası
  ctx = await browser.createBrowserContext();
  const p3 = await open(ctx, S.origin + '/tek/seyir-defteri.html#ulke-ma', { single: true });
  await ready(p3); await countryReady(p3, 'ma');
  ok(await until(async () => (await count(p3, '#cmap path.rg.on')) === 5), 'tek dosyada Fas haritası: ' + (await count(p3, '#cmap path.rg.on')) + ' bölge boyalı');
  await p3.screenshot({ path: path.join(OUT, 'single-ma.png') });
  const ext = Array.from(new Set(p3.rec.req.filter((u) => !u.startsWith(S.origin + '/') && !u.startsWith('data:') && !u.startsWith('blob:')).map((u) => new URL(u).host))).sort().join(',');
  ok(ext === 'cdnjs.cloudflare.com,fonts.googleapis.com,fonts.gstatic.com' && p3.rec.req.filter((u) => u.startsWith(S.origin + '/')).length === 1, 'tek dosya yalnızca kitaplıkları ve yazı tiplerini dışarıdan ister, veri dosyası istemez → ' + ext);
  clean(p3, ok, 'tek dosya #ulke-ma');
  await ctx.close();
});

await C.part('3. yayın turu: sahibinin yedeği → makeSeed → build → ziyaretçi', async () => {
  if (!backup) { ok(false, 'yayın turu: 1. bölümde yedek alınamadı'); return; }
  const r = makeSeed(backup, { now: Date.now(), current: { seed: fixture(), files: [] } });
  const rep = r.report.join('\n');
  ok(Object.keys(r.seed.countries).length === 44 && r.seed.places.length === 145 && r.seed.rev === backup.state.t && r.seed.t === r.seed.rev && !('phDel' in r.seed) && !('lv' in r.seed.countries.PE) && r.seed.countries.PE.note === NOTE,
    'makeSeed tarayıcıdan inen yedeği kabul etti: 44 ülke, 145 yer, rev = yedeğin zamanı → ' + [Object.keys(r.seed.countries).length, r.seed.places.length, r.seed.rev === backup.state.t].join(', '));
  ok(backup.state.plans.length === 2 && r.seed.plans.length === 0 && /yedekteki 2 plan YAYINLANMIYOR/.test(rep), 'planlar yayınlanmadı (yedekte ' + backup.state.plans.length + ', yayında ' + r.seed.plans.length + ')');
  ok(r.photoList.length === 1 && r.photoFiles.length === 1 && /^photos\/[a-z0-9]{1,24}\.jpg$/.test(r.photoList[0].data) && r.photoList[0].cc === 'PE' && /Ülkeler: 1 eklendi, 0 çıktı/.test(rep) && /\+ Peru/.test(rep),
    'özet ve fotoğraf: Peru eklendi, 1 fotoğraf JPEG dosyası oldu → ' + JSON.stringify(r.photoList.map((p) => p.data)));
  put('y/app.html', build({ variant: 'site', seed: r.seed, photos: r.photoList }));
  for (const f of r.photoFiles) put('y/photos/' + f.file, f.bytes);
  const ctx = await browser.createBrowserContext();
  const page = await open(ctx, S.origin + '/y/app.html?yalniz=1');
  await ready(page);
  ok((await page.evaluate(() => document.querySelector('#app').className)) === 'site visitor' && (await tally(page)) === '44/130/15', 'yayınlanan sayfa ziyaretçide açıldı → ' + (await tally(page)));
  ok((await tabs(page)) === 'harita,ulkeler,karne,album', 'planlar yayınlanmadığı için Planlar sekmesi yok, fotoğraf olduğu için Albüm var → ' + (await tabs(page)));
  await go(page, 'ulke-pe');
  await countryReady(page, 'pe');
  const pe = await until(() => page.evaluate(() => { const L = document.querySelectorAll('#v-ulke .photos img'); return L.length === 1 && L[0].naturalWidth > 0 ? { src: L[0].getAttribute('src'), note: (document.querySelector('#v-ulke .notev') || {}).textContent, on: document.querySelectorAll('#cmap path.rg.on').length, how: document.querySelector('#v-ulke .cp-head .pill').textContent, cov: (document.querySelector('#v-ulke .cov-t b') || {}).textContent } : false; }));
  ok(!!pe && pe.src === r.photoList[0].data && pe.note === NOTE && pe.on === 2 && pe.how === 'Gezdim' && /^2\/\d+$/.test(pe.cov || ''), 'ziyaretçi Peru sayfasında notu, fotoğrafı (dosyadan), 2 boyalı bölgeyi ve tek durumu (“Gezdim”) görüyor → ' + JSON.stringify(pe));
  ok((await page.evaluate(() => localStorage.length)) === 0, 'ziyaretçi sayfası tarayıcıya bir şey yazmadı → localStorage.length ' + (await page.evaluate(() => localStorage.length)));
  clean(page, ok, 'yayınlanan sayfa');
  await ctx.close();
});

const left = leftovers();
ok(left.length === 0, 'bakılmamış konsol ya da sayfa hatası kalmadı' + (left.length ? ' → ' + left.join(' ; ') : ''));
console.log(C.fails ? C.fails + ' TEST BAŞARISIZ (' + C.n + ' kontrolden)' : 'TÜM TESTLER GEÇTİ (' + C.n + ' kontrol)');
await browser.close(); S.close();
process.exit(C.fails ? 1 : 0);
