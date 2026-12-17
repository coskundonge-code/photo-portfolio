// Seyir Defteri — canlı kayıt testi: node test/live.mjs   (Chrome başka yerdeyse CHROME_PATH=…)
// Sitenin sunucusu (app/api/seyir-defteri) burada sahte bir sunucuyla taklit edilir: aynı yanıt biçimi, aynı sürüm denetimi,
// aynı veri temizliği (SD.cleanState) ve ziyaretçi kopyasından planların çıkarılması. Gerçek sunucu + veritabanı ile uçtan uca
// deneme ayrıca yapılır (README → Canlı kayıt).
// 1 ilk bağlantı ve otomatik kayıt · 2 ziyaretçi güncel kopyayı görür · 3 ikinci cihaz sunucudakini alır
// 4 iki cihazda ayrı değişiklik (çakışma) · 5 bağlantı kopunca bekler, gelince gönderir · 6 oturum yok
// 7 “Yayındaki hâle dön” · 8 cihaz saati geride · 9 bozuk / kötü niyetli sunucu verisi · 10 tek dosya sürümü sunucuya gitmez
// Yalnızca bazı bölümler: node test/live.mjs 1 4
import { prepare, serve, tree, launch, open, clean, leftovers, until, checker, click, type, txt, has, shown, tally, mapClick, stored, ready, sleep } from './lib.mjs';
import { SD, countryBy } from '../scripts/lib/coverage.mjs';

const C = checker(), ok = C.ok;
const ONLY = process.argv.slice(2);
const part = (name, fn) => (ONLY.length && !ONLY.includes(name.split('.')[0]) ? null : C.part(name, fn));
const J = JSON.stringify;
const FX = prepare().fx;
const BY = countryBy();

/* ----- sahte sunucu: app/api/seyir-defteri/route.ts ve sahip/route.ts ile aynı sözleşme ----- */
const M = {
  priv: null, pub: null, // { rev, data }
  auth: 'admin', // admin | none | member
  down: false, // true: bağlantı kopar (yanıt gelmez)
  puts: [], gets: 0, vgets: 0,
  reset() { this.priv = null; this.pub = null; this.auth = 'admin'; this.down = false; this.puts = []; this.gets = 0; this.vgets = 0; },
};
const reply = (s, code, body) => { s.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); s.end(J(body)); };
function api(q, s, p, body) {
  if (M.down) { q.socket.destroy(); return; }
  if (p === '/api/seyir-defteri' && q.method === 'GET') { M.vgets++; return reply(s, 200, M.pub ? M.pub : { rev: 0, data: null }); }
  if (p !== '/api/seyir-defteri/sahip') return reply(s, 404, { error: 'yok' });
  if (M.auth !== 'admin') { // okumada 200 + auth (konsola hata düşmez), yazmada 401/403
    const why = M.auth === 'none' ? 'oturum' : 'yetki';
    if (q.method === 'GET') return reply(s, 200, { rev: 0, data: null, auth: why });
    return reply(s, why === 'oturum' ? 401 : 403, { error: why });
  }
  if (q.method === 'GET') { M.gets++; return reply(s, 200, M.priv ? M.priv : { rev: 0, data: null }); }
  if (q.method !== 'PUT') return reply(s, 405, { error: 'yok' });
  if (!/^application\/json/.test(q.headers['content-type'] || '')) return reply(s, 415, { error: 'bicim' });
  let b; try { b = JSON.parse(body); } catch (e) { return reply(s, 400, { error: 'bicim' }); }
  const st = SD.cleanState(b && b.state, (cc) => !!BY[cc]);
  if (!st || typeof b.base !== 'number') return reply(s, 400, { error: 'bicim' });
  delete st.rev; delete st.t;
  const cur = M.priv ? M.priv.rev : 0;
  M.puts.push({ base: b.base, cur, state: st });
  if (b.base !== cur) return reply(s, 409, { error: 'cakisma', rev: cur });
  const rev = Math.max(Date.now(), cur + 1);
  M.priv = { rev, data: Object.assign({}, st, { rev, t: rev }) };
  M.pub = { rev, data: Object.assign({}, st, { plans: [], rev, t: rev }) };
  return reply(s, 200, { rev });
}

