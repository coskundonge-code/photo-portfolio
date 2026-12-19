// Local preview only. Run with the fixture server and a fresh browser profile.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';
const base = process.env.SD_HOST_URL || 'http://127.0.0.1:3417';
assert.match(base, /^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
try {
  const page = await browser.newPage(),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /hydrat|React error/i.test(m.text())) errors.push(m.text());
  });
  page.setDefaultTimeout(20000);
  const wait = (s) => page.waitForSelector(s, { visible: true });
  const click = async (s) => {
    await wait(s);
    await page.click(s);
  };
  const visit = async (path, sel) => {
    await page.goto(base + path, { waitUntil: 'domcontentloaded' });
    await wait(sel);
    await page.evaluate(() => document.fonts.ready);
  };
  const count = (s) => page.$$eval(s, (es) => es.length);
  // Pins appear once the countries have lit up.
  const home = async () => {
    await visit('/?dil=tr', '.eg-surface canvas');
    await page.waitForSelector('.eg-stats[data-phase=done]', { timeout: 15000 });
  };
  const tool = (label) => click('.eg-tools button[aria-label="' + label + '"]');
  const shot = async (name) => {
    if (process.env.EARTH_SHOTS)
      await page.screenshot({ path: '.atlas-preview/' + name + '.jpg', quality: 92 });
  };
  const close = () => page.keyboard.press('Escape');
  const at = async (s) =>
    page.$eval(s, (e) => {
      const b = e.getBoundingClientRect();
      return [b.x + b.width / 2, b.y + b.height / 2];
    });
  const zoomed = () =>
    page.waitForFunction(() => Number(document.querySelector('.eg-zone').dataset.zoom) > 1.2);
  await page.setViewport({ width: 1440, height: 900 });
  const labels = () => page.$$eval('.eg-stats small', (nodes) => nodes.map((el) => el.textContent));
  const english = ['Continents', 'Countries', 'Cities'];
  await visit('/', '.eg[lang=en] .eg-surface canvas');
  // Every visit animates on the globe itself: the totals count up while visited countries light up. No separate card.
  assert.equal(await count('.jr, .eg-summary'), 0);
  await page.waitForSelector('.eg-stats[data-phase=done]', { timeout: 15000 });
  assert.equal(await page.$eval('.eg-stats', (e) => e.getAttribute('aria-label')), '6 continents, 43 countries, 127 cities');
  assert.deepEqual(await labels(), english);
  await page.evaluate(() =>
    localStorage.setItem('language-storage', JSON.stringify({ state: { language: 'tr' }, version: 0 })),
  );
  await click('.site-nav button[title="Türkçe"]');
  await wait('html[lang=tr] .eg[lang=tr]');
  assert.deepEqual(await labels(), ['Kıta', 'Ülke', 'Şehir']);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await wait('html[lang=en] .eg[lang=en] .eg-surface canvas');
  assert.deepEqual(await labels(), english);
  await home();
  assert.deepEqual(await page.$$eval('.site-links a', (a) => a.map((p) => p.textContent)), [
    'Ana Sayfa',
    'Seyahatler',
    'Galeri',
    'Hakkında',
    'İletişim',
  ]);
  const totals = () =>
    page.$$eval('.eg-stats span', (es) =>
      es.map((e) => [e.querySelector('b').textContent, e.querySelector('small').textContent]),
    );
  const expected = [
    ['6', 'Kıta'],
    ['43', 'Ülke'],
    ['127', 'Şehir'],
  ];
  await page.waitForSelector('.eg-stats[data-phase=done]', { timeout: 15000 });
  assert.deepEqual(await totals(), expected);
  // Gezi sayfaları üst menüdeki Seyahatler sekmesinde; açılışta yinelenmez.
  assert.equal(await count('.eg-jump a, .eg-base a'), 0);
  assert.equal(await page.$eval('.eg-stats', (e) => e.getAttribute('href')), '/seyir-defteri/atlas');
  await wait('.eg-feature[data-cc=TR] .eg-photo');
  await wait('.eg-feature[data-cc=BR] .eg-photo');
  assert.equal(await count('.eg-feature'), 2);
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.eg-photo img')].every((e) => e.naturalWidth > 0),
  );
  // Sample the actual vector overlay at the centre of Türkiye, away from its border.
  await page.waitForFunction(() => {
    const canvas = document.querySelector('.eg-borders');
    const r = canvas.getBoundingClientRect();
    const m = document.querySelector('.eg-pin[data-cc=TR] i').getBoundingClientRect();
    const x = ((m.left + m.width / 2 - r.left) * canvas.width) / r.width;
    const y = ((m.top + m.height / 2 - r.top) * canvas.height) / r.height;
    const [red, green, blue, alpha] = canvas.getContext('2d').getImageData(x, y, 1, 1).data;
    // Gezdiğim ülkeler kürede yarı saydam altın (#e6b45a88).
    return red > 200 && green > 150 && blue < 120 && alpha > 90 && alpha < 200;
  });
  await shot('harita');
  const [x, y] = await at('.eg-zone');
  const [a, b] = await at('[data-cc=TR] i');
  const [bx, by] = await at('[data-cc=BR] i');
  const radius = await page.$eval('.eg-rim', (el) => el.getBoundingClientRect().width / 2);
  // Match the opening composition in globe radii, independent of the screen size.
  assert.ok(Math.hypot(a - x - radius * 0.735, b - y + radius * 0.305) < 2, 'Türkiye framing');
  assert.ok(Math.hypot(bx - x + radius * 0.204, by - y - radius * 0.801) < 2, 'Brazil framing');
  await page.mouse.move(a, b);
  await page.mouse.wheel({ deltaY: -220 });
  await zoomed();
  await wait('.eg-zone[data-level=countries] .eg-named[data-cc=TR]');
  assert.equal(await page.$eval('.eg-named[data-cc=TR]', (e) => e.textContent), 'Türkiye');
  assert.equal(await count('.eg-pin[href*="durak="]'), 0);
  const [u, v] = await at('[data-cc=TR] i');
  assert.ok(Math.hypot(u - a, v - b) < 4, 'zoom anchor changed');
  for (const zoom of [2, 4, 6]) {
    await page.mouse.wheel({ deltaY: -240 });
    await page.waitForFunction((z) => +document.querySelector('.eg-zone').dataset.zoom > z, {}, zoom);
  }
  await wait('.eg-zone[data-level=cities] .eg-named[href*="durak="]');
  assert.ok(await count('.eg-pin[aria-label="İstanbul"][href*="durak=p7"]'));
  await shot('sehirler');
  for (const zoom of [6, 4, 2]) {
    await page.mouse.wheel({ deltaY: 240 });
    await page.waitForFunction((z) => +document.querySelector('.eg-zone').dataset.zoom < z, {}, zoom);
  }
  await wait('.eg-zone[data-level=countries] .eg-named');
  await page.mouse.wheel({ deltaY: 220 });
  await wait('.eg-zone[data-zoom="1.000"]');
  await page.mouse.down();
  await page.mouse.move(x + 80, y + 10, { steps: 7 });
  await page.mouse.up();
  await page.waitForFunction(() => +document.querySelector('.eg-zone').dataset.lon !== -37.5);
  assert.equal(new URL(page.url()).pathname, '/');
  await tool('Başlangıca dön');
  await wait('.eg-zone[data-lon="-37.500"]');
  await tool('Tam ekran');
  await wait('.eg-full .eg-stats');
  await page.waitForSelector('.eg-stats[data-phase=done]', { timeout: 15000 });
  assert.deepEqual(await totals(), expected);
  await close();
  await page.waitForSelector('.eg-full', { hidden: true });
  await tool('Kapakları gizle');
  assert.equal(await count('.eg-feature'), 0);
  await tool('Kapakları göster');
  await page.focus('.eg-zone');
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(() => +document.querySelector('.eg-zone').dataset.lon < -37.5);
  await page.keyboard.press('Home');
  await wait('.eg-zone[data-lon="-37.500"]');
  await page.waitForFunction(
    () => getComputedStyle(document.querySelector('.eg-zone')).cursor !== 'grabbing',
  );
  await page.mouse.move(x - radius * 0.37, y - radius * 0.33);
  await wait('.eg-tooltip[data-country=CA]');
  await page.waitForFunction(() => document.querySelector('.eg-tooltip img')?.naturalWidth > 0);
  assert.match(
    await page.$eval('.eg-tooltip img', (e) => e.getAttribute('src')),
    /^\/earth\/countries\/[A-Z]{2}\.webp$/,
  );
  await shot('country-hover');
  await page.mouse.click(x - radius * 0.37, y - radius * 0.33);
  await page.waitForFunction(() => location.pathname.startsWith('/seyir-defteri'));
  console.log(
    'OK desktop, wheel anchor, dragging a marker, reset, expand, covers, keyboard, country hit',
    page.url(),
  );
  await home();
  const italy = '.eg-pin[data-cc=IT] i';
  await wait(italy);
  await page.hover(italy);
  await page.waitForFunction(
    () => document.querySelector('.eg-tooltip[data-country=IT] img')?.naturalWidth > 0,
  );
  await shot('italya');
  await click(italy);
  await wait('.at-story');
  assert.match(page.url(), /italya/);
  console.log('OK visited country photo and single click to Italy');
  await home();
  await tool('Yaklaş');
  await tool('Yaklaş');
  await tool('Yaklaş');
  await wait('.eg-zone[data-level=countries] .eg-named');
  assert.equal(await count('.eg-pin[href*="durak="]'), 0);
  await shot('yakin');
  await tool('Uzaklaş');
  await tool('Başlangıca dön');
  // Rotate east to reach the Asian covers from the North Atlantic.
  await page.mouse.move(x + radius * 0.82, y + radius * 0.12);
  await page.mouse.down();
  await page.mouse.move(x - radius * 0.81, y - radius * 0.205, { steps: 10 });
  await page.mouse.up();
  await wait('.eg-feature[data-cc=JP] small');
  await click('[data-cc=KH] .eg-photo');
  await wait('.at-story');
  await page.waitForFunction(() => document.querySelectorAll('.at-geo path').length > 20);
  assert.match(page.url(), /kambocya/);
  await click('.at-film-launch');
  await wait('.at-film[open]');
  await wait('.at-filmbar h3');
  await close();
  await home();
  await click('.eg-find');
  await page.type('dialog[open] input', 'Kyoto');
  await click('dialog[open] a[href*="japonya?durak="]');
  await wait('.at-trail');
  await home();
  await click('.eg-stats');
  await wait('.rp-cont');
  assert.equal(await page.$eval('.at-intro h1', (e) => e.textContent), 'Gezdiğim Ülkeler');
  assert.equal(await page.$eval('.sd-rail [aria-current=page]', (e) => e.dataset.page), 'countries');
  await home();
  await click('.site-links a[href="/seyir-defteri/atlas"]');
  await wait('.site-links a[aria-current=page][href="/seyir-defteri/atlas"]');
  // Seyahatler dört sekmedir; ziyaretçi düzenleme sekmesini görmez.
  assert.deepEqual(
    await page.$$eval('.sd-rail a', (a) => a.map((e) => e.dataset.page)),
    ['countries', 'album', 'heritage', 'plan'],
  );
  await click('.sd-rail a[data-page=heritage]');
  await wait('.hx-hero');
  assert.match(page.url(), /#miras$/);
  console.log('OK detailed map and report, film, city search and direct links');
  await visit('/work', '.gl-wall [data-photo-id]');
  await click('.site-nav button[title="Türkçe"]');
  await wait('html[lang=tr]');
  assert.equal(new URL(page.url()).pathname, '/gallery');
  const fixtures = await (await fetch('http://127.0.0.1:48631/rest/v1/photos')).json();
  const ids = await page.$$eval('[data-photo-id]', (es) => es.map((e) => e.dataset.photoId));
  assert.deepEqual(
    ids,
    fixtures.map((p) => p.id),
  );
  const framed = '.gl-framed [data-photo-id] .border-black';
  assert.equal(await count(framed), ids.length);
  assert.equal(await page.$eval(framed, (e) => getComputedStyle(e).borderWidth), '8px');
  assert.equal(await count('.gl-filters[hidden]'), 1);
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.gl-framed img')].every(
      (i) => i.getBoundingClientRect().top > innerHeight || i.naturalWidth > 0,
    ),
  );
  await page.$eval('.gl-framed', (e) =>
    Promise.all(e.getAnimations().map((a) => a.finished)).then(() => true),
  );
  await shot('galeri');
  await click('[aria-controls="gallery-tools"]');
  await page.select('.gl-filters select', 'featured');
  assert.equal(await count('[data-photo-id]'), fixtures.filter((p) => p.is_featured).length);
  await page.goBack();
  await page.waitForFunction(
    (n) => document.querySelectorAll('[data-photo-id]').length === n,
    {},
    ids.length,
  );
  await page.select('.gl-filters select', 'clean');
  assert.equal(await count('[data-photo-id]'), 85);
  await page.select('.gl-filters select', '');
  assert.equal(await count('[data-photo-id]'), ids.length);
  await click('.gl-filters button[aria-label="Izgara"]');
  assert.equal(await count('.gl-plain img'), ids.length);
  await click('.gl-filters button[aria-label="Çerçeveli"]');
  assert.equal(await count(framed), ids.length);
  await click('[data-photo-id]');
  await wait('button[aria-label="Sonraki"]');
  await page.waitForFunction(() => document.querySelector('.gl-wall .fixed img')?.naturalWidth > 0);
  await shot('galeri-buyuk');
  await close();
  await page.waitForSelector('button[aria-label="Sonraki"]', { hidden: true });
  await click('.at-film-launch');
  await wait('.at-film[open]');
  await wait('.at-filmbar h3');
  await close();
  await click('.site-links a[href="/about"]');
  await wait('section h1');
  await click('.site-links a[href="/contact"]');
  await wait('select[name="subject"]');
  const verifyContact = async (lang) => {
    await wait('main[lang="' + lang + '"] #contact-subject');
    const contact = await page.$eval('main', (e) => e.innerText);
    assert.doesNotMatch(contact, /sipariş|teslimat|kargo|baskılar|orders?|delivery|prints|shipping/i);
    assert.match(contact, lang === 'tr' ? /Bir fotoğraf hakkında/ : /About a photograph/);
    assert.deepEqual(await page.$$eval('#contact-subject option', (els) => els.map((e) => e.value)), [
      '',
      'photography',
      'travel',
      'permission',
      'collaboration',
      'other',
    ]);
    assert.equal(await count('form button[type="submit"]:enabled'), 1);
    assert.equal(await count('section a[href^="mailto:"]'), 1);
    assert.equal(await count('section a[href="https://instagram.com/coskundonge"]'), 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  };
  await verifyContact('tr');
  await page.select('#contact-subject', 'permission');
  await shot('iletisim');
  await click('.site-nav button[title="English"]');
  await verifyContact('en');
  assert.equal(
    await page.$eval('#contact-subject', (e) => e.selectedOptions[0].textContent),
    'Permission to use a photograph',
  );
  await shot('contact');
  console.log(
    'OK Gallery, all ' + ids.length + ' items, filter, back, frames, film, About and TR/EN Contact',
  );
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await visit('/', '.eg[lang=en] .eg-surface canvas');
  assert.deepEqual(await labels(), english);
  assert.equal(await page.$eval('.eg-stats', (el) => el.getBoundingClientRect().right <= innerWidth), true);
  await home();
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.eg-photo img')].every((e) => e.naturalWidth > 0),
  );
  await shot('harita-mobil');
  const [tx, ty] = await at('.eg-zone');
  const cdp = await page.createCDPSession();
  const touch = (type, delta) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: delta
        ? [
            { x: tx - delta, y: ty, id: 0 },
            { x: tx + delta, y: ty, id: 1 },
          ]
        : [],
    });
  await touch('touchStart', 28);
  await touch('touchMove', 56);
  await touch('touchEnd', 0);
  await zoomed();
  await wait('.eg-zone[data-level=countries] .eg-named');
  assert.equal(await count('.eg-pin[href*="durak="]'), 0);
  await page.tap('button[aria-label="Başlangıca dön"]');
  await wait('.eg-zone[data-zoom="1.000"]');
  await page.tap('[data-cc=TR] .eg-photo');
  await wait('.at-story');
  assert.match(page.url(), /turkiye/);
  await home();
  await page.tap('button[aria-label="Menü"]');
  await page.tap('nav a.block[href="/gallery"]');
  await wait('.gl-framed');
  assert.equal(await count('[data-photo-id]'), ids.length);
  assert.equal(await count(framed), ids.length);
  await page.waitForFunction(() => document.querySelector('.gl-framed img')?.naturalWidth > 0);
  await page.$eval('.gl-framed', (e) =>
    Promise.all(e.getAnimations().map((a) => a.finished)).then(() => true),
  );
  await shot('galeri-mobil');
  await page.tap('[aria-controls="gallery-tools"]');
  await wait('.gl-filters select');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  // A fresh visit opens in English by design; ask for Turkish explicitly.
  await visit('/contact?dil=tr', '#contact-subject');
  await verifyContact('tr');
  await shot('iletisim-mobil');
  console.log('OK phone pinch, tap, menu and gallery');
  assert.deepEqual(errors, []);
} catch (error) {
  const [p] = (await browser.pages()).slice(-1);
  if (process.env.EARTH_SHOTS) await p.screenshot({ path: '.atlas-preview/error.jpg' });
  console.error(
    p.url(),
    await p.evaluate(() => document.querySelector('dialog[open]')?.innerText?.slice(0, 150)),
  );
  throw error;
} finally {
  await browser.close();
}
