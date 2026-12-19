// Seyir Defteri — site sürümünün testi: node test/site.mjs   (Chrome başka yerdeyse CHROME_PATH=…)
// 1 ziyaretçi (plansız, fotoğrafsız) · 2 ziyaretçi (planlı, fotoğraflı) · 3 sitede sahibi + kötü niyetli yedek
// 4 çerçevesiz açılış asıl sayfaya gider · 5 site sayfasının içinde (iframe) adres eşlemesi · 6 her sürüm, masaüstü ve telefon
// 7 kötü niyetli yedek yayın aracından geçip yayınlanırsa ziyaretçinin gördüğü · 8 boş veri yayınlanırsa ziyaretçinin gördüğü (dört sekme)
// 9 gece haritası: düz harita, sayı bandı ve dili, işaretler düğmesi, ?harita=gri ile eski görünüm
// Sayfalar test/fixtures/seed.json'dan kurulur; yayındaki veriye bağlı değildir. Site sürümü hiçbir sayfada yerel sunucunun dışına çıkmamalı.
// Yalnızca bazı bölümler: node test/site.mjs 3 5
import fs from 'fs';
import path from 'path';
import { OUT, FIX, PHONE, DESK, prepare, fixture, put, serve, tree, launch, open, clean, leftovers, until, checker, click, type, txt, count, has, shown, hash, tally, view, tabs, mapClick, go, stored, ready, countryReady, covered, inner } from './lib.mjs';
import { build } from '../scripts/assemble.mjs';
import { makeSeed } from '../scripts/publish.mjs';

const C = checker(), ok = C.ok;
const ONLY = process.argv.slice(2);
if (ONLY.some((x) => !/^[1-9]$/.test(x))) { console.error('Bölüm numarası 1-9 olmalı: node test/site.mjs 3 5'); process.exit(2); }
const part = (name, fn) => (ONLY.length && !ONLY.includes(name[0]) ? null : C.part(name, fn));
const FX = prepare().fx;
const PINS = FX.places.length + 1, STOPS = FX.plans.reduce((n, p) => n + (p.stops || []).length, 0); // haritadaki işaretler: yerler + ev (+ plan durakları)
const S = await serve(tree());
const browser = await launch();
const J = JSON.stringify;
const cls = (t) => t.evaluate(() => document.querySelector('#app').className);
/* ekranda çizilen metin: gizli öğeler hariç; metin düğümlerinden okunur, CSS'in büyük harfe çevirmesinden etkilenmez */
const seen = (t) => t.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), L = []; for (let n; (n = w.nextNode());) { const p = n.parentElement, v = n.nodeValue.trim(); if (v && p && !/^(SCRIPT|STYLE|TEMPLATE)$/.test(p.tagName) && p.getClientRects().length > 0) L.push(v); } return L.join(' | '); });
/* uygulamanın bütün metni, gizli öğeler dahil */
const whole = (t) => t.evaluate(() => ['#app', '#layer', '#toast'].map((s) => document.querySelector(s).textContent).join(' | '));
const sheetTitle = (t) => t.evaluate(() => { const h = document.querySelector('#layer .sheet-h h2'); return h ? h.textContent.trim() : null; });
const secs = (t) => t.evaluate(() => Array.from(document.querySelectorAll('#v-ulke .sec')).filter((s) => s.getClientRects().length > 0).map((s) => { const h = s.querySelector('h2'); return h ? h.textContent : ''; }).filter(Boolean).join(','));
const skin = (t) => t.evaluate(() => { const d = document.documentElement; return d.getAttribute('data-skin') + '/' + d.getAttribute('data-theme'); });
const boxes = (t) => t.evaluate(() => Array.from(document.querySelectorAll('.tab')).filter((b) => b.getClientRects().length > 0).map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.left * 10) / 10, Math.round(r.width * 10) / 10]; }));
/* sekmeler ekranı boşluksuz ve eşit paylaşıyor mu */
const even = (B, w) => B.length > 0 && B.every((b, i) => Math.abs(b[1] - w / B.length) <= 0.6 && Math.abs(b[0] - (i * w) / B.length) <= 0.6);
const kept = (t) => t.evaluate(async () => ({ ls: localStorage.length, ss: sessionStorage.length, cookie: document.cookie, db: (await indexedDB.databases()).map((d) => d.name), spy: window.__w || null }));
const nothing = (k) => k.ls === 0 && k.ss === 0 && k.cookie === '' && k.db.indexOf('seyir-defteri') < 0 && (!k.spy || (k.spy.ls === 0 && k.spy.idb === 0));
/* sayfadan önce: saklama girişimlerini sayar (ziyaretçide hiç olmamalı) */
const spy = () => {
  window.__w = { ls: 0, idb: 0 };
  try { const s = Storage.prototype.setItem; Storage.prototype.setItem = function () { window.__w.ls++; return s.apply(this, arguments); }; } catch (e) { /* yok */ }
  try { const o = IDBFactory.prototype.open; IDBFactory.prototype.open = function () { window.__w.idb++; return o.apply(this, arguments); }; } catch (e) { /* yok */ }
};
/* sayfaya sızmış öğe ya da olay özniteliği var mı (kötü niyetli veri denemeleri için) */
const injected = (t) => t.evaluate(() => ({
  xss: typeof window.__xss, proto: [({}).polluted, ({}).s].join(),
  on: Array.from(document.querySelectorAll('*')).filter((e) => Array.from(e.attributes).some((a) => /^on/i.test(a.name))).length,
  nodes: document.querySelectorAll('img[src="x"], #app script, #layer script, #app iframe, #layer iframe, #app object, #app embed').length,
}));
const P1 = 'Gittiğim ülkeler, şehirler ve yerler. Haritada bir ülkeye dokun; ayrıntısı açılır.';
const P2 = 'Haritada boyalı her ülkeyi gezdim. Ülke sayfasında ayak bastığım bölgeler (il, eyalet) de boyanır.';
const LEVELS = /Uğradım|Gördüm|Avucumun|Tanışıklık|Düzey|düzey/; // eski dört kademe ve adları hiçbir ekranda görünmemeli
const SOURCES = ['Natural Earth', 'GeoNames', 'mledoze/countries', 'country-flag-icons', 'D3'];
const YOU = /tanıdıkların|payın|Gittiğin|gittiğin|bastığın|bastın|gitmedin|gitmediğin|tuttun|Evdesin|Düzenle/; // ziyaretçiye görünen metinde “sen” dili ve düzenleme ipucu olmamalı
const YOU2 = /tanıdıkların|payın/; // bunlar gizli öğelerde de olmamalı
const CREDITS = 'Harita: Natural Earth (kamu malı). Şehirler: GeoNames (CC BY 4.0). Ülke bilgileri: mledoze/countries (ODbL). Bayraklar: country-flag-icons (MIT). Çizim: D3 ve TopoJSON.'; // özgün uygulamadaki metin; iki pencerede de aynı kalmalı

