// Exercise only the isolated, browser-local editor. No authenticated requests.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const base = process.env.SD_HOST_URL || 'http://127.0.0.1:3417';
assert.match(base, /^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
try {
  const p = await browser.newPage();
  const errors = [],
    writes = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('request', (r) => {
    if (!['GET', 'OPTIONS', 'HEAD'].includes(r.method())) writes.push(r.url());
  });
  p.setDefaultTimeout(12000);
  const wait = (selector) => p.waitForSelector(selector, { visible: true });
  const go = async (path, selector) => {
    await p.goto(base + '/seyir-defteri/' + path, { waitUntil: 'domcontentloaded' });
    await wait(selector);
    await p.evaluate(() => document.fonts.ready);
  };
  const edit = () => go('atolye/plan', '.plan-editor fieldset:not([disabled]) select');
  const save = async () => {
    await p.click('.plan-editor button[type=submit]');
    await p.waitForFunction(() =>
      document.querySelector('.plan-editor output')?.textContent.includes('kaydedildi'),
    );
  };
  const shot = async (name) => {
    if (process.env.EARTH_SHOTS)
      await p.screenshot({ type: 'jpeg', quality: 92, path: '.atlas-preview/' + name + '.jpg' });
  };
  await p.setViewport({ width: 1440, height: 900 });
  // Herkese açık sayfada düzenleme sekmesi yok: giriş yapmış sahibi de ziyaretçinin gördüğü dört sekmeyi görür.
  {
    const ctx = await browser.createBrowserContext();
    const o = await ctx.newPage();
    await o.evaluateOnNewDocument(() => localStorage.setItem('adminAuth', 'true'));
    await o.goto(base + '/seyir-defteri/atlas?dil=en', { waitUntil: 'load' });
    await o.waitForSelector('.sd-rail [data-page]');
    await new Promise((r) => setTimeout(r, 1200));
    assert.deepEqual(
      await o.$$eval('.sd-rail [data-page]', (a) => a.map((e) => e.dataset.page)),
      ['countries', 'album', 'heritage', 'plan'],
    );
    await ctx.close();
  }
  await go('atlas?dil=tr#stats', '.rp-countries li a');
  await shot('all-countries');
  await edit();
  assert.equal(await p.$eval('.plan-share input', (e) => e.checked), false);
  await shot('plan-editor');
  await p.select('.plan-row select', 'IT');
  await p.type('.plan-fields input:not([type=month])', 'Roma');
  await p.type('.plan-row textarea', 'Özel deneme notu');
  await p.click('[data-list=trip] .plan-add');
  await p.select('.plan-row:nth-of-type(2) select', 'JP');
  await p.type('.plan-row:nth-of-type(2) .plan-fields input:not([type=month])', 'Kyoto');
  await p.$eval('.plan-row:nth-of-type(2) input[type=month]', (e) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, '2028-04');
    e.dispatchEvent(new Event('input', { bubbles: true }));
    e.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await p.type('.plan-row:nth-of-type(2) textarea', 'Önizleme notu');
  await p.click('.plan-row:nth-of-type(2) .plan-share input');
  assert.equal(await p.$eval('.plan-row:nth-of-type(2) button[aria-label*="yukarı"]', (e) => e.disabled), true);
  await save();
  await go('atlas?dil=tr#plan', '.rp-plan time');
  const text = await p.$eval('#plan', (e) => e.innerText);
  assert.match(text, /Nisan 2028/);
  assert.match(text, /Kyoto/);
  assert.match(text, /Önizleme notu/);
  assert.doesNotMatch(text, /Roma|Özel deneme notu/);
  assert.equal(await p.$$eval('.rp-plan', (es) => es.length), 1);
  await shot('test-plans');
  await p.setViewport({ width: 390, height: 844 });
  await edit();
  assert.deepEqual(await p.$$eval('.plan-row select', (es) => es.map((e) => e.value)), ['JP', 'IT']);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await p.click('.plan-share input');
  await save();
  // The local preview applies after the stored plans are read; wait for that, not for network silence.
  await go('atlas?dil=tr#plan', '#plan[data-ready]');
  assert.equal(await p.$('.rp-plan'), null);
  await edit();
  await p.click('.plan-row button[aria-label*="kaldır"]');
  await save();
  await edit();
  assert.equal(await p.$$eval('.plan-row select', (es) => es.length), 1);
  assert.equal(await p.$eval('.plan-row select', (el) => el.value), 'IT');
  for (const [cc, month] of [['ES', '2027-05'], ['TR', '2027-01']]) {
    await p.click('[data-list=trip] .plan-add');
    await p.select('.plan-row:nth-last-of-type(2) select', cc);
    await p.$eval('.plan-row:nth-last-of-type(2) input[type=month]', (e, value) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, value);
      e.dispatchEvent(new Event('input', { bubbles: true }));
      e.dispatchEvent(new Event('change', { bubbles: true }));
    }, month);
    await p.click('.plan-row:nth-last-of-type(2) .plan-share input');
  }
  await save();
  assert.deepEqual(await p.$$eval('.plan-row select', (es) => es.map((e) => e.value)), ['TR', 'ES', 'IT']);
  await go('atlas?dil=tr#plan', '.rp-plan time');
  assert.deepEqual(await p.$$eval('.rp-plan time', (es) => es.map((e) => e.dateTime)), ['2027-01', '2027-05']);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  // Yakında görmek istediklerim: ayrı listede durur, Seyahat Planı sekmesinde kendi başlığıyla görünür.
  await edit();
  await p.click('[data-list=wish] .plan-add');
  await p.select('[data-list=wish] .plan-row select', 'PE');
  await p.type('[data-list=wish] .plan-fields input:not([type=month])', 'Machu Picchu');
  await p.click('[data-list=wish] .plan-share input');
  await save();
  await go('atlas?dil=tr#plan', '#istek .rp-plan');
  assert.match(await p.$eval('#istek', (e) => e.innerText), /Yakında görmek istediklerim[\s\S]*Peru[\s\S]*Machu Picchu/);
  assert.doesNotMatch(await p.$eval('#plan', (e) => e.innerText), /Machu Picchu/);
  assert.equal(await p.$$eval('#plan .rp-plan', (es) => es.length), 2);
  // Birkaç ülke tek bağlantıyla istek listesine, özel taslak olarak gelir; sahibi işaretleyip kaydeder.
  const polynesia = 'Tahiti · Moʻorea · Bora Bora · Rangiroa · Fakarava · Tahaʻa · Papeete';
  const batch = new URLSearchParams({ ekle: 'CO,LK,PA:Bocas del Toro,PF:' + polynesia, liste: 'istek' });
  await go('atolye/plan?' + batch, '[data-list=wish] .plan-row');
  const wished = () =>
    p.$$eval('[data-list=wish] .plan-row', (rows) =>
      rows.map((r) => [
        r.querySelector('select').value,
        r.querySelector('.plan-fields input:not([type=month])').value,
        r.querySelector('.plan-share input').checked,
      ]),
    );
  assert.deepEqual((await wished()).slice(-4), [
    ['CO', '', false],
    ['LK', '', false],
    ['PA', 'Bocas del Toro', false],
    ['PF', polynesia, false],
  ]);
  assert.match(await p.$eval('.plan-editor output', (e) => e.textContent), /4 yer özel taslağa eklendi/);
  await p.$$eval('[data-list=wish] .plan-row', (rows) =>
    rows.slice(-4).forEach((r) => r.querySelector('.plan-share input').click()),
  );
  assert.deepEqual((await wished()).slice(-4).map((r) => r[2]), [true, true, true, true]);
  await save();
  await go('atlas?dil=tr#plan', '#istek .rp-plan');
  assert.match(
    await p.$eval('#istek', (e) => e.innerText),
    /Machu Picchu[\s\S]*Kolombiya[\s\S]*Sri Lanka[\s\S]*Panama[\s\S]*Bocas del Toro[\s\S]*Fransız Polinezyası[\s\S]*Fakarava/,
  );
  // İsteğe verilen tarih sonra "Tarihi kaldır" ile silinir (telefonun ay seçicisinde silme yok); tarihsiz kaydedilir.
  const rows = '[data-list=wish] .plan-row';
  const month = () =>
    p.$$eval(rows, (rs) => rs.find((r) => r.querySelector('select').value === 'PF').querySelector('input[type=month]').value);
  const clears = () =>
    p.$$eval(rows, (rs) => rs.find((r) => r.querySelector('select').value === 'PF').querySelectorAll('.plan-clear').length);
  await edit();
  assert.equal(await clears(), 0);
  await p.$$eval(
    rows,
    (rs, v) => {
      const i = rs.find((r) => r.querySelector('select').value === 'PF').querySelector('input[type=month]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, v);
      i.dispatchEvent(new Event('input', { bubbles: true }));
    },
    '2028-02',
  );
  assert.equal(await month(), '2028-02');
  assert.equal(await clears(), 1);
  await save();
  await go('atlas?dil=tr#plan', '#istek .rp-plan');
  assert.match(await p.$eval('#istek', (e) => e.innerText), /2028/);
  await edit();
  assert.equal(await month(), '2028-02');
  await p.$$eval(rows, (rs) => rs.find((r) => r.querySelector('select').value === 'PF').querySelector('.plan-clear').click());
  assert.equal(await month(), '');
  assert.equal(await clears(), 0);
  await save();
  await go('atlas?dil=tr#plan', '#istek .rp-plan');
  assert.doesNotMatch(await p.$eval('#istek', (e) => e.innerText), /2028/);
  // goster=1: bağlantıyla gelen yerler kaydedilince sitede görünür. Rotası boş satıra rota yazılır, yeni satır açılmaz;
  // taslakta gizli duran yer görünür yapılır; zaten görünen yer yeniden eklenmez.
  await go('atolye/plan?' + new URLSearchParams({ ekle: 'GR,IS', liste: 'istek' }), '[data-list=wish] .plan-row');
  await save();
  const reveal = new URLSearchParams({ ekle: 'GR:Santorini · Milos,IS,CO', liste: 'istek', goster: '1' });
  await go('atolye/plan?' + reveal, '[data-list=wish] .plan-row');
  const only = (cc) => wished().then((all) => all.filter((r) => r[0] === cc));
  assert.deepEqual(await only('GR'), [['GR', 'Santorini · Milos', true]]);
  assert.deepEqual(await only('IS'), [['IS', '', true]]);
  assert.deepEqual(await only('CO'), [['CO', '', true]]);
  assert.match(
    await p.$eval('.plan-editor output', (e) => e.textContent),
    /2 yer taslağa eklendi\. Kaydet’e basınca sitede de görünür\. 1 tanesi zaten planlarındaydı\./,
  );
  await save();
  await go('atlas?dil=tr#plan', '#istek .rp-plan');
  assert.match(await p.$eval('#istek', (e) => e.innerText), /Yunanistan[\s\S]*Santorini[\s\S]*İzlanda/);
  await p.click('.rp-routes [data-cc="JO"] .rp-add');
  await wait('.plan-editor fieldset:not([disabled]) select');
  assert.equal(await p.$eval('.plan-row:nth-last-of-type(2) select', (e) => e.value), 'JO');
  assert.equal(await p.$eval('.plan-row:nth-last-of-type(2) .plan-share input', (e) => e.checked), false);
  assert.match(await p.$eval('.plan-row:nth-last-of-type(2) .plan-fields input', (e) => e.value), /Petra/);
  // Dünya Mirasları: yanlış sayılanı kaldır, durağı olmayanı ekle; sekme hemen güncellenir.
  // Plan ekranında kaydedilmemiş satır var: ayrılma uyarısı çıkar, onaylanır.
  p.once('dialog', (d) => d.accept());
  await go('atolye/miras', '.hx-editor fieldset:not([disabled]) .hx-pick input[value="668"]');
  await p.click('.hx-pick input[value="668"]');
  await p.type('.hx-find input', 'Taj');
  await wait('.hx-pick input[value="252"]');
  await p.click('.hx-pick input[value="252"]');
  assert.match(await p.$eval('.plan-editor footer strong', (e) => e.textContent), /1 eklenen · 1 kaldırılan/);
  await p.click('.plan-editor footer button');
  await p.waitForFunction(() =>
    document.querySelector('.plan-editor output')?.textContent.includes('kaydedildi'),
  );
  await go('atlas?dil=tr#miras', '.hx-seen > li');
  assert.equal(await p.$$eval('.hx-tiles [data-seen] a[href$="/668/"]', (x) => x.length), 0);
  assert.equal(await p.$$eval('.hx-tiles [data-seen] a[href$="/252/"]', (x) => x.length), 1);
  assert.equal(await p.$eval('.hx-edit', (a) => a.getAttribute('href')), '/seyir-defteri/atolye/miras');
  // Ülke ve şehir fotoğrafları: galeriden kapak seç, bir durağı gizle, birine bilgisayardan fotoğraf yükle.
  await go('japonya?dil=tr', '.at-banner img');
  assert.match(await p.$eval('.at-banner img', (e) => e.getAttribute('src')), /^\/earth\/countries\/JP\.webp$/);
  assert.match(await p.$eval('.at-byline', (e) => e.textContent), /Temsili fotoğraf · .+ · CC/);
  const editLink = await p.$eval('.at-photos-edit', (a) => a.getAttribute('href'));
  assert.equal(editLink, '/seyir-defteri/atolye/kapaklar?ulke=JP');
  await go(editLink.replace('/seyir-defteri/', ''), '.cv-editor fieldset:not([disabled]) .cv-card');
  await shot('cover-editor');
  assert.equal(await p.$eval('.cv-country select', (e) => e.value), 'JP');
  const card = (kind, i = 0) => `.cv-card[data-kind=${kind}]:nth-of-type(${i + 1})`;
  assert.equal(await p.$eval(card('countries'), (e) => e.dataset.source), 'stock');
  const [hidden, uploaded] = await p.$$eval('.cv-card[data-kind=places]', (es) => es.slice(0, 2).map((e) => e.dataset.id));
  await p.click(card('countries') + ' .cv-acts button');
  await wait('.cv-dialog .cv-gallery button');
  const chosen = await p.$eval('.cv-gallery li:nth-child(3) img', (e) => e.getAttribute('src'));
  await p.click('.cv-gallery li:nth-child(3) button');
  await p.waitForFunction((s) => document.querySelector(s)?.dataset.source === 'own', {}, card('countries'));
  await p.click(`.cv-card[data-id=${hidden}] .cv-acts button:last-child`);
  assert.equal(await p.$eval(`.cv-card[data-id=${hidden}]`, (e) => e.dataset.source), 'hidden');
  await p.click(`.cv-card[data-id=${uploaded}] .cv-acts button`);
  await wait('.cv-upload');
  const file = await p.$('.cv-upload input');
  await file.uploadFile(new URL('../../public/earth/lights.jpg', import.meta.url).pathname);
  await p.waitForFunction((id) => document.querySelector(`.cv-card[data-id=${id}]`)?.dataset.source === 'own', {}, uploaded);
  assert.match(await p.$eval('.plan-editor footer strong', (e) => e.textContent), /3 elle seçim/);
  await save();
  await go('japonya?dil=tr', '.at-banner img');
  const banner = await p.$eval('.at-banner img', (e) => e.getAttribute('src'));
  assert.match(banner, /^https:\/\/res\.cloudinary\.com\//);
  assert.equal(banner.split('/').pop(), chosen.split('/').pop());
  assert.equal(await p.$$eval('.at-byline.at-credit', (x) => x.length), 0);
  if (await p.$('.at-trail select')) await p.select('.at-trail select', 'all');
  await p.waitForFunction(() => document.querySelectorAll('.at-stoplist button').length > 2);
  const thumbs = await p.$$eval('.at-stoplist button .at-stopthumb', (es) =>
    es.map((e) => (e.tagName === 'IMG' ? e.getAttribute('src') : '')),
  );
  assert.equal(thumbs.filter((s) => !s).length, 1);
  assert.equal(thumbs.filter((s) => s.startsWith('data:image/jpeg')).length, 1);
  // Seyir notları kutusu: duraklar fotoğraflı kartlarla görünür, kart durağı haritada açar.
  const cards = await p.$$eval('.at-placecards li button', (es) =>
    es.map((e) => [e.querySelector('img')?.getAttribute('src') || '', e.querySelector('span').textContent]),
  );
  assert.ok(cards.length >= 2);
  assert.ok(cards.filter(([src]) => src).length >= cards.length - 1);
  await p.click('.at-placecards li:nth-child(2) button');
  await p.waitForFunction(
    (name) => document.querySelector('.at-stoplist button[aria-pressed=true]')?.textContent.includes(name),
    {},
    cards[1][1],
  );
  assert.equal((await fetch(base + '/api/seyir-defteri/atlas?kapak')).status, 403);
  assert.equal((await fetch(base + '/api/seyir-defteri/atlas?miras')).status, 403);
  assert.equal((await fetch(base + '/api/seyir-defteri/atlas')).status, 403);
  // Girişsiz açılan yönetim bağlantısı giriş sayfasına gider ve girişten sonra aynı sayfa açılır (yalnız /admin/ altı).
  const gate = async (path) => {
    const r = await fetch(base + path, { redirect: 'manual' });
    const to = r.headers.get('location');
    return [r.status, to ? new URL(to, base).pathname + new URL(to, base).search : ''];
  };
  assert.deepEqual(await gate('/admin/seyir-defteri/plan?ekle=CO&liste=istek'), [
    307,
    '/admin/login?sonra=%2Fadmin%2Fseyir-defteri%2Fplan%3Fekle%3DCO%26liste%3Distek',
  ]);
  assert.deepEqual(await gate('/admin'), [307, '/admin/login']);
  assert.equal((await gate('/admin/login?sonra=https://example.com/admin/x'))[0], 200);
  assert.deepEqual(errors, []);
  assert.deepEqual(writes, []);
  console.log(
    'OK local create, private and visible, order, save, unshare, remove, reload, mobile, heritage fixes, country and city photos, add link reveals and fills routes, sign-in returns to the link, access control',
  );
} finally {
  await browser.close();
}
