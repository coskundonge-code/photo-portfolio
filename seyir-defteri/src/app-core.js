/* ===== Seyir Defteri — çekirdek: yardımcılar, veri, durum ===== */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('tr-TR');
const fmt = (n) => nf.format(Math.round(n));
const pct = (a, b) => { if (!b) return '0'; const v = (a / b) * 100; return v > 0 && v < 10 ? nf.format(Math.round(v * 10) / 10) : String(Math.round(v)); };
/* gidilen ülkenin tek durumu: kademe yok, ülke ya gezildi ya gezilmedi */
const VIS = 'Gezdim';
const CONT = { EU: 'Avrupa', AS: 'Asya', AF: 'Afrika', NA: 'Kuzey Amerika', SA: 'Güney Amerika', OC: 'Okyanusya', AN: 'Antarktika' };
const CONT_ORDER = ['EU', 'AS', 'AF', 'NA', 'SA', 'OC', 'AN'];
const TABS = ['harita', 'ulkeler', 'karne', 'planlar', 'album'];
const LS = 'seyir-defteri:v1';
const reduced = () => { try { return matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) { return false; } };
const wide = () => { try { return matchMedia('(min-width:900px)').matches; } catch (e) { return false; } };
/* görünümün (stil dosyasının) betiğe verdiği sayı: :root üstündeki özel özellik; yoksa varsayılan */
const cssNum = (name, def) => { try { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue(name)); return isFinite(v) ? v : def; } catch (e) { return def; } };

/* ----- kip: tek dosya (herkes düzenler) · sitede ziyaretçi (yalnızca okur) · sitede sahibi ----- */
const metaOf = (n) => { const m = document.querySelector('meta[name="' + n + '"]'); return m ? m.getAttribute('content') || '' : ''; };
const SITE = metaOf('sd-mode') === 'site';
const OWNER = !SITE || (() => { const k = metaOf('sd-owner'); try { return !!k && localStorage.getItem(k) === 'true'; } catch (e) { return false; } })();
const VISITOR = !OWNER; // yalnızca site sürümünde olabilir

const I = {
  x: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  back: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l-7 7 7 7M7 12h13"/></svg>',
  plus: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  minus: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>',
  fit: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/></svg>',
  trash: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/></svg>',
  go: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
  pin: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.3"/></svg>',
  check: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>',
  cam: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7l1.500-3h5L16 7"/><circle cx="12" cy="13.500" r="3.500"/></svg>',
  info: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.01"/></svg>',
};

const SHELL = document.getElementById('app').innerHTML;
const jget = (id) => { const el = document.getElementById(id); if (!el) return null; try { return JSON.parse(el.textContent); } catch (e) { return null; } };
const META = jget('d-countries') || [];
const M = Object.create(null); // yalın sözlük: "constructor" gibi adlar ülke kodu sanılmasın
META.forEach((m) => { M[m.c] = m; });
const SEED = jget('seed') || { v: 1, rev: 0, owner: { name: '', home: { n: 'İstanbul', cc: 'TR', lat: 41.014, lng: 28.95 } }, countries: {}, places: [], plans: [], cache: {}, nextId: 1 };
const SEED_PHOTOS = jget('seed-photos') || [];
/* ziyaretçide boş kalan sekmeler gizlenir; plan yoksa “Planda” göstergesi ve süzgeci de */
const NOPLAN = VISITOR && !(SEED.plans || []).length;
const TAB_OFF = VISITOR ? (NOPLAN ? ['planlar'] : []).concat(SEED_PHOTOS.length ? [] : ['album']) : [];
const tabOK = (t) => TABS.indexOf(t) >= 0 && TAB_OFF.indexOf(t) < 0;