await part('1. ziyaretçi, plansız ve fotoğrafsız: /a/app.html?yalniz=1 (telefon 390×760)', async () => {
  const ctx = await browser.createBrowserContext();
  const page = await open(ctx, S.origin + '/a/app.html?yalniz=1', { init: spy });
  await ready(page);
  const base = await page.evaluate(() => history.length); // yeni sekmede tek sayfa açılınca geçmişin boyu
  const texts = [], wholes = [];
  const note = async () => { texts.push(await seen(page)); wholes.push(await whole(page)); };
  ok((await cls(page)) === 'site visitor' && (await tally(page)) === '43/127/14', '#app.site.visitor, sayılar yayındaki veriden → ' + (await cls(page)) + ', ' + (await tally(page)));
  const hid = await page.evaluate(() => ['#b-edit', '#b-draft'].map((s) => { const e = document.querySelector(s); return !!e && e.hidden && e.getClientRects().length === 0; }));
  ok(hid[0] && hid[1], '#b-edit ve #b-draft gizli (hidden) → ' + J(hid));
  const B = await boxes(page), off = await page.evaluate(() => Array.from(document.querySelectorAll('.tab')).filter((b) => b.hidden).map((b) => b.getAttribute('data-tab')).join(','));
  ok((await tabs(page)) === 'harita,ulkeler,karne' && off === 'planlar,album', 'yalnızca Harita, Ülkeler, Karne sekmeleri görünüyor; Planlar ve Albüm hidden → ' + (await tabs(page)) + ' | gizli: ' + off);
  ok(even(B, 390), 'üç sekme 390 px ekranı boşluksuz ve eşit paylaşıyor → ' + J(B));
  ok((await page.evaluate(() => document.querySelector('#lg-plan').hidden)) && (await shown(page, '#lg-plan')) === 0, 'plan yokken göstergedeki “Planda” gizli');
  ok((await shown(page, '[data-edit]')) === 0, 'harita sekmesinde hiçbir [data-edit] öğesi çizilmiyor (' + (await count(page, '[data-edit]')) + ' öğe, hepsi gizli)');
  ok((await txt(page, '#extra h2')) === 'En çok bölgesini gezdiğim ülkeler' && ((await txt(page, '#extra .sub')) || '').startsWith('Ayak bastığım bölge') && (await txt(page, '#extra .row-s')) === '9/16 bölge', 'harita yan listesi birinci tekil kişiyle, kademe adı yerine bölge sayısı → ' + (await txt(page, '#extra h2')) + ' / ' + (await txt(page, '#extra .sub')) + ' / ' + (await txt(page, '#extra .row-s')));
  const lg = await page.evaluate(() => ({ sw: Array.from(document.querySelectorAll('.legend > span')).filter((e) => e.getClientRects().length > 0).map((e) => e.textContent.trim()), ramp: document.querySelectorAll('.ramp, .ramp-b').length, painted: new Set(Array.from(document.querySelectorAll('#wmap path.c.v')).map((p) => getComputedStyle(p).fill)).size, fill: (document.querySelector('#wmap path.c.v') ? getComputedStyle(document.querySelector('#wmap path.c.v')).fill : ''), swatch: getComputedStyle(document.querySelector('#lg-vis i')).backgroundColor }));
  ok(J(lg.sw) === J(['Gezdim', 'Şehir, yer']) && lg.ramp === 0 && lg.painted === 1 && lg.fill === 'rgb(209, 154, 74)' && lg.swatch === lg.fill, 'gösterge tek örnek (“Gezdim”), kademe şeridi yok; gezilen bütün ülkeler tek renk (#d19a4a), göstergedeki örnek de aynı → ' + J(lg));
  await note();
  // hakkında penceresi
  // sade görünümde telefonda ziyaretçiye üst şerit çizilmez: #b-set yerinde durur ama görünmez, aynı pencereyi haritanın sonundaki “Hakkında ve kaynaklar” satırı açar
  // (deniz görünümünde #b-set çizilir: 5. bölümdeki görünüm denemesi)
  const lab = await page.evaluate(() => { const b = document.querySelector('#b-set'); return [b.getAttribute('aria-label'), b.getAttribute('data-act'), !!b.querySelector('svg circle'), b.getClientRects().length > 0]; });
  ok(lab[0] === 'Hakkında ve kaynaklar' && lab[1] === 'settings' && lab[2] && !lab[3], '#b-set “Hakkında ve kaynaklar” düğmesi (bilgi simgesi) yerinde; sade görünümde telefonda çizilmiyor → ' + J(lab));
  const row = await page.evaluate(() => { const a = document.querySelector('#about button'); if (!a) return null; const r = a.getBoundingClientRect(); return [a.textContent, a.getAttribute('data-act'), a.getClientRects().length > 0 && getComputedStyle(a).visibility !== 'hidden', Math.round(r.height), r.left >= 0 && r.right <= innerWidth]; });
  ok(!!row && row[0] === 'Hakkında ve kaynaklar' && row[1] === 'settings' && row[2] && row[3] >= 44 && row[4], 'haritanın sonunda “Hakkında ve kaynaklar” satırı çiziliyor, dokunma alanı en az 44 px → ' + J(row));
  await click(page, '#about button');
  const about = await page.evaluate(() => { const s = document.querySelector('#layer .sheet'); if (!s) return null; const c = s.querySelector('.credits'); return { p: Array.from(s.querySelectorAll('.sheet-b p:not(.credits)')).map((p) => p.textContent), credits: c ? c.textContent : '', seen: !!c && c.getClientRects().length > 0, form: s.querySelectorAll('input,select,textarea,.sheet-b button,.sheet-b a').length }; });
  ok((await sheetTitle(page)) === 'Seyir Defteri hakkında' && !!about && about.p.length === 2 && about.p[0] === P1 && about.p[1] === P2 && about.form === 0, '“Hakkında ve kaynaklar” satırı hakkında penceresini açıyor: başlık ve iki paragraf, form öğesi yok → ' + (await sheetTitle(page)) + ' | ' + J(about && about.p));
  ok(!!about && about.seen && SOURCES.every((s) => about.credits.includes(s)) && about.credits === CREDITS, 'kaynaklar (.credits) görünüyor, metin özgün hâliyle: ' + SOURCES.join(', ') + ' → ' + (about && about.credits));
  await note();
  await click(page, '#layer [data-act=close]');
  ok(!(await has(page, '#layer .sheet')), 'hakkında penceresi kapandı');
  // klavye: çekmece açılınca odak içine alınır; Esc ile kapanınca odak açan düğmeye döner
  await page.focus('#about button');
  await page.keyboard.press('Enter');
  ok(await until(() => page.evaluate(() => { const s = document.querySelector('#layer .sheet'); return !!s && s.contains(document.activeElement); })), 'klavyeyle açılan çekmecede odak çekmecenin içinde');
  await page.keyboard.press('Escape');
  ok(await until(() => page.evaluate(() => !document.querySelector('#layer .sheet') && document.activeElement === document.querySelector('#about button'))), 'Esc: çekmece kapandı, odak açan düğmeye döndü');
  // ülke kartı ve ülke sayfası
  await mapClick(page, 'TR');
  const sheet = await page.evaluate(() => { const s = document.querySelector('#layer .sheet'); return s ? { pill: (s.querySelector('.pill') || {}).textContent, cov: (s.querySelector('.mono') || {}).textContent, chips: s.querySelectorAll('.chip').length, open: s.querySelector('[data-act=country]').getClientRects().length > 0 } : null; });
  ok(((await sheetTitle(page)) || '').includes('Türkiye') && !!sheet && sheet.pill === 'Gezdim' && sheet.cov === '12/81 bölge' && sheet.chips === 15 && sheet.open && (await shown(page, '[data-edit]')) === 0, 'haritada Türkiye’ye dokununca kart açılıyor, düzenleme düğmesi yok → ' + J(sheet));
  await click(page, '#layer [data-act=country]');
  await countryReady(page, 'tr');
  ok((await hash(page)) === '#ulke-tr' && (await view(page)) === 'ulke' && (await txt(page, '#v-ulke h1')) === 'Türkiye', 'ülke sayfası açıldı → ' + (await hash(page)) + ', ' + (await txt(page, '#v-ulke h1')));
  ok(await until(async () => (await count(page, '#cmap path.rg.on')) === 12) && (await count(page, '#cmap path.rg')) === 81, 'Türkiye haritası: 81 bölgeden 12’si boyalı → ' + (await count(page, '#cmap path.rg.on')) + '/' + (await count(page, '#cmap path.rg')));
  ok((await secs(page)) === 'Bölgeler,Şehirler,Yerler,Künye,Komşular', 'ülke sayfasında Not ve Fotoğraflar bölümü yok; kademe yerine “Bölgeler” → ' + (await secs(page)));
  const tr = await page.evaluate(() => ({ cov: document.querySelector('#v-ulke .cov-t').textContent, dist: document.querySelector('#cp-dist').textContent, places: document.querySelectorAll('#v-ulke .pl-i').length }));
  ok(tr.cov.includes('bölgeye ayak bastım') && tr.dist === 'Ev burası' && tr.places === 17 && (await shown(page, '[data-edit]')) === 0, 'ülke sayfası: 17 yer, birinci tekil kişi, [data-edit] çizilmiyor → ' + J(tr));
  await page.evaluate(() => document.querySelector('#cmap path.rg:not(.on)').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  ok(((await txt(page, '#cp-cap')) || '').includes('henüz gitmedim'), 'boyanmamış bölgeye dokununca → ' + (await txt(page, '#cp-cap')));
  await note();
  // gizli değiştirme düğmelerine betikle tıklamak hiçbir şeyi değiştirmemeli
  const before = await page.evaluate(() => document.querySelector('#v-ulke').innerHTML.length);
  const tried = await page.evaluate(() => {
    const hit = [];
    for (const s of ['#v-ulke [data-act=unvisit]', '#b-pick', '#v-ulke [data-act=delplace]', '#b-edit', '#mapbox [data-act=add]']) { const e = document.querySelector(s); if (e) { e.click(); hit.push(s); } }
    const q = document.querySelector('#cp-q'); if (q) { q.value = 'ank'; q.dispatchEvent(new Event('input', { bubbles: true })); hit.push('#cp-q'); }
    return hit.length;
  });
  await (await page.$('#f-import')).uploadFile(path.join(FIX, 'seed.json'));
  await until(() => has(page, '#layer .sheet, #cp-sugg *, #pk-n'), 600); // bir şey olacaksa bu sürede olurdu (arama 140 ms sonra çalışır)
  const after = await page.evaluate(() => ({ editing: document.querySelector('#app').classList.contains('editing'), sheet: !!document.querySelector('#layer').firstChild, sugg: document.querySelector('#cp-sugg').innerHTML, pick: document.querySelector('#cp-map').classList.contains('picking'), pill: document.querySelector('#v-ulke .cp-head .pill').textContent, places: document.querySelectorAll('#v-ulke .pl-i').length, lv: document.querySelectorAll('[data-act=lv]').length, toast: document.querySelector('#toast').textContent, len: document.querySelector('#v-ulke').innerHTML.length }));
  ok(tried === 6 && !after.editing && !after.sheet && after.sugg === '' && !after.pick && after.pill === 'Gezdim' && after.places === 17 && after.lv === 0 && after.toast === '' && after.len === before && (await tally(page)) === '43/127/14', 'gizli düğmelere betikle tıklamak (çıkar, haritadan yer ekle, sil, düzenle, ekle), gizli arama kutusu ve yedek yükleme hiçbir şeyi değiştirmedi; düzey düğmesi hiç yok (' + tried + ' deneme) → ' + J(after) + ', ' + (await tally(page)));
  await click(page, '#v-ulke [data-act=back]');
  ok(await until(async () => (await view(page)) === 'harita'), 'ülke sayfasındaki Geri düğmesi haritaya döndürdü → ' + (await view(page)) + ' ' + (await hash(page)));
  // gidilmemiş ülke: kart ve sayfa
  await mapClick(page, 'PE');
  const hit = [await click(page, '#layer [data-act=visit]'), await click(page, '#layer [data-act=wish]')];
  ok(hit[0] && hit[1] && (await txt(page, '#layer .pill')) === 'Henüz gitmedim' && (await tally(page)) === '43/127/14' && (await shown(page, '[data-edit]')) === 0, 'gidilmemiş ülke kartı (Peru): gizli “Gezdim” ve “İstek listesine ekle” düğmelerine betikle tıklamak işlemiyor → ' + (await txt(page, '#layer .pill')) + ', ' + (await tally(page)) + ', tıklanan ' + J(hit));
  await click(page, '#layer [data-act=country]');
  await countryReady(page, 'pe');
  ok((await secs(page)) === 'Künye,Komşular' && (await txt(page, '#v-ulke .cp-head .pill')) === 'Gitmedim', 'gidilmemiş ülke sayfasında yalnızca Künye ve Komşular → ' + (await secs(page)));
  await note();
  // ülkeler listesi
  await click(page, '.tab[data-tab=ulkeler]');
  await until(async () => (await view(page)) === 'ulkeler');
  const chips = await page.evaluate(() => Array.from(document.querySelectorAll('#l-f [data-act=filter]')).map((b) => b.textContent.trim()).join('|'));
  ok(chips === 'Gezdiklerim 43|Tümü 251' && (await count(page, '#l-rows .row')) === 43 && (await shown(page, '[data-edit]')) === 0, 'ülkeler listesi: “Planda” süzgeci yok, 43 satır, [data-edit] çizilmiyor → ' + chips + ', ' + (await count(page, '#l-rows .row')) + ' satır');
  await type(page, '#l-q', 'isvic');
  ok(await until(async () => (await count(page, '#l-rows .row')) === 1) && (await txt(page, '#l-rows .row-t')) === 'İsviçre', 'arama çalışıyor: “isvic” → ' + (await txt(page, '#l-rows .row-t')));
  await type(page, '#l-q', '');
  await until(async () => (await count(page, '#l-rows .row')) === 43);
  await page.select('#l-cont', 'AF');
  ok(await until(async () => (await count(page, '#l-rows .row')) === 2), 'kıta süzgeci çalışıyor: Afrika → ' + (await count(page, '#l-rows .row')) + ' satır');
  await page.select('#l-cont', 'AN');
  ok(await until(async () => (await txt(page, '#l-rows .empty')) === 'Bu listede ülke yok.') && !YOU.test(await seen(page)), 'boş liste ziyaretçiye yalın tek satırla söyleniyor (Antarktika) → ' + (await txt(page, '#l-rows .empty')));
  await page.select('#l-cont', 'AF');
  await until(async () => (await count(page, '#l-rows .row')) === 2);
  await click(page, '#l-f [data-act=filter][data-f=a]');
  ok(await until(async () => (await count(page, '#l-rows .row')) > 50), '“Tümü” süzgeci çalışıyor → Afrika’da ' + (await count(page, '#l-rows .row')) + ' ülke');
  await note();
  // karne
  await click(page, '.tab[data-tab=karne]');
  await until(async () => (await view(page)) === 'karne');
  const kt = await txt(page, '#v-karne');
  ok(kt.includes('Dünyadaki payım') && kt.includes('Gittiğim ülkelerin karalardaki payı') && kt.includes('Ülkeler') && !kt.includes('A’dan Z’ye') && !kt.includes('Sıradaki eşik') && !kt.includes('×2 ve üstü') && kt.includes('Gezdim 43') && kt.includes('ayak bastığım bölgeler (il, eyalet)') && !LEVELS.test(kt) && !kt.includes('elle değiştiril') && (await count(page, '#v-karne .lvbar, #v-karne .lvkey')) === 0 && (await shown(page, '[data-edit]')) === 0, 'karne birinci tekil kişiyle, tek durum (“Gezdim 43”), kademe çubuğu ve düzey notu yok, düzenleme ipucu yok, [data-edit] çizilmiyor (“Dünyadaki payım”)');
  await note();
  const you = texts.map((x) => (YOU.exec(x) || [''])[0]).concat(wholes.map((x) => (YOU2.exec(x) || [''])[0])).filter(Boolean);
  const mine = ['En çok bölgesini gezdiğim ülkeler', 'Dünyadaki payım'].filter((x) => texts.join(' | ').includes(x));
  const old = texts.concat(wholes).map((x) => (LEVELS.exec(x) || [''])[0]).filter(Boolean);
  ok(old.length === 0, 'gezilen ' + texts.length + ' ekranda eski kademe adları (Uğradım, Gördüm, Avucumun içi, Tanışıklık, düzey) yok, gizli öğelerde de' + (old.length ? ' → ' + J(old) : ''));
  ok(you.length === 0 && mine.length === 2 && texts.length === 6, 'gezilen ' + texts.length + ' ekranda “tanıdıkların”, “payın” yok (gizli öğelerde de); görünen metinde ikinci kişi ve “Düzenle” ipucu yok; birinci kişi yerinde → bulunan: ' + J(mine) + (you.length ? ', olmaması gereken: ' + J(you) : ''));
  // gizli sekmeye derin bağlantı
  const len = await page.evaluate(() => history.length);
  await go(page, 'planlar');
  ok(await until(async () => (await hash(page)) === '#harita' && (await view(page)) === 'harita') && (await page.evaluate(() => history.length)) === len + 1, 'gizli sekme adresi (#planlar) haritaya düşüyor, adres #harita oluyor; adres değişikliğinin kendi kaydı dışında geçmişe kayıt eklenmiyor → ' + (await hash(page)) + ', ' + (await view(page)) + ', geçmiş +' + ((await page.evaluate(() => history.length)) - len));
  const k = await kept(page);
  ok(nothing(k), 'gezinti sonunda localStorage boş, IndexedDB’de seyir-defteri yok, saklama girişimi olmadı → ' + J(k));
  clean(page, ok, 'ziyaretçi /a/');
  await page.close();
  // aynı derin bağlantılar doğrudan adresle
  for (const h of ['planlar', 'album']) {
    const p2 = await open(ctx, S.origin + '/a/app.html?yalniz=1#' + h, { init: spy });
    await ready(p2);
    ok((await hash(p2)) === '#harita' && (await view(p2)) === 'harita' && (await p2.evaluate(() => history.length)) === base && nothing(await kept(p2)), 'doğrudan #' + h + ' ile açılış: harita, adres #harita, geçmişe kayıt eklenmedi, bir şey saklanmadı → ' + (await hash(p2)) + ', ' + (await view(p2)) + ', history.length ' + (await p2.evaluate(() => history.length)) + ' (düz açılışta ' + base + ')');
    clean(p2, ok, 'ziyaretçi /a/#' + h);
    await p2.close();
  }
  await ctx.close();
});

await part('2. ziyaretçi, planlı ve fotoğraflı: /p/app.html?yalniz=1', async () => {
  const ctx = await browser.createBrowserContext();
  const page = await open(ctx, S.origin + '/p/app.html?yalniz=1', { init: spy });
  await ready(page);
  const B = await boxes(page);
  ok((await cls(page)) === 'site visitor' && (await tabs(page)) === 'harita,ulkeler,karne,planlar,album' && even(B, 390), 'beş sekme görünüyor ve ekranı eşit paylaşıyor → ' + (await tabs(page)) + ' ' + J(B));
  ok((await shown(page, '#lg-plan')) === 1, 'plan varken göstergede “Planda” görünüyor');
  await click(page, '.tab[data-tab=ulkeler]');
  await until(async () => (await view(page)) === 'ulkeler');
  const chips = await page.evaluate(() => Array.from(document.querySelectorAll('#l-f [data-act=filter]')).map((b) => b.textContent.trim()).join('|'));
  ok(chips === 'Gezdiklerim 43|Planda 2|Tümü 251', 'ülkeler listesinde “Planda” süzgeci var → ' + chips);
  // planlar
  await click(page, '.tab[data-tab=planlar]');
  await until(async () => (await view(page)) === 'planlar');
  const titles = await page.evaluate(() => Array.from(document.querySelectorAll('#v-planlar .plan h3')).map((h) => h.textContent).join('|'));
  ok(titles === 'Örnek plan: İzlanda|Örnek plan: Şili' && (await hash(page)) === '#planlar', 'planlar listeleniyor → ' + titles);
  ok((await shown(page, '[data-edit]')) === 0 && (await shown(page, '[data-act=plannew], [data-act=planedit], [data-act=plandel], [data-act=plandone], [data-act=wish]')) === 0, 'planlarda düzenleme düğmesi görünmüyor (' + (await count(page, '#v-planlar [data-edit]')) + ' gizli öğe)');
  const html = await page.evaluate(() => document.querySelector('#v-planlar').innerHTML.length);
  const hits = await page.evaluate(() => ['[data-act=plandel]', '[data-act=plandone]', '[data-act=planedit]', '[data-act=plannew]', '[data-act=wish]'].filter((s) => { const e = document.querySelector('#v-planlar ' + s); if (e) e.click(); return !!e; }).length);
  ok(hits === 5 && (await count(page, '#v-planlar .plan')) === 2 && (await count(page, '.confirm')) === 0 && !(await has(page, '#layer .sheet')) && (await txt(page, '#toast')) === '' && (await page.evaluate(() => document.querySelector('#v-planlar').innerHTML.length)) === html, 'gizli plan düğmelerine (sil, gittim, düzenle, yeni plan, istek) betikle tıklamak işlemiyor → ' + hits + ' düğme denendi, ' + (await count(page, '#v-planlar .plan')) + ' plan, onay şeridi ' + (await count(page, '.confirm')));
  ok(!YOU.test(await seen(page)), 'planlar ekranında ikinci kişi ve düzenleme ipucu yok');
  // albüm
  await click(page, '.tab[data-tab=album]');
  await until(async () => (await view(page)) === 'album');
  const imgs = await until(() => page.evaluate(() => { const L = Array.from(document.querySelectorAll('#v-album .photos button > img')); return L.length === 2 && L.every((i) => i.complete && i.naturalWidth > 0) ? L.map((i) => i.getAttribute('src') + ' ' + i.naturalWidth + '×' + i.naturalHeight) : false; }));
  ok(!!imgs && imgs.join() === 'photos/fb2.png 32×48,photos/fa1.jpg 48×32', 'albüm iki fotoğrafı gösteriyor (naturalWidth > 0) → ' + J(imgs));
  ok(!YOU.test(await seen(page)) && (await shown(page, '[data-edit]')) === 0, 'albümde düzenleme ipucu ve düğmesi yok → ' + J((await seen(page)).split(' | ').filter((l) => /fotoğraf/.test(l))));
  await click(page, '#v-album .photos button');
  const lb = await until(() => page.evaluate(() => { const i = document.querySelector('#lightbox img'); return !!i && i.naturalWidth > 0 ? document.querySelector('#lb-cap').textContent : false; }));
  ok(lb === 'İtalya · 1/2' && (await shown(page, '#lightbox [data-act=photodel]')) === 0 && (await shown(page, '#lightbox [data-act=lbclose]')) === 1, 'fotoğraf büyük açılıyor, silme düğmesi görünmüyor → ' + lb);
  const del = await click(page, '#lightbox [data-act=photodel]');
  await click(page, '#lightbox [data-act=lbnext]');
  ok(del && await until(async () => (await txt(page, '#lb-cap')) === 'Türkiye · 2/2') && (await has(page, '#lightbox')) && (await txt(page, '#toast')) === '', 'gizli silme düğmesine betikle tıklamak işlemiyor; sonraki fotoğrafa geçiliyor → ' + (await txt(page, '#lb-cap')));
  await click(page, '#lightbox [data-act=lbclose]');
  ok(!(await has(page, '#lightbox')) && (await count(page, '#v-album .photos button > img')) === 2, 'büyük görünüm kapandı, albümde yine 2 fotoğraf → ' + (await count(page, '#v-album .photos button > img')));
  // ülke sayfalarında fotoğraf bölümü yalnızca fotoğraf varsa
  await go(page, 'ulke-tr');
  await countryReady(page, 'tr');
  ok((await secs(page)) === 'Bölgeler,Şehirler,Yerler,Künye,Fotoğraflar,Komşular' && await until(() => page.evaluate(() => { const L = document.querySelectorAll('#v-ulke .photos img'); return L.length === 1 && L[0].naturalWidth > 0 && L[0].getAttribute('src') === 'photos/fa1.jpg'; })), 'fotoğrafı olan ülkede (Türkiye) Fotoğraflar bölümü var → ' + (await secs(page)));
  await go(page, 'ulke-de');
  await countryReady(page, 'de');
  ok((await secs(page)) === 'Bölgeler,Şehirler,Künye,Komşular', 'fotoğrafı olmayan ülkede (Almanya) yok → ' + (await secs(page)));
  await go(page, 'ulke-is');
  await countryReady(page, 'is');
  ok((await txt(page, '#v-ulke .cp-head .pill')) === 'Planda' && (await secs(page)) === 'Yerler,Künye' && (await count(page, '#v-ulke .pl-i')) === 2 && (await count(page, '#cmap path.rg.pl')) === 2, 'planlanan ülke (İzlanda, komşusu yok): 2 durak ve planlanan 2 bölge görünüyor → ' + (await count(page, '#v-ulke .pl-i')) + ' durak, ' + (await secs(page)) + ', ' + (await count(page, '#cmap path.rg.pl')) + ' bölge');
  const k = await kept(page);
  ok(nothing(k), 'gezinti sonunda localStorage boş, IndexedDB’de seyir-defteri yok → ' + J(k));
  const ph = page.rec.req.filter((u) => u.includes('/photos/')).map((u) => u.slice(S.origin.length)).sort().join(',');
  ok(ph === '/p/photos/fa1.jpg,/p/photos/fb2.png', 'fotoğraflar sitedeki dosyalardan geldi → ' + ph);
  clean(page, ok, 'ziyaretçi /p/');
  await ctx.close();
});

/* kötü niyetli yedek: adlarda ve notlarda HTML, öznitelikten taşan düzey, src özniteliğinden taşan fotoğraf, bilinmeyen kodlar, __proto__ */
const X = '"><img src=x onerror="window.__xss=1">', IMG = '<img src=x onerror=window.__xss=1>', SVG = '<svg onload=window.__xss=1>';
const PNG = 'data:image/png;base64,' + fs.readFileSync(path.join(FIX, 'photos', 'fb2.png')).toString('base64');
function hostile() {
  const o = { app: 'seyir-defteri', v: 1, state: {
    v: 1, t: 5, rev: 'x', nextId: '7',
    owner: { name: IMG, home: { n: SVG, cc: 'TR', lat: 41.014, lng: 28.95 } },
    countries: { TR: { s: 'v', lv: '4' + X, note: '<script>window.__xss=1</script>' + X }, DE: { s: 'v', lv: 2 }, IT: { s: 'v', lv: 3 }, FR: { s: 'x' }, QQ: { s: 'v' }, 'T"R': { s: 'v' }, constructor: { s: 'v' }, toString: { s: 'v' } },
    places: [
      { id: 'p1' + X, cc: 'TR', n: IMG, lat: 39.92, lng: 32.854, k: 'c', kind: '<b onmouseover=window.__xss=1>', also: ['__proto__', 'QQ', 'DE'], _r: IMG },
      { id: 'p2', cc: 'QQ', n: 'Bilinmeyen ülke', lat: 1, lng: 1, k: 'c' },
      { id: 'p3', cc: '__proto__', n: 'Proto', lat: 1, lng: 1, k: 'c' },
      { id: 'p4', cc: 'DE', n: 'Berlin', lat: 52.52, lng: 13.405, k: 'c' },
      { id: 'p4', cc: 'DE', n: 'Münih', lat: 48.137, lng: 11.575, k: 's' },
      { id: 'p5', cc: 'DE', n: 'Bozuk', lat: '52', lng: 999, k: 'c' },
    ],
    plans: [{ id: 'x' + X, title: X, when: X, note: IMG, ccs: ['JP', '__proto__', 'QQ'], stops: [{ n: SVG, cc: 'JP', lat: 35.69, lng: 139.692 }, { n: 'z', cc: 'constructor', lat: 1, lng: 1 }] }],
    cache: { TR: [1, 2, '4' + X], DE: [1, 2, 9] },
    phDel: [X, { a: 1 }],
  }, photos: [
    { id: 'h1', cc: 'TR', cap: X, t: 1, w: 1, h: 1, data: 'data:image/png;base64,AAAA" onerror="window.__xss=1' },
    { id: 'h2' + X, cc: 'TR', cap: '', t: 2, w: 1, h: 1, data: PNG },
    { id: 'h3', cc: 'TR', cap: '', t: 3, w: 1, h: 1, data: 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="window.__xss=1"/>').toString('base64') },
    { id: 'h4', cc: 'TR', cap: '', t: 4, w: 1, h: 1, data: 'javascript:window.__xss=1' },
    { id: 'h5', cc: 'TR', cap: '', t: 5, w: 1, h: 1, data: 'https://example.invalid/x.png' },
    { id: 'ok1', cc: 'TR', cap: X, t: 6, w: 32, h: 48, data: PNG },
    null, 'x', { id: 7 },
  ] };
  // __proto__ adlı anahtar ancak JSON metninde yazılabilir
  return JSON.stringify(o).replace('"state":{', '"state":{"__proto__":{"polluted":1},').replace('"countries":{', '"countries":{"__proto__":{"s":"v","polluted":1},');
}
/* yüklemeden sonra kayıtlı durum derli toplu mu; aykırılıkları listeler */
function sane(st) {
  const bad = [], ID = /^[A-Za-z0-9]{1,24}$/, int = Number.isInteger;
  if (!st || st.v !== 1) return ['durum yok'];
  if (Object.keys(st.countries).sort().join() !== 'DE,IT,TR') bad.push('ülkeler ' + Object.keys(st.countries));
  if (st.countries.TR && ('lv' in st.countries.TR || st.countries.TR.note !== '<script>window.__xss=1</script>' + X)) bad.push('TR ' + J(st.countries.TR));
  if (J([st.countries.DE, st.countries.IT]) !== J([{ s: 'v', lv: 2 }, { s: 'v', lv: 3 }])) bad.push('DE, IT ' + J([st.countries.DE, st.countries.IT]));
  if (J(st.places.map((p) => [p.cc, p.n, p.k, p.also || 0])) !== J([['TR', IMG, 'c', ['DE']], ['DE', 'Berlin', 'c', 0], ['DE', 'Münih', 's', 0]])) bad.push('yerler ' + J(st.places));
  if (!st.places.every((p) => ID.test(p.id) && Object.keys(p).every((k) => ['id', 'cc', 'n', 'lat', 'lng', 'k', 'kind', 'also'].includes(k))) || new Set(st.places.map((p) => p.id)).size !== st.places.length) bad.push('yer kimlikleri ya da alanları ' + J(st.places.map((p) => Object.keys(p).join('+') + ':' + p.id)));
  const pl = st.plans[0];
  if (st.plans.length !== 1 || !ID.test(pl.id) || pl.title !== X || pl.when !== '' || pl.note !== IMG || pl.ccs.join() !== 'JP' || J(pl.stops) !== J([{ n: SVG, cc: 'JP', lat: 35.69, lng: 139.692 }])) bad.push('planlar ' + J(st.plans));
  const used = st.places.concat(st.plans).map((x) => +(/\d+$/.exec(x.id) || [0])[0]);
  if (!int(st.nextId) || st.nextId <= Math.max(0, ...used)) bad.push('nextId ' + st.nextId);
  if (J(st.phDel) !== '[]') bad.push('phDel ' + J(st.phDel));
  if (J(st.owner) !== J({ name: IMG, home: { n: SVG, cc: 'TR', lat: 41.014, lng: 28.95 } })) bad.push('owner ' + J(st.owner));
  if (Object.keys(st.cache).sort().join() !== 'DE,IT,TR' || !Object.values(st.cache).every((c) => Array.isArray(c) && c.length === 3 && int(c[0]) && int(c[1]) && [1, 2, 3, 4].includes(c[2]))) bad.push('cache ' + J(st.cache));
  if (/polluted|__proto__|onerror="/.test(J(st).replace(/\\"/g, '"').split(X).join('')) || typeof st.t !== 'number' || st.t < 1e12) bad.push('artık alan ya da zaman ' + st.t);
  return bad;
}

