// Local fixtures only. The browser uses a fresh profile, never the owner's session.
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';

const base = process.env.SD_HOST_URL || 'http://127.0.0.1:3417';
assert.match(base, /^http:\/\/(127\.0\.0\.1|localhost):\d+$/);
const section = base + '/seyir-defteri';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
try {
  const page = await browser.newPage();
  const issues = [],
    writes = [];
  page.on('pageerror', (e) => issues.push(e.message));
  page.on('request', (r) => {
    if (!['GET', 'OPTIONS', 'HEAD'].includes(r.method()) && r.resourceType() !== 'ping')
      writes.push(r.method() + ' ' + new URL(r.url()).pathname);
  });
  page.setDefaultTimeout(15000);
  const wait = (selector) => page.waitForSelector(selector, { visible: true });
  const text = (selector) => page.$eval(selector, (e) => e.innerText);
  const count = (selector) => page.$$eval(selector, (els) => els.length);
  const click = async (selector) => {
    await wait(selector);
    await page.click(selector);
  };
  const escape = async () => {
    await page.keyboard.press('Escape');
    await page.waitForSelector('dialog[open]', { hidden: true });
  };
  async function open(path, selector) {
    await page.goto(section + path, { waitUntil: 'domcontentloaded' });
    await wait(selector);
    await page.evaluate(() => document.fonts.ready);
  }
  const fits = async () =>
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
      page.url() + ' overflows',
    );
  await page.setViewport({ width: 1440, height: 900 });
  // A direct visit from a fresh browser must match the English navigation.
  await open('#harita', 'iframe[data-sd-atlas]');
  const firstMap = await (await page.$('iframe[data-sd-atlas]')).contentFrame();
  await firstMap.waitForSelector('#tally[lang=en] #t-cl');
  assert.equal(await firstMap.$eval('#t-cl', (el) => el.textContent), 'countries');
  await click('nav button[title="Türkçe"]');
  await firstMap.waitForSelector('#tally[lang=tr]');
  assert.equal(await firstMap.$eval('#t-cl', (el) => el.textContent), 'ülke');
  await click('nav button[title="English"]');
  await firstMap.waitForSelector('#tally[lang=en]');
  await open('/atlas?dil=tr', '.at-geo path');
  await wait('nav button[title="English"][aria-pressed="false"]');
  // Seyahatler dört sekmedir. Ziyaretçi düzenleme sekmesini görmez.
  assert.deepEqual(await page.$$eval('.sd-rail a', (a) => a.map((e) => e.dataset.page)), [
    'countries',
    'album',
    'heritage',
    'plan',
  ]);
  assert.deepEqual(await page.$$eval('.sd-rail a span', (a) => a.map((e) => e.textContent)), [
    'Gezdiğim Ülkeler',
    'Fotoğraflar',
    'Dünya Mirasları',
    'Seyahat Planı',
  ]);
  assert.equal(await text('.sd-rail [aria-current=page]'), 'Gezdiğim Ülkeler');
  assert.match(await text('.at-counts button'), /^43\s*Ülke$/);
  // Haritada iki görünüm kalır: harita ve fotoğraflar. Gidilen her ülke aynı tonla boyanır.
  assert.deepEqual(await page.$$eval('.at-switch button', (b) => b.map((e) => e.textContent)), [
    'Harita',
    'Fotoğraflar',
  ]);
  assert.deepEqual(
    await page.$$eval('.at-geo path.at-hit', (paths) => [...new Set(paths.map((e) => e.getAttribute('fill')))]),
    ['#d19a4a'],
  );
  assert.match(await text('.at-legend'), /Gezdim/);
  await click('.at-tools button:first-child');
  await wait('.at-country-label text');
  assert.equal(await count('.at-hit[aria-label="İstanbul"]'), 0);
  await click('.at-tools button:nth-child(3)');
  await click('.at-tools button:last-child');
  await wait('.at-map.is-full');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.at-map.is-full', { hidden: true });
  await click('.at-switch button:nth-child(2)');
  await wait('.at-hit image');
  assert.equal(await count('.at-hit image'), 2);
  assert.deepEqual(await page.$$eval('.at-hit text', (els) => els.map((e) => e.textContent).sort()), [
    '2',
    '4',
  ]);
  await click('.at-hit image');
  assert.match(await page.$eval('.at-tile a', (a) => a.href), /durak=p(118|63)#rota$/);
  await click('.at-switch button:first-child');
  await click('nav button[title="English"]');
  await wait('main[lang=en]');
  assert.match(await text('.at-intro h1'), /Countries\s+I’ve visited/);
  await click('nav button[title="Türkçe"]');
  await wait('main[lang=tr]');
  console.log('OK four tabs, one visited colour, photo mode, fullscreen, 6 located images, TR/EN');
  await click('.at-search');
  await wait('.at-finder input');
  await page.type('.at-finder input', 'Kyoto');
  await wait('.at-finder a[href*="japonya?durak=p84"]');
  assert.equal(await count('.at-finder a'), 1);
  await click('.at-finder button[aria-label="Kapat"]');
  await click('.at-search');
  await wait('.at-finder input');
  assert.equal(await page.$eval('.at-finder input', (e) => e.value), '');
  await page.type('.at-finder input', 'Cappadocia');
  await wait('.at-finder a[href*="turkiye?durak=p14"]');
  await click('.at-finder button[aria-label="Kapat"]');
  // Gezdiğim Ülkeler: kıtalara göre ülkeler, eğlenceli kartlar ve kısa bilgiler.
  await wait('.rp-cont');
  assert.deepEqual(await page.$$eval('.rp-totals b', (els) => els.map((el) => el.firstChild.textContent)), [
    '36',
    '29',
    '29',
    '25',
  ]);
  const checks = ['%17', '%26', '%21', '14.948 km', '8.072 deniz mili'];
  const report = await text('.rp');
  for (const label of checks) assert.ok(report.includes(label), label);
  assert.doesNotMatch(report, /Uğradım|Gördüm|Avucumun içi|Seyahatname/);
  const list = await page.$$eval('.rp-countries li a', (items) =>
    items.map((a) => (a.getBoundingClientRect().height ? a.querySelector('span').innerText : '')),
  );
  assert.equal(list.length, 43);
  assert.ok(list.every(Boolean));
  assert.ok(list.includes('Vatikan'));
  for (const group of await page.$$eval('.rp-cont', (cs) =>
    cs.map((c) => [...c.querySelectorAll('.rp-countries span')].map((e) => e.innerText)),
  ))
    assert.deepEqual(
      group,
      [...group].sort((a, b) => a.localeCompare(b, 'tr')),
    );
  assert.match(await text('.rp-countries a[href$="/turkiye"]'), /12\/81 il/);
  // Seyahat Planı: sıradaki yolculuklar, hedef ve gidilmedik ülkeler.
  await click('[data-page=plan]');
  await wait('.rp-routes li');
  assert.match(page.url(), /#plan$/);
  assert.match(await text('#plan h3'), /Sıradaki yolculuklar/);
  assert.match(await text('.rp'), /Gidilmedik Ülkeler · 208/);
  assert.match(await page.$eval('.jx-goal', (e) => e.textContent), /Sonraki hedefim/);
  assert.equal(await count('.rp-routes li'), 12);
  await click('.rp-expand');
  const remaining = await page.$$eval('.rp-routes li', (es) => es.map((e) => e.dataset.cc));
  assert.equal(remaining.length, 208);
  assert.equal(new Set(remaining).size, 208);
  assert.ok(!remaining.includes('TR'));
  assert.equal(remaining[0], 'JO');
  await page.type('.rp-filters input', 'Petra');
  assert.equal(await count('.rp-routes li'), 1);
  assert.match(await text('.rp-routes li[data-cc="JO"]'), /Vadi Rum/);
  await page.select('.rp-filters select:last-of-type', 'w');
  assert.equal(await count('.rp-routes li'), 0);
  await click('.rp-filters button');
  assert.equal(await count('.rp-routes li'), 12);
  // Dünya Mirasları: gördüklerim, kıta kıta seçki, kaçırdıklarım ve sıradaki ülkeler.
  await click('[data-page=heritage]');
  await wait('.hx-seen > li');
  assert.match(page.url(), /#miras$/);
  assert.equal(await count('.hx-tiles [data-seen] a[href$="/668/"]'), 1);
  assert.equal(await count('.hx-tiles [data-seen] a[href$="/357/"]'), 1);
  assert.equal(await count('.hx-cont'), 6);
  assert.equal(await count('.hx-rich li'), 10);
  assert.equal(await count('.hx-seen > li'), 15);
  await click('.hx-more');
  assert.equal(await count('.hx-seen a[href="https://whc.unesco.org/en/list/668/"]'), 1);
  assert.equal(
    Number(await text('.hx-score p b')),
    await page.$$eval('.hx-seen > li', (l) => l.length),
  );
  assert.match(await text('.hx-source'), /UNESCO[\s\S]*CC BY-SA 4\.0/);
  await open('?dil=tr#karne', 'iframe[data-sd-atlas]');
  const details = await (await page.$('iframe')).contentFrame();
  await details.waitForSelector('#v-karne .kc');
  const old = await details.$eval('#v-karne', (el) => el.innerText);
  for (const label of [...checks, 'Gidilmedik Ülkeler · 208', '29 resmî dil'])
    assert.ok(old.includes(label), 'classic ' + label);
  assert.equal(await count('[data-page=edit]'), 0);
  assert.equal(await text('.sd-rail [aria-current=page]'), 'Gezdiğim Ülkeler');
  await open('?dil=tr#harita', 'iframe[data-sd-atlas]');
  await details.waitForSelector('#v-harita:not([hidden]) #wmap path');
  // The two menus live outside the frame. Keep the entire world and zoom tools above the fold.
  for (const [width, height] of [
    [1194, 554],
    [844, 390],
    [320, 560],
    [1440, 900],
  ]) {
    await page.setViewport({ width, height });
    await details.waitForFunction(
      (w) => {
        const map = document.querySelector('#wmap');
        const bounds = map.getBoundingClientRect();
        const tools = document.querySelector('#mapbox .zc').getBoundingClientRect();
        return (
          innerWidth === w &&
          document.querySelector('#tally').getBoundingClientRect().top >= 0 &&
          bounds.height > 100 &&
          Math.abs(map.viewBox.baseVal.height - bounds.height) < 2 &&
          bounds.bottom <= tools.top &&
          document.querySelector('#coord').getBoundingClientRect().right <= tools.left &&
          tools.bottom <= innerHeight
        );
      },
      {},
      width,
    );
  }
  await details.click('#b-pins');
  await details.waitForSelector('#b-pins[aria-pressed=true]');
  await details.click('[data-act=cont][data-k=EU]');
  await details.click('[data-act=full]');
  await details.waitForSelector('#mw.full');
  await details.click('[data-act=full]');
  await click('.sd-extra a');
  await details.waitForSelector('#l-rows [data-cc=TR]');
  await details.click('#l-rows [data-cc=TR]');
  await details.waitForSelector('.cp-body .sd-journey');
  assert.equal(
    await details.$eval('.cp-body .sd-journey', (a) => a.getAttribute('href')),
    '/seyir-defteri/turkiye',
  );
  await details.waitForFunction(() => document.querySelector('.cp-body').innerText.includes('12/81'));
  await details.click('.cp-body .sd-journey');
  await wait('.at-banner');
  assert.match(page.url(), /turkiye/);
  await click('[data-page=countries]');
  await wait('.at-hero');
  await wait('nav button[title="English"][aria-pressed="false"]');
  await wait('.at-hero .at-geo path');
  console.log('OK plan, heritage, classic report and map tools, region to story');
  await click('.at-time');
  await click('.at-line button:nth-child(3)');
  await wait('.at-line a');
  assert.match(await text('.at-line'), /Kamboçya/);
  await click('.at-time');
  await click('[data-page=album]');
  await wait('.at-album button');
  assert.match(await text('.at-cards'), /Kamboçya[\s\S]*Türkiye[\s\S]*Japonya/);
  assert.equal(await count('.at-hero, .at-geo'), 0);
  assert.equal(await count('.at-album button'), 31);
  await click('.at-filters button:nth-child(2)');
  await page.waitForFunction(() => document.querySelectorAll('.at-album button').length < 31);
  await click('.at-filters button:first-child');
  await page.waitForFunction(() => document.querySelectorAll('.at-album button').length === 31);
  await click('.at-album button:first-child');
  await wait('dialog[open] .at-vbar');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('.at-vbar').innerText.includes('2 / 31'));
  await escape();
  await click('.at-album button:nth-child(4)');
  await click('.at-photo-link');
  await wait('.at-stoplist button[aria-pressed=true]:nth-child(2)');
  assert.match(await text('.at-stoplist button[aria-pressed=true]'), /Angkor Wat/);
  assert.equal(await count('.at-triptych button'), 3);
  assert.equal(await count('.at-album button'), 12);
  await click('.at-title .at-film-launch');
  await click('.at-filmbar button[aria-label="Duraklat"]');
  await wait('.at-exposure img');
  await page.waitForFunction(
    () => document.querySelector('.at-filmbar h3')?.textContent === 'Sudaki kuleler',
  );
  assert.equal(await count('.at-film .at-map'), 0);
  assert.ok(await page.evaluate(() => !document.fullscreenEnabled || !!document.fullscreenElement));
  assert.ok(
    await page.$eval('.at-film', (el) => el.clientWidth === innerWidth && el.clientHeight === innerHeight),
  );
  assert.equal(await page.$eval('.at-exposure img', (el) => getComputedStyle(el).objectFit), 'cover');
  await click('.at-film-top button:first-of-type');
  assert.equal(await page.$eval('.at-exposure img', (el) => getComputedStyle(el).objectFit), 'contain');
  await click('.at-filmbar button:last-child');
  await page.waitForFunction(() =>
    document.querySelector('.at-filmbar h3')?.textContent.includes('Angkor Wat'),
  );
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(
    () => document.querySelector('.at-filmbar h3')?.textContent === 'Turuncu ve mavi',
  );
  await escape();
  await page.waitForFunction(() => !document.fullscreenElement);
  console.log('OK bilingual search, timeline, album without a map, fullscreen cinema and fit toggle');
  async function checkMetrics(expected) {
    const cells = await page.$$eval('.at-metrics > div', (items) =>
      items.map((item) => ({
        label: item.lastChild.textContent.trim(),
        top: item.offsetTop,
        width: item.offsetWidth,
      })),
    );
    assert.deepEqual(
      cells.map((cell) => cell.label),
      expected,
    );
    assert.equal(cells[0].top, cells[1].top);
    assert.ok(Math.abs(cells[0].width - cells[1].width) <= 1);
  }
  const checkCountryMetrics = (lang) =>
    checkMetrics(lang === 'tr' ? ['Kayıtlı durak', 'Bölge'] : ['Recorded stops', 'Regions']);
  for (const lang of ['en', 'tr']) {
    await open('/antigua-ve-barbuda?dil=' + lang, '.at[lang=' + lang + '] .at-allstops');
    await checkCountryMetrics(lang);
    assert.match(await text('.at-allstops'), /St\. John/);
    assert.equal(await count('.at-next'), 0);
    assert.doesNotMatch(await text('.at'), /More journeys|Diğer yolculuklar/i);
    assert.equal(await text('[data-page=countries]'), lang === 'tr' ? 'Gezdiğim Ülkeler' : 'Countries');
    assert.equal(await text('.sd-rail [aria-current=page]'), lang === 'tr' ? 'Gezdiğim Ülkeler' : 'Countries');
  }
  console.log('OK country pages omit suggested journeys and keep the countries tab active');
  await page.setViewport({ width: 360, height: 800, isMobile: true, hasTouch: true });
  for (const path of ['atlas', 'kambocya', 'turkiye', 'japonya', 'atolye']) {
    await open('/' + path + '?dil=tr', path === 'atolye' ? '.vc-summary' : '.at-geo .at-hit circle');
    await fits();
    if (path !== 'atlas' && path !== 'atolye') await checkCountryMetrics('tr');
    if (path === 'turkiye') {
      assert.match(await text('.at-story'), /onay bekleyen/);
      assert.equal(await count('.at-album button'), 8);
      assert.equal(await count('.at-stoplist button'), 5);
      await page.waitForFunction(() => document.querySelectorAll('.at-geo path').length > 100);
      await page.select('.at-trail select', 'all');
      await page.waitForFunction(() => document.querySelectorAll('.at-stoplist button').length === 17);
      assert.equal(await count('.at-routecanvas polyline'), 0);
      await fits();
    }
    if (path === 'japonya') {
      assert.equal(await count('.at-film-launch'), 0);
      assert.match(await text('.at-byline'), /Temsili/);
      assert.equal(await count('.at-album button'), 0);
    }
  }
  console.log('OK country pages show only stops and regions, desktop and mobile');
  // Eski bağlantılar yeni sekmelere gider: #stats ve #countries Gezdiğim Ülkeler'e, #gidilmedik Seyahat Planı'na.
  await open('/atlas?dil=tr#stats', '.rp-cont');
  await fits();
  assert.equal(await text('.sd-rail [aria-current=page]'), 'Gezdiğim Ülkeler');
  await open('/atlas?dil=tr#gidilmedik', '#gidilmedik');
  await fits();
  assert.equal(await text('.sd-rail [aria-current=page]'), 'Seyahat Planı');
  await open('/atlas?dil=tr#miras', '.hx-hero');
  await fits();
  await click('nav button[title="English"]');
  await wait('main[lang=en] .hx-hero');
  assert.equal(await text('.hx-hero h2'), 'World Heritage');
  await click('nav button[title="Türkçe"]');
  await wait('main[lang=tr] .rp');
  console.log('OK legacy links open the new tabs, mobile widths, TR/EN');
  await click('[data-page=album]');
  await wait('.at-album');
  await fits();
  await page.goBack();
  await wait('.rp');
  await page.setViewport({ width: 1280, height: 900 });
  const openVisits = async () => {
    await open('/atolye', '.vc-summary');
    await click('.vc .as-head button');
    await wait('.vs-toolbar');
  };
  const openWorkshop = async () => {
    await openVisits();
    await click('[data-continent=AS] .vs-cont-toggle');
    await click('[data-country=KH] .vs-toggle');
    await click('.vs-body .vs-line button:last-child');
    await wait('.as-save button:not([disabled])');
  };
  await openWorkshop();
  assert.match(await text('.as-status'), /Canlı kayıt kapalı/);
  await click('.as-nav button:nth-child(2)');
  assert.match(await text('.as-import'), /Portföy · 101/);
  await click('.as-nav button:nth-child(3)');
  await wait('textarea');
  await page.focus('textarea');
  await page.keyboard.type('TEST-local ');
  await click('.as-save button:first-of-type');
  await page.waitForFunction(() =>
    document.querySelector('.as-status').innerText.includes('Taslak kaydedildi'),
  );
  await openWorkshop();
  await click('.as-nav button:nth-child(3)');
  assert.match(await page.$eval('textarea', (e) => e.value), /^TEST-local/);
  await click('.as-save button.primary');
  await click('.as-save button.primary');
  await page.waitForFunction(() =>
    document.querySelector('.as-status').innerText.includes('Canlı siteye gönderilmedi'),
  );
  await open('/kambocya?dil=tr', '.at-story');
  await page.waitForFunction(() => document.querySelector('.at-story').innerText.includes('TEST-local'));
  // A visit does not require a photo, an atlas chapter, or even a city.
  await page.setViewport({ width: 360, height: 800, isMobile: true, hasTouch: true });
  await open('/atolye', '.vc-summary');
  assert.equal(await count('.vc-country'), 251);
  await page.type('[aria-label="Ülke ara"]', 'Türkiye');
  await click('.vc-open');
  assert.equal(await count('.vc-cities input'), 81);
  assert.equal(await count('.vc-cities input:checked'), 9);
  assert.match(await text('.vc-open'), /9 \/ 81 il/);
  assert.doesNotMatch(await text('.vc-cities'), /Abacılar|Alanya|Belek|Bodrum|Marmaris|Side/);
  assert.match(await text('.vc-cities'), /Muğla/);
  await fits();
  await open('/atolye', '.vc-summary');
  await page.type('[aria-label="Ülke ara"]', 'Kanada');
  await click('.vc-open');
  assert.doesNotMatch(await text('.vc-cities'), /Ottawa South|100 Mile House/);
  await click('.vc-cities label:nth-child(1) input');
  await click('.vc-cities label:nth-child(2) input');
  assert.match(await text('.vc-summary'), /44 ülke · 120 şehir/);
  assert.equal(await page.$eval('.vc-line input', (el) => el.checked), true);
  await fits();
  await click('.vc-save button:not(.primary)');
  assert.match(await text('.vc-summary'), /43 ülke · 118 şehir/);
  await openVisits();
  assert.equal(await count('.vs-country'), 43);
  await click('.vs .as-head .primary');
  await page.select('[aria-label="Yeni ülke"]', 'CA');
  await click('.vs-form .primary');
  await wait('[data-country=CA] output');
  await fits();
  assert.match(await text('.vs-toolbar'), /44 ülke · 127 şehir/);
  assert.match(await text('.vs-body'), /Henüz şehir eklenmedi/);
  await click('.vs-body .vs-line .primary');
  await page.type('[aria-label="Şehir ara"]', 'Toronto');
  await wait('.vs-results button');
  assert.match(await text('.vs-results button'), /Toronto/);
  await click('.vs-results button');
  await fits();
  await click('.vs-form .primary');
  await wait('.vs-place');
  assert.match(await text('.vs-toolbar'), /44 ülke · 128 şehir/);
  await fits();
  await open('/kanada', '.at-stoplist');
  assert.match(await text('.at-stoplist'), /Toronto/);
  assert.equal(await count('.at-album button'), 0);
  await page.setViewport({ width: 1280, height: 900 });
  await openVisits();
  await page.type('[aria-label="Ülke veya şehir ara"]', 'Toronto');
  await click('[data-country=CA] .vs-toggle');
  await click('.vs-body .vs-line button:nth-child(2)');
  await wait('.as-target');
  assert.match(await text('.as-target'), /Kanada · Yalnız ülke/);
  async function importFirst() {
    await click('.as-contact button:first-child');
    await click('.as-import .primary');
    await wait('.as-selection article');
  }
  await importFirst();
  const location = () => page.$eval('[aria-label="Fotoğraf konumu"]', e => e.selectedOptions[0].text);
  assert.equal(await location(), 'Yalnız ülke');
  await click('.as-return');
  await click('[aria-label="Toronto için fotoğraf ekle"]');
  await wait('.as-target');
  assert.match(await text('.as-target'), /Kanada · Toronto/);
  await importFirst();
  assert.equal(await count('.as-selection article'), 1);
  assert.equal(await location(), 'Toronto');
  assert.equal(await count('.as-selection input:checked'), 0);
  await click('.as-selection input[type=checkbox]');
  await click('.as-save button:first-of-type');
  await page.waitForFunction(() => document.querySelector('.as-status').innerText.includes('Taslak kaydedildi'));
  await click('.as-return');
  await click('[aria-label="Toronto şehrini düzenle"]');
  await page.focus('input[name=city]');
  await page.keyboard.press('End');
  await page.keyboard.type(' test');
  await click('.vs-form .primary');
  await wait('[aria-label="Toronto test için fotoğraf ekle"]');
  await openVisits();
  await click('[data-continent=NA] .vs-cont-toggle');
  await click('[data-country=CA] .vs-toggle');
  await click('.vs-body .vs-line button:last-child');
  await wait('.as-selection article');
  assert.equal(await location(), 'Toronto test');
  assert.equal(await count('.as-selection input:checked'), 1);
  console.log('OK add country, nested city, optional photo assignment, edit and reload');
  assert.deepEqual(
    writes.filter((x) => !x.startsWith('POST /_next/')),
    [],
  );
  console.log('OK mobile widths, sample flags, isolated draft + preview');
  await open('#ulke-jp', 'iframe');
  assert.match(await page.$eval('iframe', (f) => f.src), /app\.html/);
  await open('#ulke-eg', 'iframe');
  const egypt = await (await page.$('iframe')).contentFrame();
  await egypt.waitForSelector('.guide-marker .guide-name');
  await egypt.waitForFunction(() => document.querySelector('.guide-cover')?.naturalWidth > 0);
  assert.match(await egypt.$eval('.guide-plan', (a) => a.href), /\/atolye\/plan\?ulke=EG$/);
  assert.equal(await egypt.$$eval('.guide-marker', (nodes) => nodes.length), 3);
  assert.equal(await egypt.$$eval('#cmap .rg', (nodes) => nodes.length), 27);
  await egypt.click('.guide-stop[data-stop="1"]');
  await egypt.waitForFunction(() => document.querySelector('#cmap > g')?.getAttribute('transform')?.includes('scale(2.8)'));
  assert.match(await egypt.$eval('.guide-stop[aria-pressed=true]', (el) => el.innerText), /Luksor/);
  await egypt.waitForFunction(() => document.querySelector('.stop-photo')?.naturalWidth > 0);
  assert.match(await egypt.$eval('.stop-desc', (el) => el.innerText), /Karnak/);
  await egypt.click('.stop-arrows button:last-child');
  await egypt.waitForFunction(() => document.querySelector('.stop-arrows span')?.textContent === '2 / 2');
  await egypt.click('.stop-add');
  await egypt.waitForFunction(() => document.querySelector('.stop-status')?.textContent.includes('kaydedildi'));
  assert.match(await egypt.$eval('.stop-editor', (a) => a.href), /ulke=EG&durak=1$/);
  await egypt.click('[data-act="cfit"]');
  await egypt.waitForFunction(() => document.querySelector('#cmap > g')?.getAttribute('transform')?.includes('scale(1)'));
  assert.equal(await egypt.$('.stop-card'), null);
  await page.setViewport({ width: 390, height: 844 });
  await egypt.waitForFunction(() => document.querySelector('#cmap').viewBox.baseVal.width <= 390);
  assert.equal(await egypt.evaluate(() => document.querySelector('#v-ulke').scrollWidth <= innerWidth), true);
  await page.setViewport({ width: 1440, height: 900 });
  await open('', '.at-intro');
  assert.match(page.url(), /\/atlas/);
  assert.equal((await fetch(base + '/api/seyir-defteri/atlas')).status, 403);
  assert.equal((await fetch(section + '/unknown-atlas-test')).status, 404);
  const xml = await (await fetch(base + '/sitemap.xml')).text();
  for (const slug of ['turkiye', 'kambocya', 'japonya']) assert.ok(xml.includes('/seyir-defteri/' + slug));
  assert.deepEqual(issues, []);
  console.log('OK legacy links, HTTP access and sitemap');
} finally {
  await browser.close();
}