/* ziyaretçi hiçbir şey saklamaz: okuma hep boş döner, yazma yapılmaz */
const store = {
  get(k) { if (VISITOR) return null; try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { if (VISITOR) return false; try { localStorage.setItem(k, v); return true; } catch (e) { return false; } },
};

/* ----- site sayfasının içinde (aynı kökenli iframe) çalışma: tarayıcı geçmişi ana sayfanındır -----
   Her bölüm değişimi ana sayfanın geçmişinde kendi adresiyle bir kayıttır (/seyir-defteri#karne);
   çerçeve kendi geçmişine kayıt eklemez. Çerçevesiz açılışta (tek dosya, ?yalniz=1) hiçbiri devreye girmez. */
const HOSTW = (() => { if (!SITE) return null; try { const f = window.frameElement; return f && f.hasAttribute('data-sd-host') ? window.parent : null; } catch (e) { return null; } })();
/* adresteki bölüm adı (# olmadan); '' ile '#' aynıdır: bölüm yok */
const hsec = (w) => { const h = String((w || window).location.hash || ''); return h.length > 1 ? h.slice(1) : ''; };
/* Only the integrated host provides a path for published journey pages. */
function journeyLink(cc) {
  if (!HOSTW || !document.documentElement.classList.contains('sd-atlas') || status(cc) !== 'v') return '';
  const path = window.frameElement.getAttribute('data-sd-atlas');
  if (!path) return '';
  let href;
  try { href = JSON.parse(path)[cc]; } catch (e) { return ''; }
  if (!/^\/seyir-defteri\/[a-z0-9-]+$/.test(href)) return '';
  return '<a class="sd-journey" target="_parent" href="' + esc(href) + '">Gezi defterini aç <span aria-hidden="true">↗</span></a>';
}
let hostSeen = ''; // ana sayfada en son gördüğümüz bölüm: farkı kimin yarattığını ayırt eder
let hostBusy = false; // ana sayfanın geçmişine biz yazarken gelen olay bizimdir, izlenmez
let hostPath = ''; // bizi barındıran sayfanın yolu (açılışta alınır)
/* site başka bir sayfaya geçerken (Geri/İleri) adres önce değişir, çerçeve kısa bir an daha ekranda kalır:
   o arada ana sayfanın adresine ve geçmişine dokunulmaz, bölüm de değiştirilmez */
const hostGone = () => HOSTW.location.pathname !== hostPath;
/* site sürümü çerçevesiz açıldıysa asıl sayfaya gider (?yalniz=1 sınama ve hata ayıklama için doğrudan açar).
   Dosyadan açıldıysa ya da zaten o adresteysek gitmez: ilkinde gidecek yer yok, ikincisinde sayfa durmadan yenilenirdi */
function hostAway() {
  if (!SITE) return false;
  try {
    const host = metaOf('sd-host'), cut = (p) => p.replace(/\/+$/, '');
    if (window.top !== window || !/^https?:$/.test(location.protocol) || !/^\/[^/\\]/.test(host) || new URLSearchParams(location.search).has('yalniz')) return false;
    if (cut(new URL(host, location.href).pathname) === cut(location.pathname)) return false;
    location.replace(host + location.search + location.hash);
    return true;
  } catch (e) { return false; }
}
/* açılışta ana sayfa belirler: çerçeve hangi adresle yüklenmiş ya da geri getirilmiş olursa olsun onun bölümünü al (kayıt eklemeden) */
function hostAdopt() {
  if (!HOSTW) return;
  try { hostPath = HOSTW.location.pathname; const p = hsec(HOSTW); hostSeen = p; if (p !== hsec()) history.replaceState(null, '', p ? '#' + p : location.pathname + location.search); } catch (e) { /* ana sayfaya erişilemedi */ }
}
/* bölüm değişimi: kayıt ana sayfanın geçmişine eklenir (durum null olmalı: site yönlendiricisi adresi böyle öğrenir),
   çerçeve kendi adresini kayıt eklemeden değiştirir. false: eklenemedi (hata), çağıran eski yola (location.hash) döner.
   Ana sayfa başka sayfaya geçiyorsa ya da tarayıcı kaydı eklemediyse tıklama yok sayılır (true) */
function hostPush(h) {
  if (!HOSTW) return false;
  try {
    if (hostGone()) return true;
    const P = HOSTW.location;
    hostBusy = true;
    HOSTW.history.pushState(null, '', P.pathname + P.search + '#' + h);
    if (hsec(HOSTW) !== h) return true; // tarayıcı çağrıyı sessizce yok saydı (aşırı sık gezinme sınırı): bölüm de değişmez
    hostSeen = h;
  } catch (e) { return false; }
  finally { hostBusy = false; }
  location.replace('#' + h);
  return true;
}
/* her yönlendirmeden sonra emniyet: ana sayfanın bölümü bizimkinden farklı kaldıysa (ziyaretçide gizli sekme #harita'ya
   çevrildi ya da kayıt eklenemedi) adresini kayıt eklemeden düzelt; eşitse dokunma.
   Fark ana sayfanın o arada kendi değişmesinden geliyorsa üstüne yazma, ona uy */
function hostSync() {
  if (!HOSTW) return;
  try {
    if (hostGone()) return;
    const P = HOSTW.location, p = hsec(HOSTW);
    if (p === hsec()) { hostSeen = p; return; }
    if (p !== hostSeen) { hostFollow(); return; }
    hostBusy = true;
    HOSTW.history.replaceState(null, '', P.pathname + P.search + location.hash);
    hostSeen = hsec();
  } catch (e) { /* ana sayfaya erişilemedi */ }
  finally { hostBusy = false; }
}
/* ana sayfanın adresi değişince (geri/ileri, elle yazılan bölüm, menü bağlantısı) biz onu izleriz.
   En az '#' kalmalı: bölümsüz adres belgeyi baştan yükler. Çerçeve sayfadan kaldırıldıysa dinlemeyi bırakır */
function hostFollow() {
  try {
    if (!window.frameElement) { hostEars(false); return; }
    if (hostBusy || hostGone()) return;
    const p = hsec(HOSTW);
    hostSeen = p;
    if (p !== hsec()) location.replace('#' + p);
  } catch (e) { /* ana sayfaya erişilemedi */ }
}
/* hashchange: geri/ileri ve elle yazılan bölüm. currententrychange (varsa): ayrıca sitenin kendi yönlendiricisinin
   pushState ile yaptığı değişiklik (bölümdeyken menüden yeniden “Seyir Defteri”); eski tarayıcılarda bunu site sayfası bildirir */
function hostEars(on) {
  const f = on ? 'addEventListener' : 'removeEventListener';
  try { HOSTW[f]('hashchange', hostFollow); } catch (e) { /* yok */ }
  try { const n = HOSTW.navigation; if (n && n[f]) n[f]('currententrychange', hostFollow); } catch (e) { /* yok */ }
}
function hostListen() {
  if (!HOSTW) return;
  hostEars(true);
  /* sayfa geri/ileri belleğine alınırken (persisted) dinleyici kalır; belge gerçekten giderken kaldırılır */
  addEventListener('pagehide', (ev) => { if (!ev.persisted) hostEars(false); });
  addEventListener('pageshow', (ev) => { if (ev.persisted) { hostEars(true); hostFollow(); } });
}

/* ----- veri dosyaları: sayfaya gömülüyse oradan, değilse yanındaki data/ klasöründen ----- */
const DATA = {};
const DATA_BASE = (function () { const m = document.querySelector('meta[name="sd-data"]'); return m && m.getAttribute('content') ? m.getAttribute('content') : 'data/'; })();
function load(name) {
  if (!DATA[name]) {
    const el = document.getElementById('d-' + name);
    DATA[name] = el
      ? new Promise((res, rej) => { try { res(JSON.parse(el.textContent)); } catch (e) { rej(e); } })
      : fetch(DATA_BASE + name + '.json').then((r) => { if (!r.ok) throw new Error(name + ' yüklenemedi'); return r.json(); });
    DATA[name].catch(() => { delete DATA[name]; });
  }
  return DATA[name];
}

/* ----- durum ----- */
let S = null;
const D = { by: {}, plan: {}, stops: [], visited: [] };
const ui = { tab: 'harita', cc: null, edit: false, filter: 'v', q: '', cont: '', draft: null, from: 'harita', pins: false };

/* bu cihazda kayıtlı durum yayındaki veriden eski değilse o, değilse sayfaya gömülü veri. true: gömülü veri alındı */
function loadState() {
  let local = null;
  try { local = JSON.parse(store.get(LS) || 'null'); } catch (e) { local = null; }
  const own = !!local && local.v === 1 && (local.t || 0) >= (SEED.rev || 0);
  useState(own ? local : JSON.parse(JSON.stringify(SEED)));
  return !own;
}
function useState(st) {
  S = st;
  S.countries = S.countries || {}; S.places = S.places || []; S.plans = S.plans || []; S.cache = S.cache || {};
  S.owner = S.owner || {}; S.owner.home = S.owner.home || { n: 'İstanbul', cc: 'TR', lat: 41.014, lng: 28.95 };
  S.nextId = S.nextId || 1; S.phDel = S.phDel || [];
  Object.keys(S.countries).forEach((cc) => { if (!M[cc]) delete S.countries[cc]; });
  S.places = S.places.filter((p) => M[p.cc]);
  derive();
  draftSync();
}
function derive() {
  D.by = {}; D.plan = {}; D.stops = [];
  for (const p of S.places) {
    (D.by[p.cc] = D.by[p.cc] || []).push(p);
    for (const a of p.also || []) (D.by[a] = D.by[a] || []).push(p);
  }
  for (const pl of S.plans) {
    for (const cc of pl.ccs || []) if (M[cc] && !D.plan[cc]) D.plan[cc] = pl.id;
    for (const s of pl.stops || []) { if (!M[s.cc]) continue; D.stops.push(Object.assign({ pl: pl.id }, s)); if (!D.plan[s.cc]) D.plan[s.cc] = pl.id; }
  }
  D.visited = Object.keys(S.countries).filter((cc) => S.countries[cc].s === 'v');
}
const uid = (p) => p + (S.nextId++);
const status = (cc) => (S.countries[cc] && S.countries[cc].s === 'v' ? 'v' : D.plan[cc] ? 'p' : '');
/* eski dört kademeli düzey (1–4): yalnızca ortak istatistik verisi (SD.travelStats) bunu ister; arayüzde gösterilmez.
   Kayıtta kalmış elle seçilmiş düzey (lv) okunur ama hiçbir yerde görünmez, dönüştürülmez de. */
function level(cc) {
  const c = S.countries[cc];
  if (!c || c.s !== 'v') return 0;
  if (c.lv) return c.lv;
  if (S.cache[cc]) return S.cache[cc][2];
  return SD.autoLevel(M[cc].ar, cc === S.owner.home.cc, 0, 0, (D.by[cc] || []).length);
}
/* haritadaki sınıf: gezilen her ülke aynı renk (v), planda olan taralı (pl) */
const cls = (cc) => { const st = status(cc); return st === 'v' ? 'v' : st === 'p' ? 'pl' : ''; };
/* sitede sahibi: kayıt durumu üst çubukta görünür (app-sync.js) */
function draftSync() { liveShow(); }
/* değişiklik zamanı hep ileri gider: cihazın saati sunucununkinden geride olsa da yeni değişiklik “yeni” sayılır */
const tick = () => { S.t = Math.max(Date.now(), (S.t || 0) + 1); };
/* küçük değişiklik (not, ad, fotoğraf silme): yeniden çizmeden kaydet */
function stamp() { tick(); store.set(LS, JSON.stringify(S)); syncSoon(); }
function commit(msg) {
  tick();
  derive();
  store.set(LS, JSON.stringify(S));
  syncSoon();
  refresh();
  if (msg) toast(msg);
  ensureCoverage();
}

/* ----- bölge kapsaması (il / eyalet) ----- */
const RIDX = {};
async function regionIdx(cc) {
  if (RIDX[cc] !== undefined) return RIDX[cc];
  const R = await load('regions');
  RIDX[cc] = R[cc] ? SD.regionIndex(d3, topojson, R[cc]) : null;
  return RIDX[cc];
}
async function coverage(cc) {
  const ix = await regionIdx(cc);
  const mine = D.by[cc] || [];
  const set = new Set();
  if (ix) for (const p of mine) { const r = SD.locate(d3, ix, p.lat, p.lng); if (r >= 0) set.add(r); }
  const total = ix ? ix.list.length : 0;
  return [set.size, total, SD.autoLevel(M[cc].ar, cc === S.owner.home.cc, set.size, total, mine.length), Array.from(set)];
}
let covBusy = false;
async function ensureCoverage() {
  if (covBusy) return;
  const need = D.visited.filter((cc) => !S.cache[cc]);
  if (!need.length) return;
  covBusy = true;
  try {
    for (const cc of need) { const c = await coverage(cc); S.cache[cc] = [c[0], c[1], c[2]]; }
    store.set(LS, JSON.stringify(S));
    refresh();
  } catch (e) { /* bölge verisi gelmediyse kaba hesapla devam */ }
  covBusy = false;
}

/* ----- biçimlendirme ----- */
function dms(lat, lng) {
  const f = (v, pos, neg) => { const a = Math.abs(v); let d = Math.floor(a), m = Math.round((a - d) * 60); if (m === 60) { d += 1; m = 0; } return d + '°' + String(m).padStart(2, '0') + '′' + (v >= 0 ? pos : neg); };
  return f(lat, 'K', 'G') + ' ' + f(lng, 'D', 'B');
}
const kmBetween = (a, b) => d3.geoDistance([a.lng, a.lat], [b.lng, b.lat]) * 6371;
function whenText(w) {
  if (!w) return 'Bir gün';
  const m = /^(\d{4})-(\d{2})$/.exec(w);
  if (!m) return w;
  try { return new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric' }).format(new Date(+m[1], +m[2] - 1, 1)); } catch (e) { return w; }
}
const popText = (n) => (n == null ? '–' : n >= 1e6 ? nf.format(Math.round(n / 1e5) / 10) + ' milyon' : n >= 1e4 ? fmt(n / 1000) + ' bin' : fmt(n));

/* ----- bayraklar ----- */
let FLAGS = null;
const flagURL = {};
function flag(cc, c) {
  if (FLAGS && FLAGS[cc]) {
    const u = flagURL[cc] || (flagURL[cc] = 'data:image/svg+xml,' + encodeURIComponent(FLAGS[cc]));
    return '<img class="flag ' + (c || '') + '" src="' + u + '" alt="" loading="lazy">';
  }
  return '<span class="flag ' + (c || '') + '">' + esc(cc) + '</span>';
}

/* ----- fotoğraflar (bu cihazda saklanır; site çıktısına gömülebilir) ----- */
const byT = (a, b) => (a.t || 0) - (b.t || 0);
const PH = { list: VISITOR ? SEED_PHOTOS.slice().sort(byT) : [], mem: false }; // ziyaretçi: yalnızca yayındaki fotoğraflar, ilk çizimden önce hazır
function idb() {
  return new Promise((res, rej) => {
    try {
      if (VISITOR) throw new Error('ziyaretçi'); // ziyaretçide IndexedDB hiç açılmaz
      const r = indexedDB.open('seyir-defteri', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('photos', { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    } catch (e) { rej(e); }
  });
}
async function photosLoad() {
  if (VISITOR) return;
  let own = [];
  try {
    const db = await idb();
    own = await new Promise((res, rej) => { const q = db.transaction('photos').objectStore('photos').getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => rej(q.error); });
  } catch (e) { PH.mem = true; }
  photosSet(own);
}
/* liste: yayındaki fotoğraflar (silinenler ve bu cihazda aynı kimlikle duranlar hariç) + bu cihazdakiler */
function photosSet(own) {
  const ids = new Set(own.map((p) => p.id));
  const del = new Set(S.phDel || []);
  PH.list = SEED_PHOTOS.filter((p) => !ids.has(p.id) && !del.has(p.id)).concat(own).sort(byT);
}
/* yedekten yükleme: bu cihazdaki fotoğrafların yerine verilenler geçer */
async function photosReplace(own) {
  try {
    const db = await idb();
    await new Promise((res, rej) => { const tx = db.transaction('photos', 'readwrite'), os = tx.objectStore('photos'); os.clear(); own.forEach((p) => os.put(p)); tx.oncomplete = res; tx.onerror = tx.onabort = () => rej(tx.error); });
  } catch (e) { PH.mem = true; }
  photosSet(own);
}
async function photoPut(p) {
  PH.list.push(p);
  stamp(); // yeni fotoğraf da yayınlanmamış bir değişikliktir: sitede “Taslak” görünür
  try { const db = await idb(); await new Promise((res, rej) => { const tx = db.transaction('photos', 'readwrite'); tx.objectStore('photos').put(p); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); } catch (e) { PH.mem = true; }
}
async function photoDel(id) {
  PH.list = PH.list.filter((p) => p.id !== id);
  if (SEED_PHOTOS.some((p) => p.id === id)) { S.phDel.push(id); stamp(); }
  try { const db = await idb(); db.transaction('photos', 'readwrite').objectStore('photos').delete(id); } catch (e) { /* yalnızca bellekte */ }
}
function shrink(file) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const max = 1500, s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        const w = Math.max(1, Math.round(img.naturalWidth * s)), h = Math.max(1, Math.round(img.naturalHeight * s));
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        res({ data: cv.toDataURL('image/jpeg', 0.82), w, h });
      } catch (e) { rej(e); }
      URL.revokeObjectURL(url);
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('okunamadı')); };
    img.src = url;
  });
}