await part('3. sitede sahibi: /a/app.html?yalniz=1 + adminAuth', async () => {
  const ctx = await browser.createBrowserContext();
  const page = await open(ctx, S.origin + '/a/app.html?yalniz=1', { owner: true });
  await ready(page);
  const draft = () => shown(page, '#b-draft');
  const reset = async () => { await click(page, '#b-set'); await until(() => has(page, '#layer [data-act=reset]')); await click(page, '#layer [data-act=reset]'); await until(() => has(page, '#layer [data-act=reset2]')); await click(page, '#layer [data-act=reset2]'); return until(async () => !(await has(page, '#layer .sheet')) && (await draft()) === 0); };
  ok((await cls(page)) === 'site owner' && (await tabs(page)) === 'harita,ulkeler,karne,planlar,album' && (await shown(page, '#b-edit')) === 1 && (await page.evaluate(() => document.querySelector('#b-set').getAttribute('aria-label'))) === 'Ayarlar ve veri', '#app.site.owner: beş sekme, Düzenle ve Ayarlar düğmeleri → ' + (await cls(page)) + ' | ' + (await tabs(page)));
  ok((await draft()) === 0 && (await shown(page, '[data-edit]')) === 0, 'değişiklik yokken “Taslak” gizli; düzenleme kapalıyken [data-edit] çizilmiyor');
  await click(page, '.tab[data-tab=album]');
  await until(async () => (await view(page)) === 'album');
  ok(((await txt(page, '#v-album .empty')) || '').endsWith('Fotoğraflar bu cihazda saklanır; yayınlanınca herkes görür.'), 'boş albüm metni site sürümüne göre → ' + (await txt(page, '#v-album .empty')));
  await click(page, '.tab[data-tab=karne]');
  await until(async () => (await view(page)) === 'karne');
  const okt = (await txt(page, '#v-karne')) || '';
  ok(okt.includes('ayak bastığım bölgeler (il, eyalet)') && !okt.includes('elle değiştiril') && !LEVELS.test(okt), 'sahibinde de karnede düzey notu ve elle değiştirme ipucu yok; yalnızca bölge sayısının açıklaması');
  await click(page, '.tab[data-tab=harita]');
  await until(async () => (await view(page)) === 'harita');
  // düzenleme
  await click(page, '#b-edit');
  ok((await page.evaluate(() => document.querySelector('#app').classList.contains('editing'))) && (await shown(page, '#mapbox [data-act=add]')) === 1, 'Düzenle: düzenleme modu açıldı, “Ekle” düğmesi göründü');
  await mapClick(page, 'PE');
  await click(page, '#layer [data-act=visit]');
  ok(await until(async () => (await tally(page)) === '44/127/14'), 'düzenleme çalışıyor: Peru eklendi → ' + (await tally(page)));
  await covered(page);
  const pill = await page.evaluate(() => { const d = document.querySelector('#b-draft'), e = document.querySelector('#b-edit'), a = d.getBoundingClientRect(), b = e.getBoundingClientRect(); return { text: d.textContent, title: d.getAttribute('title'), aria: d.getAttribute('aria-label'), act: d.getAttribute('data-act'), before: !!(d.compareDocumentPosition(e) & 4) && a.width > 0 && a.right <= b.left + 0.5 }; });
  ok((await draft()) === 1 && pill.text === 'Taslak' && pill.title === 'Yayınlanmamış değişiklik var' && pill.aria === pill.title && pill.act === 'live' && pill.before, 'değişiklikten sonra “Taslak” rozeti Düzenle’nin önünde görünüyor → ' + J(pill));
  await click(page, '#layer [data-act=close]');
  // ayarlar: Sitede yayınla
  await click(page, '#b-draft');
  const set = await page.evaluate(() => {
    const s = document.querySelector('#layer .sheet'); if (!s) return null;
    const f = Array.from(s.querySelectorAll('.field')).find((x) => x.querySelector(':scope > span') && x.querySelector(':scope > span').textContent === 'Sitede yayınla');
    return { fields: Array.from(s.querySelectorAll('.field > span')).map((x) => x.textContent).join('|'), bake: s.querySelectorAll('[data-act=bake]').length, pub: f ? Array.from(f.querySelectorAll('button')).map((b) => b.textContent + ':' + b.getAttribute('data-act')).join() : null, text: f ? f.querySelector('.sub').textContent : null, reset: (s.querySelector('[data-act=reset]') || {}).textContent, credits: (s.querySelector('.credits') || {}).textContent };
  });
  ok((await sheetTitle(page)) === 'Ayarlar ve veri' && !!set && set.fields.split('|').includes('Sitede yayınla') && set.bake === 0 && !/Siteyi verimle indir|Kendi siten/.test(await txt(page, '#layer')), '“Taslak” ayarları açıyor: “Sitede yayınla” var, [data-act=bake] yok → ' + (set && set.fields));
  ok(!!set && set.pub === 'Yedeği indir:export' && (set.text || '').startsWith('Burada yaptığın değişiklikler yalnızca bu tarayıcıda durur; ziyaretçiler son yayınlanan hâli görür. Yayınlamak için yedeği indir'), '“Sitede yayınla”: tek düğme “Yedeği indir”, açıklama yerinde → ' + J(set && [set.pub, set.text]));
  ok(!!set && set.reset === 'Yayındaki hâle dön' && set.credits === CREDITS, 'sıfırlama düğmesi “Yayındaki hâle dön”; kaynaklar ziyaretçinin gördüğüyle aynı metin → ' + J(set && set.reset));
  // sıfırlama
  await click(page, '#layer [data-act=reset]');
  await until(() => has(page, '#layer [data-act=reset2]'));
  await click(page, '#layer [data-act=reset2]');
  ok(await until(async () => (await tally(page)) === '43/127/14' && (await draft()) === 0) && (await txt(page, '#toast')) === 'Yayındaki hâle dönüldü.' && (await stored(page)) === null, '“Yayındaki hâle dön”: veri yayındaki hâline döndü, “Taslak” gizlendi → ' + (await tally(page)) + ', ' + (await txt(page, '#toast')));
  // Taslak, S.t değişen her yerde güncellenir: ad, not
  await click(page, '#b-set');
  await until(() => has(page, '#set-name'));
  await type(page, '#set-name', 'Deneme');
  ok(await until(async () => (await draft()) === 1) && ((await txt(page, '#brand-s')) || '').startsWith('Deneme · '), 'ad yazınca “Taslak” görünüyor → ' + (await txt(page, '#brand-s')));
  ok(await reset(), 'sıfırlayınca yine gizleniyor');
  await go(page, 'ulke-tr');
  await countryReady(page, 'tr');
  await type(page, '#cp-note', 'Deneme notu');
  ok(await until(async () => (await draft()) === 1) && ((await stored(page)) || { countries: { TR: {} } }).countries.TR.note === 'Deneme notu', 'not yazınca “Taslak” görünüyor');
  ok(await reset() && (await page.evaluate(() => document.querySelector('#cp-note').value)) === '', 'sıfırlayınca not da gidiyor, “Taslak” gizleniyor');
  // fotoğraf da yayınlanmamış değişikliktir: ekleyince “Taslak” görünür; sıfırlayınca bu cihazda eklenen fotoğraf da gider
  const wasEditing = await page.evaluate(() => document.querySelector('#app').classList.contains('editing'));
  if (!wasEditing) await click(page, '#b-edit');
  const pics = () => count(page, '#v-ulke .photos img');
  const ownPics = () => page.evaluate(() => new Promise((res) => { const r = indexedDB.open('seyir-defteri', 1); r.onsuccess = () => { const q = r.result.transaction('photos').objectStore('photos').count(); q.onsuccess = () => res(q.result); q.onerror = () => res(-1); }; r.onerror = () => res(-1); }));
  const n0 = await pics();
  await page.evaluate(() => { document.querySelector('#f-photo').click = () => {}; }); // dosya seçme penceresi açılmasın
  await click(page, '#v-ulke [data-act=addphoto]');
  await (await page.$('#f-photo')).uploadFile(path.join(FIX, 'photos', 'fb2.png'));
  ok(await until(async () => (await pics()) === n0 + 1 && (await draft()) === 1) && (await ownPics()) === 1, 'fotoğraf ekleyince “Taslak” görünüyor → ' + n0 + ' → ' + (await pics()) + ' fotoğraf, bu cihazda ' + (await ownPics()));
  ok(await reset() && await until(async () => (await pics()) === n0) && (await ownPics()) === 0 && (await stored(page)) === null, 'sıfırlayınca bu cihazda eklenen fotoğraf da gidiyor, “Taslak” gizleniyor → ' + (await pics()) + ' fotoğraf, bu cihazda ' + (await ownPics()));
  if (!wasEditing) await click(page, '#b-edit');
  await go(page, 'harita');
  await until(async () => (await view(page)) === 'harita');
  // biçimi bozuk dosyalar geri çevrilir
  fs.mkdirSync(OUT, { recursive: true });
  const up = async (name, text) => { const f = path.join(OUT, name); fs.writeFileSync(f, text); await page.evaluate(() => { document.querySelector('#toast').innerHTML = ''; }); await (await page.$('#f-import')).uploadFile(f); return until(() => txt(page, '#toast')); };
  const no = [await up('bozuk-1.json', '{"app":"seyir-defteri","state":'), await up('bozuk-2.json', J({ app: 'seyir-defteri', v: 1, state: { v: 2, countries: {}, places: [] } })), await up('bozuk-3.json', J({ app: 'baska', v: 1, state: { v: 1, countries: {}, places: [] } }))];
  ok(no.every((m) => m === 'Bu dosya bir Seyir Defteri yedeği değil.') && (await tally(page)) === '43/127/14' && (await draft()) === 0, 'yedek olmayan üç dosya geri çevrildi, veri değişmedi → ' + J(no));
  // kötü niyetli yedek
  const msg = await up('kotu-yedek.json', hostile());
  ok(msg === 'Yedek yüklendi.' && await until(async () => (await tally(page)) === '3/2/1'), 'kötü niyetli yedek süzülerek yüklendi: geçerli 3 ülke, 2 şehir, 1 yer kaldı → ' + (await tally(page)) + ' (' + msg + ')');
  await covered(page);
  const st = await stored(page), bad = sane(st);
  ok(bad.length === 0, 'kayıtlı durum derli toplu: bilinmeyen kodlar, __proto__, bozuk düzey ve kimlikler atıldı' + (bad.length ? ' → ' + bad.join(' ; ') : ''));
  ok((await draft()) === 1, 'yedekten yükleyince “Taslak” görünüyor');
  ok((await txt(page, '#brand-s')) === IMG + ' · ' + SVG + ' 41°01′K 28°57′D', 'sahip ve ev adındaki HTML düz metin olarak görünüyor → ' + (await txt(page, '#brand-s')));
  // bütün ekranları kötü veriyle gez
  const walk = [];
  for (const h of ['ulkeler', 'karne', 'planlar', 'album', 'ulke-tr', 'ulke-de', 'ulke-it', 'ulke-jp', 'harita']) {
    await go(page, h);
    walk.push(h.startsWith('ulke-') ? await countryReady(page, h.slice(5)) : await until(async () => (await view(page)) === h));
    if (h === 'ulke-it') {
      const it = await page.evaluate(() => { const b = document.querySelector('#v-ulke .vtog'); return { lv: document.querySelectorAll('[data-act=lv]').length, cov: document.querySelectorAll('#v-ulke .cov').length, pill: document.querySelector('#v-ulke .cp-head .pill').textContent, tog: b ? [b.getAttribute('data-act'), b.getAttribute('aria-pressed'), b.textContent.trim()] : null, old: /Uğradım|Gördüm|Avucumun|elle seçildi/.test(document.querySelector('#v-ulke').textContent) }; });
      ok(it.lv === 0 && it.cov === 0 && it.pill === 'Gezdim' && J(it.tog) === J(['unvisit', 'true', 'Gezdim']) && !it.old && (await secs(page)).startsWith('Şehirler,'), 'yedekteki eski düzey (3) okunuyor ama gösterilmiyor: tek durum “Gezdim”, düzey seçimi yok, yer eklenmemiş ülkede Bölgeler yok; sahibi şehirsiz ülkede de Şehirler bölümünü görüyor → ' + J(it) + ' | ' + (await secs(page)));
    }
    if (h === 'planlar') {
      ok((await txt(page, '#v-planlar .plan h3')) === X && (await txt(page, '#v-planlar .plan .notev')) === IMG && (await txt(page, '#v-planlar .plan-w')) === 'Bir gün', 'plan başlığı ve notu düz metin; bozuk tarih atılmış → ' + (await txt(page, '#v-planlar .plan h3')));
      await click(page, '#v-planlar [data-act=planedit]');
      ok(await until(() => has(page, '#pf-title')) && (await page.evaluate(() => document.querySelector('#pf-title').value)) === X && (await count(page, '#pf-chips .chip')) === 2 && (await page.evaluate(() => document.querySelector('#pf-title').placeholder)) === 'Örn. Balkan turu', 'plan düzenleme penceresi: başlık değer olarak duruyor, örnek metin “Örn. Balkan turu” → ' + (await page.evaluate(() => document.querySelector('#pf-title').value)));
      await click(page, '#layer [data-act=close]');
    }
    if (h === 'album') {
      const al = await until(() => page.evaluate(() => { const L = Array.from(document.querySelectorAll('#v-album .photos button > img')); return L.length && L.every((i) => i.complete) ? L.map((i) => [i.getAttribute('src').slice(0, 22), i.naturalWidth, i.getAttribute('alt')]) : false; }));
      ok(!!al && al.length >= 1 && al.length <= 2 && al.every((a) => a[0] === 'data:image/png;base64,' && a[1] === 32) && al[0][2] === X, 'geçersiz fotoğraflar alınmadı (9 kayıttan ' + (al ? al.length : 0) + ' alındı, hepsi gerçek PNG); açıklama öznitelikte düz metin → ' + J(al));
      await click(page, '#v-album .photos button');
      await until(() => has(page, '#lightbox img'));
      ok((await txt(page, '#lightbox figcaption')) === X, 'büyük görünümde açıklama düz metin');
      await click(page, '#lightbox [data-act=lbclose]');
    }
    if (h === 'ulke-tr') {
      const t = await page.evaluate(() => ({ n: document.querySelector('#v-ulke .pl-i b').textContent, kind: document.querySelector('#v-ulke .pl-i small').textContent, note: document.querySelector('#cp-note').value, notev: document.querySelector('#v-ulke .notev').textContent, cov: document.querySelector('#v-ulke .cov-t').textContent, lv: document.querySelectorAll('[data-act=lv]').length }));
      ok(t.n === IMG && t.kind.startsWith('<b onmouseover=window.__xss=1> · ') && t.note === '<script>window.__xss=1</script>' + X && t.notev === t.note && t.cov === '1/81bölgeye ayak bastım' && t.lv === 0, 'ülke sayfası: yer adı, türü ve not düz metin; bozuk düzey sayfaya hiç yazılmıyor (yalnızca bölge sayısı) → ' + J([t.n, t.kind, t.cov]));
    }
    if (h === 'ulke-jp') ok((await txt(page, '#v-ulke .cp-head .pill')) === 'Planda' && (await txt(page, '#v-ulke .pl-i b')) === SVG, 'planlanan durak adı düz metin → ' + (await txt(page, '#v-ulke .pl-i b')));
  }
  await mapClick(page, 'TR');
  ok((await txt(page, '#layer .chip')) === IMG, 'ülke kartındaki yer adı düz metin');
  await click(page, '#layer [data-act=close]');
  await click(page, '#b-set');
  await until(() => has(page, '#set-name'));
  ok((await page.evaluate(() => [document.querySelector('#set-name').value, document.querySelector('#set-home').value].join(' | '))) === IMG + ' | ' + SVG, 'ayarlar penceresi: ad ve ev girdilerde değer olarak duruyor');
  await click(page, '#layer [data-act=close]');
  const inj = await injected(page);
  ok(walk.every(Boolean) && inj.xss === 'undefined' && inj.proto === ',' && inj.on === 0 && inj.nodes === 0, 'hiçbir şey çalışmadı: window.__xss tanımsız, sızmış öğe ya da olay özniteliği yok, Object.prototype temiz → ' + J(inj));
  ok(page.rec.dlg.length === 0, 'pencere (alert/confirm/prompt) açılmadı');
  ok(await reset() && (await tally(page)) === '43/127/14', 'sıfırlayınca yayındaki veriye dönülüyor → ' + (await tally(page)));
  clean(page, ok, 'sitede sahibi');
  await ctx.close();
  // bu cihazın fotoğraf deposuna doğrudan yazılmış bozuk kayıt: adresi src özniteliğinden, kimliği data-id'den taşmaya çalışır
  const ctx2 = await browser.createBrowserContext();
  const p2 = await open(ctx2, S.origin + '/a/app.html?yalniz=1', { owner: true });
  await ready(p2);
  const BAD = 'data:image/png;base64,AAAA" onerror="window.__xss=1', KID = 'k' + X;
  await p2.evaluate((id, cap, data) => new Promise((res, rej) => {
    const r = indexedDB.open('seyir-defteri', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
    r.onerror = () => rej(r.error);
    r.onsuccess = () => { const tx = r.result.transaction('photos', 'readwrite'); tx.objectStore('photos').put({ id, cc: 'TR', cap, t: 9, w: 1, h: 1, data }); tx.oncomplete = () => { r.result.close(); res(true); }; tx.onerror = () => rej(tx.error); };
  }), KID, X, BAD);
  await p2.reload({ waitUntil: 'networkidle0' });
  await ready(p2);
  await go(p2, 'album');
  await until(async () => (await view(p2)) === 'album' && (await has(p2, '#v-album .photos button > img')));
  const raw = await p2.evaluate(() => Array.from(document.querySelectorAll('#v-album .photos button > img')).map((i) => [i.getAttribute('src'), i.getAttribute('alt'), i.parentElement.getAttribute('data-id')]));
  await click(p2, '#v-album .photos button');
  await until(() => has(p2, '#lightbox figure'));
  const big = await p2.evaluate(() => Array.from(document.querySelectorAll('#lightbox figure')).map((f) => [f.querySelector('img').getAttribute('src'), f.getAttribute('data-id'), (f.querySelector('figcaption') || {}).textContent]));
  await click(p2, '#lightbox [data-act=lbclose]');
  await go(p2, 'ulke-tr');
  await countryReady(p2, 'tr');
  const own = await until(() => p2.evaluate(() => { const L = Array.from(document.querySelectorAll('#v-ulke .photos img')); return L.length ? L.map((i) => [i.getAttribute('src'), i.parentElement.getAttribute('data-id')]) : false; }));
  const inj2 = await injected(p2), want = [J([[BAD, X, KID]]), J([[BAD, KID, X]]), J([[BAD, KID]])], got = [J(raw), J(big), J(own)];
  ok(got.join() === want.join() && inj2.xss === 'undefined' && inj2.on === 0 && inj2.nodes === 0 && p2.rec.dlg.length === 0,
    'fotoğraf deposundaki bozuk kayıt albümde, büyük görünümde ve ülke sayfasında yalnızca öznitelik değeri olarak duruyor, hiçbir şey çalışmıyor → ' + J(inj2) + got.map((g, k) => (g === want[k] ? '' : ' | ' + ['albüm', 'büyük görünüm', 'ülke sayfası'][k] + ' ' + g)).join(''));
  // bozuk adresli resmin yüklenememesi tarayıcının konsoluna düşer; beklenen bu satırlar ayıklanır, gerisi hata sayılır
  const noise = p2.rec.err.filter((e) => e.includes('ERR_INVALID_URL @ ' + BAD)).length;
  p2.rec.err = p2.rec.err.filter((e) => !e.includes('ERR_INVALID_URL @ ' + BAD));
  clean(p2, ok, 'bozuk depo kaydı (yüklenemeyen resim için beklenen ' + noise + ' konsol satırı ayıklandı)');
  await ctx2.close();
});

await part('4. çerçevesiz açılış: /a/app.html#karne → /seyir-defteri#karne', async () => {
  const ctx = await browser.createBrowserContext();
  const base = await open(ctx, S.origin + '/seyir-defteri#karne');
  const len = await base.evaluate(() => history.length);
  await base.close();
  const page = await open(ctx, S.origin + '/a/app.html#karne');
  ok(await until(() => page.url() === S.origin + '/seyir-defteri#karne'), 'yalniz parametresi olmadan açılan app.html asıl sayfaya gitti → ' + page.url().slice(S.origin.length));
  const f = await inner(page);
  await ready(f);
  ok((await view(f)) === 'karne' && (await hash(f)) === '#karne' && (await f.evaluate(() => document.querySelector('.tab[aria-current=page]').getAttribute('data-tab'))) === 'karne', 'iframe Karne’de açıldı → ' + (await view(f)) + ' ' + (await hash(f)));
  ok((await page.evaluate(() => history.length)) === len, 'yönlendirme geçmişe kayıt eklemedi (location.replace) → history.length ' + (await page.evaluate(() => history.length)) + ', doğrudan açılışta ' + len);
  clean(page, ok, 'çerçevesiz açılış');
  await page.close();
  const p2 = await open(ctx, S.origin + '/a/app.html?gorunum=deniz#ulke-tr');
  ok(await until(() => p2.url() === S.origin + '/seyir-defteri?gorunum=deniz#ulke-tr'), 'sorgu ve bölüm adresi yönlendirmede korunuyor → ' + p2.url().slice(S.origin.length));
  const f2 = await inner(p2);
  await ready(f2); await countryReady(f2, 'tr');
  ok((await view(f2)) === 'ulke' && (await skin(f2)) === 'deniz/light', 'iframe ülke sayfasında, görünüm deniz → ' + (await view(f2)) + ', ' + (await skin(f2)));
  clean(p2, ok, 'çerçevesiz açılış (sorgulu)');
  await ctx.close();
});

await part('5. site sayfasının içinde: /seyir-defteri', async () => {
  const ctx = await browser.createBrowserContext();
  const page = await open(ctx, S.origin + '/seyir-defteri#ulke-tr');
  const f = await inner(page);
  await ready(f); await countryReady(f, 'tr');
  const both = async () => (await hash(page)) + ' ' + (await hash(f)) + ' ' + (await view(f));
  const hist = () => page.evaluate(() => history.length);
  const len0 = await hist();
  await page.evaluate(() => { window.__m = 1; }); await f.evaluate(() => { window.__m = 1; });
  ok((await both()) === '#ulke-tr #ulke-tr ulke' && (await txt(f, '#v-ulke h1')) === 'Türkiye' && (await cls(f)) === 'site visitor', 'derin bağlantı /seyir-defteri#ulke-tr: iframe Türkiye sayfasında → ' + (await both()));
  const box = await page.evaluate(() => { const r = document.querySelector('iframe').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
  ok(J(box) === '[0,64,390,696]' && (await f.evaluate(() => Math.round(document.querySelector('.tabs').getBoundingClientRect().bottom))) === 696, 'iframe 64 px başlığın altını dolduruyor, sekmeler altta → ' + J(box));
  let len = await hist();
  await click(f, '.tab[data-tab=karne]');
  ok(await until(async () => (await both()) === '#karne #karne karne') && (await hist()) === len + 1, 'iframe içinde sekmeye tıklamak ana sayfanın adresini güncelledi, geçmişe tek kayıt eklendi → ' + (await both()) + ', geçmiş +' + ((await hist()) - len));
  await page.evaluate(() => history.back());
  ok(await until(async () => (await both()) === '#ulke-tr #ulke-tr ulke') && (await txt(f, '#v-ulke h1')) === 'Türkiye', 'Geri: ana sayfa ve iframe birlikte ülke sayfasına döndü → ' + (await both()));
  await page.evaluate(() => history.forward());
  ok(await until(async () => (await both()) === '#karne #karne karne'), 'İleri: ikisi de Karne’de → ' + (await both()));
  len = await hist();
  await page.evaluate(() => { location.hash = 'ulkeler'; });
  ok(await until(async () => (await both()) === '#ulkeler #ulkeler ulkeler') && (await hist()) === len + 1, 'ana sayfanın adresini değiştirmek iframe’i sürdü → ' + (await both()) + ', geçmiş +' + ((await hist()) - len));
  await page.evaluate(() => history.back());
  ok(await until(async () => (await both()) === '#karne #karne karne'), 'Geri: ana sayfanın kaydından dönünce iframe de Karne’de → ' + (await both()));
  await click(f, '#v-karne [data-act=country][data-cc=DE]');
  ok(await until(async () => (await both()) === '#ulke-de #ulke-de ulke') && await countryReady(f, 'de'), 'iframe içinde ülkeye gitmek adresi güncelledi → ' + (await both()));
  await click(f, '#v-ulke [data-act=back]');
  ok(await until(async () => (await both()) === '#karne #karne karne'), 'ülke sayfasındaki Geri düğmesi son sekmeye döndürdü, adres izledi → ' + (await both()));
  ok((await page.evaluate(() => window.__m)) === 1 && (await f.evaluate(() => window.__m)) === 1 && page.rec.req.filter((u) => /^\/(seyir-defteri|a\/app\.html)$/.test(new URL(u).pathname)).length === 2, 'bütün bunlar olurken sarmalayıcı da iframe de yeniden yüklenmedi → belge isteği ' + page.rec.req.filter((u) => /^\/(seyir-defteri|a\/app\.html)$/.test(new URL(u).pathname)).length);
  ok((await skin(f)) === 'sade/light', 'varsayılan görünüm sade, tema açık → ' + (await skin(f)));
  ok(nothing(await kept(f)), 'iframe içindeki ziyaretçi de bir şey saklamadı → ' + J(await kept(f)));
  clean(page, ok, 'iframe içinde');
  await page.close();
  // düz giriş ve gizli sekme
  const p1 = await open(ctx, S.origin + '/seyir-defteri');
  const f1 = await inner(p1);
  await ready(f1);
  const len1 = await p1.evaluate(() => history.length);
  ok((await hash(p1)) === '' && (await view(f1)) === 'harita' && (await tally(f1)) === '43/127/14', 'düz giriş /seyir-defteri: harita açık, ana sayfanın adresine dokunulmadı → ' + J(p1.url().slice(S.origin.length)));
  ok(len0 === len1, 'derin bağlantıyla açılış geçmişe kayıt eklemedi → history.length ' + len0 + ', düz girişte ' + len1);
  // iframe sayfadan kaldırılırsa ana sayfa adres değişikliğinde hata vermemeli
  await p1.evaluate(() => { document.querySelector('iframe').remove(); location.hash = 'karne'; });
  await until(async () => (await hash(p1)) === '#karne');
  await p1.evaluate(() => new Promise((r) => setTimeout(r, 150)));
  ok((await hash(p1)) === '#karne' && p1.rec.err.length === 0, 'iframe kaldırıldıktan sonra ana sayfanın adresi değişince hata yok, adres yerinde → ' + (await hash(p1)) + ' ' + J(p1.rec.err.slice(0, 2)));
  clean(p1, ok, 'iframe, düz giriş');
  await p1.close();
  const p2 = await open(ctx, S.origin + '/seyir-defteri#planlar');
  const f2 = await inner(p2);
  await ready(f2);
  ok(await until(async () => (await hash(p2)) === '#harita' && (await hash(f2)) === '#harita' && (await view(f2)) === 'harita') && (await p2.evaluate(() => history.length)) === len1, 'ziyaretçide gizli sekme (/seyir-defteri#planlar): harita, iki adres de #harita, fazladan geçmiş kaydı yok → ' + (await hash(p2)) + ' ' + (await hash(f2)) + ' ' + (await view(f2)));
  clean(p2, ok, 'iframe, gizli sekme');
  await p2.close();
  // görünüm seçimi ve koyu işletim sistemi teması
  const p3 = await open(ctx, S.origin + '/seyir-defteri?gorunum=deniz', { vp: DESK, dark: true });
  const f3 = await inner(p3);
  await ready(f3);
  ok((await skin(f3)) === 'deniz/light' && (await p3.evaluate(() => location.search + location.hash)) === '?gorunum=deniz', '/seyir-defteri?gorunum=deniz → iframe içinde html[data-skin="deniz"], tema yine açık (koyu sistem temasında da) → ' + (await skin(f3)));
  clean(p3, ok, 'iframe, deniz görünümü');
  await p3.close();
  for (const [q, want] of [['?yalniz=1&gorunum=deniz', 'deniz/light'], ['?yalniz=1&gorunum=sade', 'sade/light'], ['?yalniz=1&gorunum=baska', 'sade/light']]) {
    const p5 = await open(ctx, S.origin + '/a/app.html' + q, { dark: true });
    await ready(p5);
    ok((await skin(p5)) === want, 'çerçevesiz /a/app.html' + q + ' → kendi sorgusundan ' + (await skin(p5)));
    const bs = await p5.evaluate(() => { const b = document.querySelector('#b-set'), a = document.querySelector('#about button'), t = document.querySelector('#ttl'); return [b.getAttribute('aria-label'), b.getAttribute('data-act'), !!b.querySelector('svg circle'), b.getClientRects().length > 0, !!a && a.getClientRects().length > 0, !!t && t.getClientRects().length > 0]; });
    if (want === 'deniz/light') {
      ok(bs[0] === 'Hakkında ve kaynaklar' && bs[1] === 'settings' && bs[2] && bs[3] && !bs[4] && !bs[5], 'deniz görünümü, telefon: #b-set “Hakkında ve kaynaklar” düğmesi (bilgi simgesi) çiziliyor; sade görünümün satırı ve bölüm adı çizilmiyor → ' + J(bs));
      await click(p5, '#b-set');
      ok((await sheetTitle(p5)) === 'Seyir Defteri hakkında' && (await p5.evaluate(() => Array.from(document.querySelectorAll('#layer .sheet-b p:not(.credits)')).map((x) => x.textContent))).join('|') === P1 + '|' + P2, 'deniz görünümü: #b-set hakkında penceresini açıyor, metin aynı');
      await click(p5, '#layer [data-act=close]');
    } else ok(bs[0] === 'Hakkında ve kaynaklar' && bs[1] === 'settings' && !bs[3] && bs[4] && bs[5], 'sade görünüm, telefon: #b-set çizilmiyor; “Hakkında ve kaynaklar” satırı ve bölüm adı çiziliyor → ' + J(bs));
    clean(p5, ok, 'görünüm ' + q);
    await p5.close();
  }
  // sade görünüm, geniş ekran: sağ üstte simge yerine “Hakkında” sözcüğü; telefon satırı ve bölüm adı çizilmez
  const p6 = await open(ctx, S.origin + '/a/app.html?yalniz=1', { vp: DESK });
  await ready(p6);
  const wide = await p6.evaluate(() => { const b = document.querySelector('#b-set'), a = document.querySelector('#about button'), t = document.querySelector('#ttl'), r = b.getBoundingClientRect(); return [b.getClientRects().length > 0 && r.width > 40, getComputedStyle(b, '::after').content, b.getAttribute('aria-label'), !!a && a.getClientRects().length > 0, !!t && t.getClientRects().length > 0]; });
  ok(wide[0] && wide[1] === '"Hakkında"' && wide[2] === 'Hakkında ve kaynaklar' && !wide[3] && !wide[4], 'sade görünüm, 1280 px: #b-set “Hakkında” sözcüğüyle çiziliyor; telefon satırı ve bölüm adı çizilmiyor → ' + J(wide));
  await click(p6, '#b-set');
  ok((await sheetTitle(p6)) === 'Seyir Defteri hakkında', 'geniş ekranda “Hakkında” aynı pencereyi açıyor → ' + (await sheetTitle(p6)));
  clean(p6, ok, 'sade, geniş ekran');
  await p6.close();
  await ctx.close();
  // sahibi iframe içinde
  const octx = await browser.createBrowserContext();
  const p4 = await open(octx, S.origin + '/seyir-defteri#karne', { owner: true });
  const f4 = await inner(p4);
  await ready(f4);
  ok((await cls(f4)) === 'site owner' && (await view(f4)) === 'karne' && (await shown(f4, '#b-edit')) === 1, 'yönetici bayrağı varken iframe içinde sahibi kipi → ' + (await cls(f4)));
  clean(p4, ok, 'iframe, sahibi');
  await octx.close();
});

await part('6. her sürüm, masaüstü 1280×800 ve telefon 390×760', async () => {
  for (const [u, o] of [['/a/app.html?yalniz=1', {}], ['/b/app.html?yalniz=1', { plans: true }], ['/p/app.html?yalniz=1', { plans: true }], ['/seyir-defteri', { framed: true }], ['/tek/seyir-defteri.html', { single: true, plans: true }]]) {
    for (const [vn, vp] of [['masaüstü', DESK], ['telefon', PHONE]]) {
      const ctx = await browser.createBrowserContext();
      const page = await open(ctx, S.origin + u, { vp, single: o.single });
      const t = o.framed ? await inner(page) : page;
      const r = await ready(t);
      const m = await t.evaluate(() => { const b = document.querySelector('#mapbox').getBoundingClientRect(); return { paths: document.querySelectorAll('#wmap path[data-cc]').length, painted: document.querySelectorAll('#wmap path.c.v').length, pins: document.querySelectorAll('#wmap .pins circle').length, box: [Math.round(b.width), Math.round(b.height)], w: innerWidth }; });
      ok(!!r && m.paths > 200 && m.painted >= 30 && m.pins === PINS + (o.plans ? STOPS : 0) && m.box[0] > m.w * 0.6 && m.box[1] >= 200 && (await tally(t)) === '43/127/14' && (await view(t)) === 'harita', u + ' ' + vn + ': dünya haritası çizildi → ' + m.paths + ' ülke yolu, ' + m.painted + ' boyalı, ' + m.pins + ' işaret (beklenen ' + (PINS + (o.plans ? STOPS : 0)) + '), harita ' + m.box.join('×') + ', ' + (await tally(t)));
      if (!o.single) {
        const hd = await t.evaluate(() => { const m = (n) => (document.querySelector('meta[name="' + n + '"]') || { content: null }).content; return { lang: document.documentElement.lang, meta: ['robots', 'googlebot', 'sd-mode', 'sd-owner', 'sd-host'].map(m).join(' | '), far: Array.from(document.querySelectorAll('[src],[href]')).map((e) => e.getAttribute('src') || e.getAttribute('href') || '').filter((x) => /^(https?:)?\/\//.test(x)) }; });
        ok((await skin(t)) === 'sade/light' && hd.lang === 'tr' && hd.meta === 'noindex | noindex, indexifembedded | site | adminAuth | /seyir-defteri' && hd.far.length === 0, u + ' ' + vn + ': html[lang="tr"][data-skin="sade"][data-theme="light"], baş etiketleri yerinde, başka sunucuyu gösteren öğe yok → ' + (await skin(t)) + ' | ' + hd.meta + (hd.far.length ? ' | ' + J(hd.far.slice(0, 3)) : ''));
      }
      clean(page, ok, u + ' ' + vn);
      await ctx.close();
    }
  }
});

await part('7. kötü niyetli yedek yayınlanırsa: yedek → makeSeed → build → /x/app.html?yalniz=1 (ziyaretçi)', async () => {
  const r = makeSeed(JSON.parse(hostile()), { plans: true, now: Date.now(), current: { seed: fixture(), files: [] } });
  const sd = r.seed, files = r.photoFiles.map((f) => f.file);
  ok(Object.keys(sd.countries).sort().join() === 'DE,IT,TR' && sd.places.length === 3 && sd.plans.length === 1 && J(files) === '["f1.png","ok1.png"]' && J(r.photoList.map((p) => [p.id, p.data, p.cap])) === J([['f1', 'photos/f1.png', ''], ['ok1', 'photos/ok1.png', X]]) && !/polluted/.test(J(sd)),
    'yayın aracı yedeği süzdü: 3 ülke, 3 yer, 1 plan; 9 fotoğraf kaydından yalnızca verisi gerçek PNG olan ikisi dosyaya dönüştü (bozuk kimlik yerine f1) → ' + J([Object.keys(sd.countries), sd.places.length, sd.plans.length, files]));
  put('x/app.html', build({ variant: 'site', seed: sd, photos: r.photoList }));
  for (const f of r.photoFiles) put('x/photos/' + f.file, f.bytes);
  const html = fs.readFileSync(put('x/app.html', build({ variant: 'site', seed: sd, photos: r.photoList })), 'utf8');
  const body = html.slice(html.indexOf('<body')).replace(/<script[^>]*>/g, '');
  ok(!/<img src=x|<svg onload|<b onmouseover|<script>window\.__xss/.test(body), 'sayfaya gömülen veride açık “<” kalmamış (jsafe): kötü metinler HTML olarak okunamıyor');
  const ctx = await browser.createBrowserContext();
  const page = await open(ctx, S.origin + '/x/app.html?yalniz=1', { init: spy });
  await ready(page);
  ok((await cls(page)) === 'site visitor' && (await tally(page)) === '3/2/1' && (await tabs(page)) === 'harita,ulkeler,karne,planlar,album' && (await txt(page, '#brand-s')) === IMG + ' · ' + SVG + ' 41°01′K 28°57′D', 'ziyaretçi sayfası açıldı; sahip ve ev adı düz metin → ' + (await tally(page)) + ' | ' + (await txt(page, '#brand-s')));
  const walk = [];
  await mapClick(page, 'TR');
  walk.push((await txt(page, '#layer .chip')) === IMG);
  await click(page, '#layer [data-act=close]');
  await click(page, '#b-set');
  walk.push((await sheetTitle(page)) === 'Seyir Defteri hakkında');
  await click(page, '#layer [data-act=close]');
  let it = null;
  for (const h of ['ulkeler', 'karne', 'planlar', 'album', 'ulke-tr', 'ulke-de', 'ulke-it', 'ulke-jp', 'harita']) {
    await go(page, h);
    walk.push(!!(h.startsWith('ulke-') ? await countryReady(page, h.slice(5)) : await until(async () => (await view(page)) === h)));
    if (h === 'ulke-it') it = [await secs(page), await count(page, '#v-ulke .cov, [data-act=lv]'), await txt(page, '#v-ulke .cp-head .pill')];
    if (h === 'planlar') walk.push((await txt(page, '#v-planlar .plan h3')) === X && (await txt(page, '#v-planlar .plan .notev')) === IMG);
    if (h === 'album') {
      const al = await until(() => page.evaluate(() => { const L = Array.from(document.querySelectorAll('#v-album .photos button > img')); return L.length && L.every((i) => i.complete) ? L.map((i) => [i.getAttribute('src'), i.naturalWidth, i.getAttribute('alt')]) : false; }));
      walk.push(J(al) === J([['photos/ok1.png', 32, X], ['photos/f1.png', 32, 'Türkiye']]));
      await click(page, '#v-album .photos button');
      await until(() => has(page, '#lightbox img'));
      walk.push((await txt(page, '#lightbox figcaption')) === X);
      await click(page, '#lightbox [data-act=lbclose]');
    }
    if (h === 'ulke-tr') {
      const t = await page.evaluate(() => ({ n: document.querySelector('#v-ulke .pl-i b').textContent, notev: (document.querySelector('#v-ulke .notev') || {}).textContent, secs: Array.from(document.querySelectorAll('#v-ulke .sec h2')).map((x) => x.textContent).join(',') }));
      walk.push(t.n === IMG && t.notev === '<script>window.__xss=1</script>' + X && t.secs.includes('Not') && t.secs.includes('Fotoğraflar'));
    }
    if (h === 'ulke-jp') walk.push((await txt(page, '#v-ulke .pl-i b')) === SVG);
  }
  const inj = await injected(page);
  ok(walk.every(Boolean) && walk.length === 16, 'bütün ekranlar gezildi; adlar, notlar, plan ve fotoğraf açıklaması düz metin olarak görünüyor → ' + J(walk));
  ok(J(it) === J(['Künye,Komşular', 0, 'Gezdim']), 'şehri, yeri, notu ve fotoğrafı olmayan ülkede (İtalya) ziyaretçi yalnızca Künye ve Komşular görüyor; yayındaki eski düzey (3) gösterilmiyor, durum “Gezdim” → ' + J(it));
  ok(inj.xss === 'undefined' && inj.proto === ',' && inj.on === 0 && inj.nodes === 0 && page.rec.dlg.length === 0, 'ziyaretçide hiçbir şey çalışmadı: window.__xss tanımsız, sızmış öğe ya da olay özniteliği yok, pencere yok → ' + J(inj));
  ok(nothing(await kept(page)), 'ziyaretçi bir şey saklamadı → ' + J(await kept(page)));
  clean(page, ok, 'kötü niyetli yayın');
  await ctx.close();
});

await part('8. boş veri yayınlanırsa (ülke yok, tek plan): /e/app.html?yalniz=1 (ziyaretçi, dört sekme)', async () => {
  put('e/app.html', build({ variant: 'site', seed: Object.assign({}, fixture(), { countries: {}, places: [], cache: {}, plans: [{ id: 'pl1', title: 'Örnek plan: boş', when: '', note: 'Örnek not', ccs: [], stops: [] }] }), photos: [] }));
  const ctx = await browser.createBrowserContext();
  const page = await open(ctx, S.origin + '/e/app.html?yalniz=1', { init: spy });
  await ready(page);
  const texts = [];
  const B = await boxes(page), m = await page.evaluate(() => ({ painted: document.querySelectorAll('#wmap path.c.v, #wmap path.pl').length, pins: document.querySelectorAll('#wmap .pins circle').length, extra: document.querySelector('#extra').textContent.trim() }));
  ok((await cls(page)) === 'site visitor' && (await tally(page)) === '0/0/0' && m.painted === 0 && (await view(page)) === 'harita', 'boş veriyle ziyaretçi sayfası açılıyor: sayılar sıfır, boyalı ülke yok → ' + (await tally(page)) + ', ' + m.painted + ' boyalı ülke, ' + m.pins + ' işaret');
  ok((await tabs(page)) === 'harita,ulkeler,karne,planlar' && even(B, 390), 'dört sekme (Albüm gizli) 390 px ekranı boşluksuz ve eşit paylaşıyor → ' + (await tabs(page)) + ' ' + J(B));
  ok(m.extra === '', 'harita yan listesi boş; ziyaretçiye yönerge yazılmıyor → ' + J(m.extra));
  texts.push(await seen(page));
  await click(page, '.tab[data-tab=ulkeler]');
  ok(await until(async () => (await view(page)) === 'ulkeler' && (await txt(page, '#l-rows .empty')) === 'Bu listede ülke yok.'), 'ülkeler (Gezdiklerim): yalın tek satır → ' + (await txt(page, '#l-rows .empty')));
  await click(page, '#l-f [data-act=filter][data-f=p]');
  ok(await until(async () => (await txt(page, '#l-rows .empty')) === 'Planda ülke yok.'), 'ülkeler (Planda): yalın tek satır, yönerge yok → ' + (await txt(page, '#l-rows .empty')));
  texts.push(await seen(page));
  await click(page, '.tab[data-tab=karne]');
  ok(await until(async () => (await view(page)) === 'karne' && (await txt(page, '#v-karne .empty')) === 'Henüz ülke eklenmedi.'), 'karne: yalın tek satır → ' + (await txt(page, '#v-karne .empty')));
  texts.push(await seen(page));
  await click(page, '.tab[data-tab=planlar]');
  await until(async () => (await view(page)) === 'planlar');
  ok((await count(page, '#v-planlar .plan')) === 1 && (await txt(page, '#v-planlar .plan h3')) === 'Örnek plan: boş' && (await txt(page, '#v-planlar .plan .notev')) === 'Örnek not' && (await shown(page, '[data-edit]')) === 0, 'planlar: tek plan görünüyor, düzenleme düğmesi çizilmiyor → ' + (await count(page, '#v-planlar .plan')) + ' plan, “' + (await txt(page, '#v-planlar .plan h3')) + '”');
  texts.push(await seen(page));
  const you = texts.map((x) => (YOU.exec(x) || [''])[0]).filter(Boolean);
  ok(you.length === 0 && texts.length === 4, 'boş ekranlarda da görünen metinde ikinci kişi ve “Düzenle” ipucu yok (' + texts.length + ' ekran)' + (you.length ? ' → ' + J(you) : ''));
  ok(nothing(await kept(page)), 'ziyaretçi bir şey saklamadı → ' + J(await kept(page)));
  clean(page, ok, 'boş yayın');
  await ctx.close();
});

await part('9. gece haritası: düz harita, sayı bandı ve dili, işaretler düğmesi, ?harita=gri', async () => {
  /* haritanın ve bandın durumu, tek bakışta */
  const look = (t) => t.evaluate(() => {
    const vis = (s) => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; };
    const tx = (s) => { const e = document.querySelector(s); return e ? e.textContent.trim() : null; };
    const pg = document.querySelector('#wmap .pins'), pb = document.querySelector('#b-pins'), mb = document.querySelector('#mapbox').getBoundingClientRect(), tb = document.querySelector('#tally').getBoundingClientRect();
    const g = document.querySelector('#wmap path.c').parentNode.getBBox(); // ülkelerin kapladığı alan (yakınlaşmadan önce)
    const sub = document.querySelector('#t-sub b');
    return {
      h: document.documentElement.getAttribute('data-harita'), lang: document.querySelector('#tally').getAttribute('lang'),
      n: ['#t-cl', '#t-sl', '#t-yl', '#t-pl'].map(tx).join('/'), p: tx('#t-p'), sub: sub ? sub.textContent : null, pv: vis('.tn-p'), sv: vis('#t-sub'),
      sphere: !!(document.querySelector('#wmap path.sphere') || { getAttribute: () => null }).getAttribute('d'), grat: !!(document.querySelector('#wmap path.grat') || { getAttribute: () => null }).getAttribute('d'),
      far: pg ? pg.classList.contains('far') : null, pins: pg ? pg.querySelectorAll('circle').length : 0, pb: vis('#b-pins'), pressed: pb ? pb.getAttribute('aria-pressed') : null,
      above: tb.bottom <= mb.top + 1, ratio: Math.round((mb.width / mb.height) * 100) / 100, fill: Math.round(Math.max(g.width / mb.width, g.height / mb.height) * 100) / 100,
    };
  });
  const TR = JSON.stringify({ state: { language: 'tr' }, version: 0 }), EN = JSON.stringify({ state: { language: 'en' }, version: 0 });
  // masaüstü, site sürümü: dil seçimi yokken sitenin varsayılanı (İngilizce)
  {
    const ctx = await browser.createBrowserContext();
    const page = await open(ctx, S.origin + '/a/app.html?yalniz=1', { vp: DESK });
    await ready(page);
    let L = await look(page);
    ok(L.h === 'gece' && !L.sphere && !L.grat && L.fill >= 0.97 && L.ratio >= 1.95, 'masaüstü: data-harita="gece", düz harita kutuyu dolduruyor (ekran alçaksa yüksekliğe sığar), çerçeve ve enlem-boylam ağı yok → ' + J({ h: L.h, sphere: L.sphere, grat: L.grat, fill: L.fill, ratio: L.ratio }));
    ok(L.pv && !L.sv && L.above && (await tally(page)) === '43/127/14', 'masaüstü: sayı bandı haritanın üstünde, dört sayı görünüyor, alt satır gizli → ' + J({ pv: L.pv, sv: L.sv, above: L.above }) + ' ' + (await tally(page)));
    ok(L.lang === 'en' && L.n === 'countries/cities/places/of the world' && L.p === L.sub.replace('%', '') + '%', 'dil seçimi yokken bant İngilizce (sitenin varsayılanı), yüzde alt satırdakiyle aynı → ' + L.lang + ' ' + L.n + ' ' + L.p + ' (alt satır ' + L.sub + ')');
    await page.evaluate((v) => { sessionStorage.setItem('language-storage', v); dispatchEvent(new StorageEvent('storage', { key: 'language-storage', newValue: v })); }, TR);
    L = await until(async () => { const x = await look(page); return x.lang === 'tr' ? x : false; }, 3000) || (await look(page));
    ok(L.lang === 'tr' && L.n === 'ülke/şehir/yer/dünyanın' && L.p === L.sub, 'site Türkçeye geçince bant da Türkçe → ' + L.lang + ' ' + L.n + ' ' + L.p);
    ok(L.far === true && L.pb && L.pressed === 'false' && L.pins === PINS, 'dünya görünümünde işaretler gizli, “işaretler” düğmesi görünüyor → ' + J({ far: L.far, pb: L.pb, pressed: L.pressed, pins: L.pins }));
    await click(page, '#b-pins');
    L = await look(page);
    ok(L.far === false && L.pressed === 'true', 'düğmeye basınca işaretler görünüyor → ' + J({ far: L.far, pressed: L.pressed }));
    await click(page, '#b-pins');
    L = await look(page);
    ok(L.far === true && L.pressed === 'false', 'yeniden basınca gizleniyor → ' + J({ far: L.far, pressed: L.pressed }));
    const k = () => page.evaluate(() => { const m = /scale\(([\d.]+)/.exec(document.querySelector('#wmap .pins').parentNode.getAttribute('transform') || ''); return m ? +m[1] : 1; });
    await click(page, '[data-act="zin"]'); await until(async () => (await k()) > 1.85, 3000);
    ok((await look(page)).far === true, 'bir kez yakınlaşınca (×1,9) işaretler hâlâ gizli → ölçek ' + (await k()));
    const labels = await page.evaluate(() => Array.from(document.querySelectorAll('#wmap text.lb')).filter((t) => t.style.display !== 'none').map((t) => t.classList.contains('city')));
    ok(labels.length > 0 && !labels.some(Boolean), 'ilk yakınlaşmada yalnız ülke adları görünüyor');
    await click(page, '[data-act="zin"]');
    const near = await until(async () => ((await look(page)).far === false ? true : false), 4000);
    ok(near === true, 'iki kez yakınlaşınca işaretler kendiliğinden görünüyor → ölçek ' + (await k()));
    clean(page, ok, 'gece haritası, masaüstü');
    await ctx.close();
  }
  // telefon: bant haritanın üstünde, harita kenardan kenara
  {
    const ctx = await browser.createBrowserContext();
    const page = await open(ctx, S.origin + '/a/app.html?yalniz=1', { vp: PHONE });
    await ready(page);
    const L = await look(page), w = await page.evaluate(() => { const b = document.querySelector('#mapbox').getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right), innerWidth]; });
    ok(L.h === 'gece' && L.pv && L.above && L.far === true && L.pb && w[0] === 0 && w[1] === w[2], 'telefon: bant haritanın üstünde, harita ekranın iki kenarına değiyor, işaretler gizli → ' + J({ pv: L.pv, above: L.above, far: L.far, pb: L.pb, box: w }));
    clean(page, ok, 'gece haritası, telefon');
    await ctx.close();
  }
  // sitenin sayfası içinde: dil seçimi ana sayfada değişince çerçevedeki bant da değişir (aynı köken, storage olayı)
  {
    const ctx = await browser.createBrowserContext();
    const page = await open(ctx, S.origin + '/seyir-defteri', { vp: DESK });
    const t = await inner(page);
    await ready(t);
    ok((await look(t)).lang === 'en', 'çerçevede, dil seçimi yokken bant İngilizce');
    await page.evaluate((v) => sessionStorage.setItem('language-storage', v), TR);
    let L = await until(async () => { const x = await look(t); return x.lang === 'tr' ? x : false; }, 4000);
    ok(!!L && L.n === 'ülke/şehir/yer/dünyanın', 'ana sayfada dil Türkçe yapılınca çerçevedeki bant Türkçe → ' + (L ? L.n : (await look(t)).n));
    await page.evaluate((v) => sessionStorage.setItem('language-storage', v), EN);
    L = await until(async () => { const x = await look(t); return x.lang === 'en' ? x : false; }, 4000);
    ok(!!L && L.n === 'countries/cities/places/of the world', 'İngilizceye dönünce bant da döner → ' + (L ? L.n : (await look(t)).n));
    clean(page, ok, 'gece haritası, çerçevede');
    await ctx.close();
  }
  // eski görünümler değişmedi: ?harita=gri (gri harita), ?gorunum=deniz ve tek dosya sürümü
  for (const [u, o, nm] of [['/a/app.html?yalniz=1&harita=gri', {}, '?harita=gri'], ['/a/app.html?yalniz=1&gorunum=deniz', {}, '?gorunum=deniz'], ['/tek/seyir-defteri.html', { single: true }, 'tek dosya']]) {
    for (const [vn, vp] of [['masaüstü', DESK], ['telefon', PHONE]]) {
      const ctx = await browser.createBrowserContext();
      const page = await open(ctx, S.origin + u, { vp, single: o.single });
      await ready(page);
      const L = await look(page);
      const farOk = vn === 'masaüstü' ? L.far === false : L.far === true; // eski kural: işaretler yalnızca telefonda, dünya görünümünde gizli
      ok(L.sphere && L.grat && !L.pv && L.sv && !L.pb && farOk && (await tally(page)) === '43/127/14', nm + ' ' + vn + ': eski harita (çerçeve ve ağ var), dördüncü sayı ve işaret düğmesi yok, alt satır görünüyor → ' + J({ h: L.h, sphere: L.sphere, grat: L.grat, pv: L.pv, sv: L.sv, pb: L.pb, far: L.far }));
      clean(page, ok, nm + ' ' + vn);
      await ctx.close();
    }
  }
});

const left = leftovers();
ok(left.length === 0, 'bakılmamış konsol ya da sayfa hatası kalmadı' + (left.length ? ' → ' + left.join(' ; ') : ''));
console.log((C.fails ? C.fails + ' TEST BAŞARISIZ (' + C.n + ' kontrolden)' : 'TÜM TESTLER GEÇTİ (' + C.n + ' kontrol)') + (ONLY.length ? ' — yalnızca bölüm ' + ONLY.join(', ') : ''));
await browser.close(); S.close();
process.exit(C.fails ? 1 : 0);