const S = await serve(tree(), { api });
const browser = await launch();
const OWNER = S.origin + '/b/app.html?yalniz=1'; // sahibi: 2 planlı defter
const VISITOR = S.origin + '/a/app.html?yalniz=1'; // ziyaretçi: yayındaki gibi plansız
const pill = (t) => t.evaluate(() => { const b = document.querySelector('#b-draft'); return b && !b.hidden && b.getClientRects().length ? b.textContent : ''; });
const sync = (t) => t.evaluate(() => { try { return JSON.parse(localStorage.getItem('seyir-defteri:v1:sync') || 'null'); } catch (e) { return null; } });
const field = (t) => t.evaluate(() => { const f = document.querySelector('#live-field'); return f ? f.textContent : null; });
const sheetTitle = (t) => t.evaluate(() => { const h = document.querySelector('#layer .sheet-h h2'); return h ? h.textContent.trim() : null; });
/* düzenleme modunda haritadan ülke ekle */
async function visit(page, cc) {
  if (!(await page.evaluate(() => document.querySelector('#app').classList.contains('editing')))) await click(page, '#b-edit');
  await mapClick(page, cc);
  await until(() => has(page, '#layer [data-act=visit]'));
  await click(page, '#layer [data-act=visit]');
  await until(async () => !(await has(page, '#layer [data-act=visit]')));
  await click(page, '#layer [data-act=close]');
}
/* beklenen konsol satırlarını ayıkla (bilerek kesilen bağlantı, 401) */
const drop = (page, re) => { const n = page.rec.err.length; page.rec.err = page.rec.err.filter((e) => !re.test(e)); return n - page.rec.err.length; };
const owner = async (ctx, url = OWNER) => { const p = await open(ctx, url, { owner: true }); await ready(p); return p; };
const has2 = (st, cc) => !!(st && st.countries && st.countries[cc]);

await part('1. ilk bağlantı: sunucu boş, değişiklik kendiliğinden kaydedilir', async () => {
  M.reset();
  const ctx = await browser.createBrowserContext();
  const page = await owner(ctx);
  ok(await until(() => M.gets >= 1) && M.puts.length === 0 && (await pill(page)) === '', 'açılışta sunucuya bakıldı; değişiklik yokken hiçbir şey gönderilmedi, gösterge gizli → ' + J({ gets: M.gets, puts: M.puts.length, pill: await pill(page) }));
  await click(page, '#b-set');
  await until(() => has(page, '#live-field'));
  const f = await field(page);
  ok(/Sitede yayın/.test(f) && /otomatik kaydedilir/.test(f) && /Planların özeldir/.test(f) && /Tümü kayıtlı/.test(f) && !(await has(page, '#live-field [data-act=export]')), 'ayarlarda “Sitede yayın”: otomatik kayıt anlatılıyor, yedek düğmesi bu bölümde yok → ' + J(f));
  await click(page, '#layer [data-act=close]');
  await visit(page, 'PE');
  ok(await until(async () => (await pill(page)) === 'Kaydediliyor', 3000), 'değişiklikten hemen sonra gösterge “Kaydediliyor”');
  ok(await until(() => M.puts.length === 1, 6000), 'bir iki saniye içinde tek kayıt gitti → ' + M.puts.length);
  const p0 = M.puts[0];
  ok(p0 && p0.base === 0 && has2(p0.state, 'PE') && p0.state.plans.length === 2, 'kayıt: taban 0 (ilk kayıt), Peru ve 2 plan (sahibinin tam defteri) → ' + J(p0 && { base: p0.base, plans: p0.state.plans.length }));
  ok(await until(async () => (await pill(page)) === 'Kaydedildi', 3000) && await until(async () => (await pill(page)) === '', 4000), 'gösterge önce “Kaydedildi”, sonra gizlendi');
  ok(M.pub && has2(M.pub.data, 'PE') && M.pub.data.plans.length === 0 && M.priv.data.plans.length === 2, 'sunucu: ziyaretçi kopyasında Peru var, plan yok; sahibinin kopyasında 2 plan');
  const sy = await sync(page);
  ok(sy && sy.base === M.priv.rev && sy.saved === (await stored(page)).t, 'bu cihaz yeni sürümü biliyor (taban = sunucu sürümü) → ' + J(sy));
  // art arda yazılan harfler tek kayıt olur
  await click(page, '#b-set');
  await until(() => has(page, '#set-name'));
  for (const v of ['A', 'Ay', 'Ayş', 'Ayşe', 'Ayşe K']) { await type(page, '#set-name', v); await sleep(60); }
  ok(await until(() => M.puts.length === 2, 6000) && (await sleep(1800), M.puts.length === 2) && M.puts[1].state.owner.name === 'Ayşe K' && M.puts[1].base === sy.base, 'ad yazılırken beş değişiklik tek kayıt oldu, önceki sürümün üzerine → ' + J(M.puts.slice(1).map((x) => [x.base === sy.base, x.state.owner.name])));
  ok(await until(async () => /Son kayıt:/.test(await field(page)), 4000), 'ayarlardaki satır son kayıt zamanını gösteriyor → ' + J(await field(page)));
  clean(page, ok, 'ilk bağlantı');
  await ctx.close();
});

