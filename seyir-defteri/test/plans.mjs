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
  await go('atlas?dil=tr#stats', '.rp-countries li a');
  await shot('all-countries');
  await edit();
  assert.equal(await p.$eval('.plan-share input', (e) => e.checked), false);
  await shot('plan-editor');
  await p.select('.plan-row select', 'IT');
  await p.type('.plan-fields input:not([type=month])', 'Roma');
  await p.type('.plan-row textarea', 'Özel deneme notu');
  await p.click('.plan-editor fieldset > .plan-line button');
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
    await p.click('.plan-editor fieldset > .plan-line button');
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
  assert.equal((await fetch(base + '/api/seyir-defteri/atlas?miras')).status, 403);
  assert.equal((await fetch(base + '/api/seyir-defteri/atlas')).status, 403);
  assert.deepEqual(errors, []);
  assert.deepEqual(writes, []);
  console.log(
    'OK local create, private and visible, order, save, unshare, remove, reload, mobile, heritage fixes, access control',
  );
} finally {
  await browser.close();
}
