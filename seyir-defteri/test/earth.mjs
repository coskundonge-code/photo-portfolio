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
  const home = () => visit('/?dil=tr', '.eg-surface canvas');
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
  await home();
  assert.deepEqual(await page.$$eval('.site-links a', (a) => a.map((p) => p.textContent)), [
    'Harita',
    'Galeri',
    'Hakkında',
    'İletişim',
  ]);
  assert.equal(await count('.eg-feature'), 3);
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.eg-photo img')].every((e) => e.naturalWidth > 0),
  );
  assert.equal(await count('.eg-feature[data-cc=JP] small'), 1);
  await shot('harita');
  const [x, y] = await at('.eg-zone');
  const [a, b] = await at('[data-cc=TR] i');
  await page.mouse.move(a, b);
  await page.mouse.wheel({ deltaY: -220 });
  await zoomed();
  const [u, v] = await at('[data-cc=TR] i');
  assert.ok(Math.hypot(u - a, v - b) < 4, 'zoom anchor changed');
  await page.mouse.wheel({ deltaY: 220 });
  await wait('.eg-zone[data-zoom="1.000"]');
  await page.mouse.down();
  await page.mouse.move(x + 80, y + 10, { steps: 7 });
  await page.mouse.up();
  await page.waitForFunction(() => +document.querySelector('.eg-zone').dataset.lon !== 56);
  assert.equal(new URL(page.url()).pathname, '/');
  await tool('Başlangıca dön');
  await wait('.eg-zone[data-lon="56.000"]');
  await tool('Tam ekran');
  await wait('.eg-full');
  await close();
  await page.waitForSelector('.eg-full', { hidden: true });
  await tool('Kapakları gizle');
  assert.equal(await count('.eg-feature'), 0);
  await tool('Kapakları göster');
  await page.focus('.eg-zone');
  await page.keyboard.press('ArrowLeft');
  await page.waitForFunction(() => +document.querySelector('.eg-zone').dataset.lon < 56);
  await page.keyboard.press('Home');
  await wait('.eg-zone[data-lon="56.000"]');
  await page.waitForFunction(
    () => getComputedStyle(document.querySelector('.eg-zone')).cursor !== 'grabbing',
  );
  await page.mouse.move(x - 190, y + 28);
  await wait('.eg-tooltip');
  await shot('country-hover');
  await page.mouse.click(x - 190, y + 28);
  await page.waitForFunction(() => location.pathname.startsWith('/seyir-defteri'));
  console.log(
    'OK desktop, wheel anchor, dragging a marker, reset, expand, covers, keyboard, country hit',
    page.url(),
  );
  await home();
  await tool('Yaklaş');
  await tool('Yaklaş');
  await tool('Yaklaş');
  await wait('.eg-named');
  await shot('yakin');
  await tool('Uzaklaş');
  await tool('Başlangıca dön');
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
  await click('.eg-jump a[href$="#stats"]');
  await wait('.rp');
  assert.equal(await count('[data-report]'), 10);
  await home();
  await click('.eg-base a');
  await wait('iframe[data-sd-atlas]');
  console.log('OK detailed map and report, film, city search and direct links');
  await visit('/work', '.gl-wall [data-photo-id]');
  assert.equal(new URL(page.url()).pathname, '/gallery');
  const fixtures = await (await fetch('http://127.0.0.1:48631/rest/v1/photos')).json();
  const ids = await page.$$eval('[data-photo-id]', (es) => es.map((e) => e.dataset.photoId));
  assert.deepEqual(
    ids,
    fixtures.map((p) => p.id),
  );
  assert.equal(await count('.gl-plain img'), ids.length);
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.gl-plain img')].every(
      (i) => i.getBoundingClientRect().top > innerHeight || i.naturalWidth > 0,
    ),
  );
  await shot('galeri');
  await click('.gl-filters>div button:nth-child(2)');
  assert.equal(await count('[data-photo-id]'), fixtures.filter((p) => p.is_featured).length);
  await page.goBack();
  await page.waitForFunction(
    (n) => document.querySelectorAll('[data-photo-id]').length === n,
    {},
    ids.length,
  );
  await click('.gl-filters>div button:nth-child(3)');
  assert.equal(await count('[data-photo-id]'), 85);
  await click('.gl-filters>div button:first-child');
  assert.equal(await count('[data-photo-id]'), ids.length);
  await click('.gl-filters>button:last-child');
  await click('[data-photo-id]');
  await wait('button[aria-label="Sonraki"]');
  await close();
  await page.waitForSelector('button[aria-label="Sonraki"]', { hidden: true });
  await click('.at-film-launch');
  await wait('.at-film[open]');
  await wait('.at-filmbar h3');
  await close();
  await click('.site-links a[href="/about"]');
  await wait('section h1');
  await click('.site-links a[href="/contact"]');
  await wait('section h1');
  console.log('OK Gallery, all ' + ids.length + ' items, filter, back, frames, film, About and Contact');
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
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
  await page.tap('button[aria-label="Başlangıca dön"]');
  await wait('.eg-zone[data-zoom="1.000"]');
  await page.tap('[data-cc=TR] .eg-photo');
  await wait('.at-story');
  assert.match(page.url(), /turkiye/);
  await home();
  await page.tap('button[aria-label="Menü"]');
  await page.tap('nav a.block[href="/gallery"]');
  await wait('.gl-plain');
  assert.equal(await count('[data-photo-id]'), ids.length);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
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