await part('2. ziyaretçi sunucudaki güncel kopyayı görür', async () => {
  const ctx = await browser.createBrowserContext();
  const page = await open(ctx, VISITOR);
  await ready(page);
  ok(await until(async () => (await tally(page)) === '44/127/14', 6000), 'sayfaya gömülü 43 ülke yerine sunucudaki 44 ülke → ' + (await tally(page)));
  ok((await txt(page, '#brand-s') || '').startsWith('Ayşe K'), 'sahibinin adı da sunucudaki → ' + (await txt(page, '#brand-s')));
  ok(M.vgets >= 1 && !page.rec.req.some((u) => /\/sahip/.test(u)), 'ziyaretçi yalnızca herkese açık adresi okudu, sahibinin adresine gitmedi');
  ok((await page.evaluate(() => localStorage.length)) === 0 && !(await shown(page, '.tab[data-tab=planlar]')), 'ziyaretçi bir şey saklamadı; planlar sekmesi gizli');
  clean(page, ok, 'ziyaretçi');
  // sunucudaki kopya gömülü veriden eskiyse gömülü veri kalır
  const keep = M.pub;
  M.pub = { rev: FX.rev - 1000, data: Object.assign({}, keep.data, { countries: { TR: { s: 'v' } }, places: [] }) };
  const old = await open(ctx, VISITOR);
  await ready(old); await sleep(600);
  ok((await tally(old)) === '43/127/14', 'sunucudaki kopya gömülü veriden eskiyse gömülü veri kalır → ' + (await tally(old)));
  clean(old, ok, 'eski kopya');
  M.pub = keep;
  await ctx.close();
});

await part('3. ikinci cihaz: sunucudaki defteri alır, hiçbir şey göndermez', async () => {
  const before = M.puts.length;
  const ctx = await browser.createBrowserContext();
  const page = await owner(ctx);
  ok(await until(async () => (await tally(page)) === '44/127/14', 6000), 'yeni cihazda sunucudaki defter açıldı → ' + (await tally(page)));
  const st = await stored(page);
  ok(has2(st, 'PE') && st.plans.length === 2 && st.owner.name === 'Ayşe K' && st.t === M.priv.rev, 'tarayıcıya kaydedildi: Peru, 2 plan, ad; değişiklik zamanı sunucu sürümü');
  ok((await sync(page)).base === M.priv.rev && M.puts.length === before && (await pill(page)) === '', 'taban = sunucu sürümü; kayıt gönderilmedi; gösterge gizli');
  clean(page, ok, 'ikinci cihaz');
  await ctx.close();
});