/* ----- küçük arayüz parçaları ----- */
let toastT = 0;
function toast(msg) {
  const t = $('#toast');
  t.innerHTML = '<span>' + esc(msg) + '</span>';
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.innerHTML = ''; }, 2600);
}
let sheetClose = null;
/* kind: çekmecenin türü (örn. 'cs' ülke kartı); perdeye ve çekmeceye sınıf olarak eklenir, görünüm buna göre biçimler */
/* sheetBack: çekmece açılmadan önce odağın olduğu öğe. Klavye ve ekran okuyucu kullanan, çekmece açılınca onun
   içine alınır; kapanınca (Esc, Kapat) kaldığı yere döner. Aynı çekmece yeniden çizilirken bu yer değişmez. */
let sheetBack = null;
function openSheet(title, body, onClose, kind) {
  const from = $('#layer').firstChild ? sheetBack : document.activeElement;
  sheetBack = null;
  closeSheet(true);
  const k = kind ? ' ' + kind : '';
  $('#layer').innerHTML = '<div class="scrim' + k + '" data-act="close"></div><div class="sheet' + k + '" role="dialog" aria-modal="true" aria-label="' + esc(title) + '" tabindex="-1"><div class="sheet-h"><h2>' + title + '</h2><button class="ibtn" data-act="close" aria-label="Kapat">' + I.x + '</button></div><div class="sheet-b">' + body + '</div></div>';
  sheetClose = onClose || null;
  sheetBack = from && from !== document.body && from.isConnected ? from : null;
  try { $('#layer .sheet').focus({ preventScroll: true }); } catch (e) { /* odak taşınamadı */ }
}
function closeSheet(silent) {
  if (!$('#layer').firstChild) return;
  const inside = $('#layer').contains(document.activeElement);
  $('#layer').innerHTML = '';
  const f = sheetClose, b = sheetBack; sheetClose = null; sheetBack = null;
  if (b && inside && b.isConnected) { try { b.focus({ preventScroll: true }); } catch (e) { /* öğe artık odaklanamıyor */ } }
  if (f && !silent) f();
}
/* listede gezilen ülkenin işareti: tek onay simgesi */
const visMark = () => '<span class="vmark" role="img" aria-label="' + VIS + '" title="' + VIS + '">' + I.check + '</span>';
/* sahibinin tek düğmesi: “Gezdim” açık / kapalı (açıkken basınca ülke gezdiklerinden çıkar) */
const visBtn = (cc) => {
  const on = status(cc) === 'v';
  return '<button class="btn vtog" data-act="' + (on ? 'unvisit' : 'visit') + '" data-cc="' + cc + '" aria-pressed="' + on + '" title="' + (on ? 'Gezdiklerimden çıkar' : 'Gezdiklerime ekle') + '">' + (on ? I.check : I.plus) + VIS + '</button>';
};
const countText = (cc) => {
  const L = D.by[cc] || [];
  const c = L.filter((p) => p.k === 'c').length, s = L.length - c;
  const parts = [];
  if (c) parts.push(c + ' şehir');
  if (s) parts.push(s + ' yer');
  return parts.join(' · ');
};

/* ----- dosya kaydetme: kendi sitende doğrudan iner; Claude içinde izin penceresiyle ----- */
let DL = null;
try { if (window.claude && window.claude.use) window.claude.use('downloads').then((d) => { DL = d; }).catch(() => {}); } catch (e) { /* yok */ }
async function saveFile(name, text) {
  if (DL) {
    try { await DL.save({ filename: name, data: new Blob([text]) }); toast('Kaydedildi: ' + name); }
    catch (e) { toast(e && e.code === 'declined' ? 'Kaydetme iptal edildi.' : 'Bu görünümde dosya kaydedilemedi.'); }
    return;
  }
  if (window.claude && window.claude.use) { toast('Bu önizlemede indirme kapalı. Dosya kendi sitende iner.'); return; }
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: /\.html$/.test(name) ? 'text/html' : 'application/json' }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('İndiriliyor: ' + name);
  } catch (e) { toast('Dosya indirilemedi.'); }
}
const jsafe = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