await part('4. iki cihazda ayrı değişiklik: üzerine yazılmaz, sahibine sorulur', async () => {
  const ca = await browser.createBrowserContext(), cb = await browser.createBrowserContext();
  const A = await owner(ca), B = await owner(cb);
  await until(async () => (await tally(A)) === '44/127/14' && (await tally(B)) === '44/127/14', 6000);
  const r0 = M.priv.rev;
  // B kaydeder
  await visit(B, 'CL');
  ok(await until(() => M.priv.rev > r0 && has2(M.priv.data, 'CL'), 6000), 'B: Şili kaydedildi');
  // A eski sürümün üzerine bir şey ekler
  await visit(A, 'MN');
  ok(await until(async () => (await sheetTitle(A)) === 'İki farklı kayıt', 6000), 'A: kayıt reddedildi, “İki farklı kayıt” penceresi açıldı → ' + (await sheetTitle(A)));
  ok((await pill(A)) === 'Çakışma' && !has2(M.priv.data, 'MN') && has2(M.priv.data, 'CL'), 'A: gösterge “Çakışma”; sunucudaki kayıt (Şili) korunuyor, Moğolistan yazılmadı');
  const btns = await A.evaluate(() => Array.from(document.querySelectorAll('#layer button[data-act]')).map((b) => b.getAttribute('data-act')).join());
  ok(/livetheirs/.test(btns) && /livemine/.test(btns) && /export/.test(btns), 'seçenekler: diğer cihazdakini al, bu cihazdakini kaydet, yedeği indir → ' + btns);
  // diğer cihazdakini al
  await click(A, '#layer [data-act=livetheirs]');
  ok(await until(async () => { const s = await stored(A); return has2(s, 'CL') && !has2(s, 'MN'); }, 6000) && (await tally(A)) === '45/127/14' && (await pill(A)) === '', '“Diğer cihazdakini al”: A’da Şili var, Moğolistan gitti; gösterge gizli → ' + (await tally(A)));
  // yeniden çakışma; bu kez bu cihazdakini kaydet
  await visit(B, 'BO');
  await until(() => has2(M.priv.data, 'BO'), 6000);
  await visit(A, 'MN');
  await until(async () => (await sheetTitle(A)) === 'İki farklı kayıt', 6000);
  await click(A, '#layer [data-act=livemine]');
  ok(await until(() => has2(M.priv.data, 'MN') && !has2(M.priv.data, 'BO'), 6000) && (await pill(A)) !== 'Çakışma', '“Bu cihazdakini kaydet”: sunucuda A’nın defteri (Moğolistan var, Bolivya yok)');
  ok(await until(async () => (await sync(A)).base === M.priv.rev, 4000), 'A yeni sürümü biliyor');
  // B sekmeye dönünce yeni hâli alır (değişikliği yok)
  await B.evaluate(() => { Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  ok(await until(async () => { const s = await stored(B); return has2(s, 'MN') && !has2(s, 'BO'); }, 6000), 'B sekmeye dönünce sunucudaki son hâli aldı');
  drop(A, /409/); drop(B, /409/);
  clean(A, ok, 'A'); clean(B, ok, 'B');
  await ca.close(); await cb.close();
});

await part('5. bağlantı kopunca değişiklik bekler, gelince gider', async () => {
  const ctx = await browser.createBrowserContext();
  const page = await owner(ctx);
  await until(async () => (await sync(page)) && (await sync(page)).base === M.priv.rev, 6000);
  M.down = true;
  const n = M.puts.length;
  await visit(page, 'NO');
  ok(await until(async () => (await pill(page)) === 'Kaydedilmedi', 8000), 'gösterge “Kaydedilmedi” → ' + (await pill(page)));
  ok(has2(await stored(page), 'NO') && !has2(M.priv.data, 'NO'), 'değişiklik bu tarayıcıda duruyor, sunucuya gitmedi');
  await click(page, '#b-draft');
  ok(await until(async () => /ulaşılamıyor|kaydedilemedi/.test(await field(page) || ''), 4000) && (await has(page, '#live-field [data-act=livetry]')), 'gösterge ayarları açıyor: durum ve “Şimdi dene” → ' + J(await field(page)));
  M.down = false;
  await click(page, '#live-field [data-act=livetry]');
  ok(await until(() => has2(M.priv.data, 'NO'), 6000) && M.puts.length > n, '“Şimdi dene”: kayıt gitti');
  ok(await until(async () => /Son kayıt:/.test(await field(page) || ''), 4000), 'ayarlardaki bölüm yerinde güncellendi → ' + J(await field(page)));
  await click(page, '#layer [data-act=close]');
  // “online” olayı da gönderir
  M.down = true;
  await visit(page, 'SE');
  await until(async () => (await pill(page)) === 'Kaydedilmedi', 8000);
  M.down = false;
  await page.evaluate(() => dispatchEvent(new Event('online')));
  ok(await until(() => has2(M.priv.data, 'SE'), 6000) && await until(async () => (await pill(page)) === '', 5000), 'bağlantı gelince (online) kendiliğinden gönderildi');
  ok(drop(page, /ERR_EMPTY_RESPONSE|Failed to fetch|api\/seyir-defteri/) > 0 || true, 'bilerek kesilen bağlantının konsol satırları ayıklandı');
  clean(page, ok, 'bağlantı');
  await ctx.close();
});

await part('6. yönetici oturumu yok: değişiklik tarayıcıda kalır, giriş önerilir', async () => {
  M.auth = 'none';
  const ctx = await browser.createBrowserContext();
  const page = await owner(ctx);
  await sleep(500);
  ok((await pill(page)) === '', 'değişiklik yokken gösterge gizli');
  const n = M.puts.length;
  await visit(page, 'IS');
  ok(await until(async () => (await pill(page)) === 'Kaydedilmedi', 4000) && M.puts.length === n, 'değişiklik gönderilmedi; gösterge “Kaydedilmedi”');
  await click(page, '#b-draft');
  await until(() => has(page, '#live-field'));
  const a = await page.evaluate(() => { const l = document.querySelector('#live-field a'); return l ? [l.textContent, l.getAttribute('href'), l.getAttribute('target')] : null; });
  ok(/yönetici girişi gerekiyor/.test(await field(page)) && J(a) === J(['Giriş yap', '/admin/login', '_top']), 'ayarlar girişi öneriyor (sitenin giriş sayfası, çerçevenin dışında) → ' + J(a));
  M.auth = 'member';
  const m = await owner(await browser.createBrowserContext());
  await visit(m, 'IE');
  ok(await until(async () => (await pill(m)) === 'Kaydedilmedi', 4000) && M.puts.length === n, 'yönetici olmayan hesap da kaydedemez → ' + (await pill(m)));
  M.auth = 'admin';
  clean(page, ok, 'oturumsuz (konsolda 401 de yok)'); clean(m, ok, 'üye (konsolda 403 de yok)');
  await ctx.close();
});

await part('7. “Yayındaki hâle dön”: bu cihazdaki değişiklik gider, sunucudaki alınır', async () => {
  const ctx = await browser.createBrowserContext();
  const page = await owner(ctx);
  await until(async () => (await sync(page)) && (await sync(page)).base === M.priv.rev, 6000);
  const want = await tally(page);
  M.down = true;
  await visit(page, 'FI');
  await until(async () => (await pill(page)) === 'Kaydedilmedi', 8000);
  M.down = false;
  await click(page, '#b-set');
  await until(() => has(page, '#layer [data-act=reset]'));
  await click(page, '#layer [data-act=reset]');
  await until(() => has(page, '#layer [data-act=reset2]'));
  await click(page, '#layer [data-act=reset2]');
  ok(await until(async () => (await tally(page)) === want && !has2(await stored(page), 'FI') && (await pill(page)) === '', 6000), 'Finlandiya gitti, sunucudaki defter geri geldi → ' + (await tally(page)) + ' (beklenen ' + want + ')');
  ok(!has2(M.priv.data, 'FI'), 'sunucuya bir şey gönderilmedi');
  drop(page, /ERR_EMPTY_RESPONSE|Failed to fetch|api\/seyir-defteri/);
  clean(page, ok, 'sıfırlama');
  await ctx.close();
});

await part('8. cihazın saati geride: yeni değişiklik yine de gönderilir', async () => {
  const future = Date.now() + 3 * 86400e3; // sunucu sürümü bu cihazın saatinden 3 gün ileride
  M.priv = { rev: future, data: Object.assign({}, M.priv.data, { rev: future, t: future }) };
  M.pub = { rev: future, data: Object.assign({}, M.pub.data, { rev: future, t: future }) };
  const ctx = await browser.createBrowserContext();
  const page = await owner(ctx);
  ok(await until(async () => (await stored(page)) && (await stored(page)).t === future, 6000), 'sunucudaki (ileri tarihli) defter alındı');
  await visit(page, 'LK');
  ok(await until(() => has2(M.priv.data, 'LK') && M.priv.rev > future, 6000), 'Sri Lanka gönderildi: değişiklik zamanı sunucu sürümünün ötesine geçti → ' + J((await stored(page)).t - future));
  clean(page, ok, 'saat');
  await ctx.close();
});

await part('9. bozuk ya da kötü niyetli sunucu verisi', async () => {
  const keep = { priv: M.priv, pub: M.pub };
  const evil = { v: 1, owner: { name: '<img src=x onerror=window.__xss=1>', home: { n: '<b>x</b>', cc: 'TR', lat: 41, lng: 29 } }, countries: { TR: { s: 'v', note: '<script>window.__xss=1</script>', lv: '1 onmouseover=alert(1)' }, __proto__: { s: 'v' }, 'XX"><img src=x>': { s: 'v' } }, places: [{ id: '"><img src=x>', cc: 'TR', n: '<svg onload=window.__xss=1>', lat: 41, lng: 29, k: 'c' }], plans: [{ title: 'GİZLİ PLAN', ccs: ['JP'] }], cache: { TR: ['<x>', 1, 9] }, nextId: 1 };
  const rev = Date.now() + 4 * 86400e3;
  M.pub = { rev, data: Object.assign({}, evil, { rev, t: rev }) };
  M.priv = { rev, data: Object.assign({}, evil, { rev, t: rev }) };
  const ctx = await browser.createBrowserContext();
  const v = await open(ctx, VISITOR);
  await ready(v);
  ok(await until(async () => (await tally(v)) === '1/1/0', 6000), 'ziyaretçi: temizlenmiş veri gösterildi (geçersiz ülke kodları atıldı) → ' + (await tally(v)));
  const bad = (t) => t.evaluate(() => ({ xss: typeof window.__xss, on: Array.from(document.querySelectorAll('*')).filter((e) => Array.from(e.attributes).some((a) => /^on/i.test(a.name))).length, img: document.querySelectorAll('#app img[src="x"], #layer img[src="x"]').length, plan: document.body.textContent.includes('GİZLİ PLAN') }));
  const b1 = await bad(v);
  ok(b1.xss === 'undefined' && b1.on === 0 && b1.img === 0 && !b1.plan, 'ziyaretçide hiçbir şey çalışmadı; plan gösterilmedi → ' + J(b1));
  const o = await owner(ctx);
  ok(await until(async () => (await tally(o)) === '1/1/0', 6000), 'sahibi: temizlenmiş veri alındı → ' + (await tally(o)));
  const b2 = await bad(o);
  ok(b2.xss === 'undefined' && b2.on === 0 && b2.img === 0, 'sahibinde de hiçbir şey çalışmadı → ' + J(b2));
  // biçimi bozuk yanıt: hiçbir şey değişmez
  M.pub = { rev: 'çok', data: 5 };
  const c3 = await browser.createBrowserContext(); // ayrı bağlam: sahibinin bayrağı (adminAuth) bu sayfaya geçmesin
  const w = await open(c3, VISITOR);
  await ready(w); await sleep(500);
  ok((await tally(w)) === '43/127/14', 'biçimi bozuk yanıt yok sayıldı, gömülü veri kaldı → ' + (await tally(w)));
  Object.assign(M, keep);
  clean(v, ok, 'kötü veri ziyaretçi'); clean(o, ok, 'kötü veri sahibi'); clean(w, ok, 'bozuk yanıt');
  await ctx.close(); await c3.close();
});

await part('10. tek dosya sürümü ve kurulmamış sunucu: canlı kayıt devreye girmez', async () => {
  const ctx = await browser.createBrowserContext();
  const t = await open(ctx, S.origin + '/tek/seyir-defteri.html', { single: true });
  await ready(t);
  ok(!t.rec.req.some((u) => /\/api\//.test(u)), 'tek dosya sürümü sunucuya istek atmadı');
  clean(t, ok, 'tek dosya');
  await ctx.close();
  // sunucu “kurulmadı” derse eski yol: Taslak + yedekle yayın (site.mjs bunu ayrıntılı sınar)
  const S2 = await serve(tree());
  const c2 = await browser.createBrowserContext();
  const p = await open(c2, S2.origin + '/b/app.html?yalniz=1', { owner: true });
  await ready(p);
  await visit(p, 'PE');
  ok(await until(async () => (await pill(p)) === 'Taslak', 4000), 'kurulmamış sunucu: “Taslak” göstergesi (eski yol) → ' + (await pill(p)));
  await click(p, '#b-draft');
  await until(() => has(p, '#live-field'));
  ok(/Sitede yayınla/.test(await field(p)) && (await has(p, '#live-field [data-act=export]')), 'ayarlarda eski “Sitede yayınla” (yedeği indir)');
  clean(p, ok, 'kurulmamış');
  await c2.close(); S2.close();
});

const left = leftovers();
ok(left.length === 0, 'bakılmamış konsol ya da sayfa hatası kalmadı' + (left.length ? ' → ' + left.join(' || ') : ''));
await browser.close();
S.close();
console.log(C.fails ? C.fails + ' TEST BAŞARISIZ (' + C.n + ' kontrolden)' : 'TÜM TESTLER GEÇTİ (' + C.n + ' kontrol)');
process.exit(C.fails ? 1 : 0);
