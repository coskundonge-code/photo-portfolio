/* ===== Seyir Defteri — canlı kayıt (yalnızca sitede) =====
   Sahibi: her değişiklik bir iki saniye içinde sitenin sunucusuna kaydedilir (sd-api + /sahip). Sunucu aynı anda
   ziyaretçilere açık kopyayı (planlar çıkarılmış) günceller. Bağlantı yoksa değişiklik bu tarayıcıda bekler,
   bağlantı gelince gider. Başka bir cihazda daha yeni bir kayıt varsa üzerine yazılmaz; sahibine sorulur.
   Ziyaretçi: açılışta güncel kopyayı okur; sayfaya gömülü veriden yeniyse onu gösterir.
   Sunucu kurulu değilse (503) ya da tek dosya sürümünde eski yol sürer: değişiklik tarayıcıda kalır, yedekle yayınlanır. */
const API = SITE ? metaOf('sd-api') : '';
const SYNC_KEY = LS + ':sync';
const LIVE = {
  on: false, // sunucu yanıt veriyor ve sahibinin oturumu geçerli: değişiklikler otomatik kaydedilir
  state: 'off', // off | wait (ilk okuma) | saving | saved | error | auth | conflict
  base: 0, // bu cihazdaki verinin dayandığı sunucu sürümü
  saved: 0, // sunucuya giden (ya da sunucudan alınan) en son yerel değişiklik zamanı (S.t)
  fresh: false, // eldeki veri sunucudan gelmedi (sayfaya gömülü veri): sunucuda kayıt varsa o alınır
  server: 0, // çakışmada sunucudaki sürüm
  at: 0, // son başarılı kayıt (gösterim için)
  timer: 0, retry: 0, tries: 0, busy: false, flash: 0,
};
/* bu cihazda sunucuya gitmemiş değişiklik var mı */
const edited = () => (S.t || 0) > LIVE.saved;
const revOK = (x) => SD._num(x, 0, 9e15) && Math.floor(x) === x;
function syncLoad() {
  let j = null;
  try { j = JSON.parse(store.get(SYNC_KEY) || 'null'); } catch (e) { j = null; }
  LIVE.base = j && revOK(j.base) ? j.base : 0;
  LIVE.saved = j && revOK(j.saved) ? j.saved : 0;
}
function syncKeep() { store.set(SYNC_KEY, JSON.stringify({ base: LIVE.base, saved: LIVE.saved })); }
const clock = (t) => { try { return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(t)); } catch (e) { return ''; } };

/* üst çubuktaki küçük gösterge (eski “Taslak” düğmesi) */
function liveShow(st) {
  if (st) LIVE.state = st;
  const b = $('#b-draft');
  if (!b) return;
  clearTimeout(LIVE.flash);
  let txt = '', kind = 'n', tip = '';
  if (SITE && OWNER) {
    const s = LIVE.state;
    if (s === 'saving') { txt = 'Kaydediliyor'; tip = 'Değişiklik kaydediliyor'; }
    else if (s === 'conflict') { txt = 'Çakışma'; kind = 'v'; tip = 'Başka bir cihazda daha yeni bir kayıt var'; }
    else if ((s === 'error' || s === 'auth') && edited()) { txt = 'Kaydedilmedi'; kind = 'v'; tip = 'Değişiklik henüz kaydedilmedi'; }
    else if (s === 'saved' && st) { txt = 'Kaydedildi'; tip = 'Değişiklik kaydedildi'; LIVE.flash = setTimeout(() => { if (LIVE.state === 'saved') liveShow(); }, 2000); }
    else if (s === 'off' && (S.t || 0) > (SEED.rev || 0)) { txt = 'Taslak'; kind = 'p'; tip = 'Yayınlanmamış değişiklik var'; }
  }
  b.hidden = !txt;
  b.textContent = txt;
  b.className = 'pill ' + kind;
  b.title = tip; b.setAttribute('aria-label', tip || 'Kayıt durumu');
  const f = $('#live-field');
  if (f) { const was = f.contains(document.activeElement); f.outerHTML = liveField(); if (was) { const n = $('#live-field .btn') || $('#layer .sheet'); try { n.focus({ preventScroll: true }); } catch (e) { /* yok */ } } }
}
/* ayarlar penceresindeki durum satırı */
function liveLine() {
  const s = LIVE.state;
  if (s === 'saving') return '<span>Kaydediliyor…</span>';
  if (s === 'conflict') return '<span>Başka bir cihazda daha yeni bir kayıt var.</span><button class="btn sm" data-act="live">Hangisi kalsın?</button>';
  if (s === 'error') return '<span>' + (edited() ? 'Son değişiklik kaydedilemedi; bağlantı gelince yeniden denenecek.' : 'Sunucuya şu an ulaşılamıyor.') + '</span><button class="btn sm" data-act="livetry">Şimdi dene</button>';
  return '<span>' + (LIVE.at ? 'Son kayıt: ' + esc(clock(LIVE.at)) : 'Tümü kayıtlı.') + '</span>';
}

/* ayarlar penceresinde yayın bölümü; durum değişince yerinde yenilenir */
function liveField() {
  const s = LIVE.state, head = '<div class="field" id="live-field"><span>Sitede yayın</span>';
  const line = '<p class="sub live-line" id="live-line" role="status">' + liveLine() + '</p>';
  if (LIVE.on || s === 'conflict') return head + '<p class="sub">Değişikliklerin otomatik kaydedilir ve kısa süre içinde sitede görünür. Planların özeldir; yalnızca sen görürsün. Fotoğraflar şimdilik yalnızca bu cihazda durur.</p>' + line + '</div>';
  if (s === 'auth') return head + '<p class="sub">Değişikliklerini kaydetmek için yönetici girişi gerekiyor. Şimdilik yalnızca bu tarayıcıda duruyorlar.</p><div class="acts"><a class="btn pri" href="/admin/login" target="_top">Giriş yap</a></div></div>';
  if (s === 'wait') return head + '<p class="sub">Sunucuya bağlanılıyor…</p></div>';
  if (s === 'error') return head + '<p class="sub">Sunucuya şu an ulaşılamıyor. Değişikliklerin bu tarayıcıda duruyor; bağlantı gelince kaydedilir.</p>' + line + '</div>';
  // sunucu kurulu değil: eski yol
  return head.replace('Sitede yayın<', 'Sitede yayınla<') + '<div class="acts"><button class="btn pri" data-act="export">Yedeği indir</button></div><p class="sub">Burada yaptığın değişiklikler yalnızca bu tarayıcıda durur; ziyaretçiler son yayınlanan hâli görür. Yayınlamak için yedeği indir; bu dosya siteye işlenince herkes yeni hâli görür.</p></div>';
}

/* sunucudaki kopyayı bu cihaza al (yalnızca bu cihazda kaydedilmemiş değişiklik yokken) */
function adopt(data, rev) {
  const st = SD.cleanState(data, (cc) => typeof cc === 'string' && !!M[cc]);
  if (!st) return false; // bozuk veri: dokunma
  st.t = rev; st.rev = rev;
  useState(st);
  LIVE.base = rev; LIVE.saved = rev; LIVE.fresh = false;
  store.set(LS, JSON.stringify(S)); syncKeep();
  photosLoad().then(refresh).catch(() => {}); // yayındaki fotoğraflardan silinenler (phDel) yeni veriden gelir
  refresh();
  if (curView() === 'ulke') render('ulke', true);
  ensureCoverage();
  return true;
}

function liveFail() {
  LIVE.tries++;
  liveShow('error');
  clearTimeout(LIVE.retry);
  const wait = [3e3, 1e4, 3e4, 6e4][Math.min(LIVE.tries, 4) - 1];
  LIVE.retry = setTimeout(() => { if (LIVE.on && edited()) syncNow(); else syncPull(); }, wait);
}
/* sunucu kurulu değil: eski yol (değişiklik tarayıcıda kalır, yedekle yayınlanır) */
function liveOff() { LIVE.on = false; clearTimeout(LIVE.timer); liveShow('off'); }
/* yönetici oturumu yok ya da süresi dolmuş */
function liveAuth() { LIVE.on = false; clearTimeout(LIVE.timer); liveShow('auth'); }

/* sunucudaki sürümü oku; duruma göre al, gönder ya da sahibine sor */
async function syncPull(force) {
  if (!API || VISITOR || LIVE.busy) return;
  if (LIVE.state === 'conflict' && !force) return;
  clearTimeout(LIVE.retry);
  LIVE.busy = true;
  let r = null, j = null;
  try {
    r = await fetch(API + '/sahip', { cache: 'no-store', headers: { accept: 'application/json' } });
    j = await r.json().catch(() => null); // yanıt her durumda okunur: okunmayan gövde bağlantıyı açık tutar
  } catch (e) { r = null; }
  LIVE.busy = false;
  if (!r) return liveFail();
  if (r.status === 401 || r.status === 403 || (j && (j.auth === 'oturum' || j.auth === 'yetki'))) return liveAuth(); // oturum yok ya da yönetici değil
  if (r.status === 503 || r.status === 404 || (j && j.off === true)) return liveOff();
  if (!r.ok || !j || !revOK(j.rev)) return liveFail();
  LIVE.on = true; LIVE.tries = 0;
  if (!j.rev) { // sunucuda henüz kayıt yok: ilk değişiklik onu oluşturur
    LIVE.base = 0; syncKeep();
    if (edited()) return syncNow();
    LIVE.state = 'saved'; liveShow(); return;
  }
  if (edited() && !force) {
    if (j.rev === LIVE.base) return syncNow(); // sunucu bizim bildiğimiz hâlde: değişiklikleri gönder
    LIVE.server = j.rev; liveShow('conflict');
    if (!$('#layer').firstChild) conflictSheet();
    return;
  }
  if (j.rev !== LIVE.base || LIVE.fresh || force) {
    if ($('#layer').firstChild && !force) { LIVE.state = 'saved'; liveShow(); return; } // açık pencere bozulmasın; sonra yeniden bakılır
    if (!adopt(j.data, j.rev)) return liveFail();
  }
  LIVE.state = 'saved'; liveShow();
}

/* bu cihazdaki değişiklikleri gönder */
async function syncNow() {
  clearTimeout(LIVE.timer); LIVE.timer = 0;
  if (!LIVE.on || LIVE.busy || LIVE.state === 'conflict' || !edited()) { if (LIVE.on && !edited() && LIVE.state === 'saving') liveShow('saved'); return; }
  clearTimeout(LIVE.retry);
  LIVE.busy = true;
  liveShow('saving');
  const t = S.t, body = JSON.stringify({ base: LIVE.base, state: S });
  let r = null, j = null;
  try {
    r = await fetch(API + '/sahip', { method: 'PUT', cache: 'no-store', headers: { 'content-type': 'application/json', accept: 'application/json' }, body });
    j = await r.json().catch(() => null);
  } catch (e) { r = null; }
  LIVE.busy = false;
  if (!r) return liveFail();
  if (r.status === 401 || r.status === 403) return liveAuth();
  if (r.status === 503) return liveOff();
  if (r.status === 409 && j && revOK(j.rev)) { LIVE.server = j.rev; liveShow('conflict'); if (!$('#layer').firstChild) conflictSheet(); return; }
  if (!r.ok || !j || !revOK(j.rev)) return liveFail();
  LIVE.base = j.rev; LIVE.saved = t; LIVE.tries = 0; LIVE.at = Date.now();
  syncKeep();
  if (edited()) syncSoon(400); // gönderilirken yeni değişiklik oldu
  else liveShow('saved');
}
/* değişiklikten sonra: kısa bir bekleme (art arda yazılan harfler tek kayıt olsun) ve gönder */
function syncSoon(ms) {
  if (!LIVE.on || LIVE.state === 'conflict') { liveShow(); return; }
  clearTimeout(LIVE.timer);
  LIVE.timer = setTimeout(syncNow, ms || 1200);
  liveShow('saving');
}

/* iki cihazda ayrı değişiklik: hangisi kalsın */
function conflictSheet() {
  openSheet('İki farklı kayıt',
    '<p>Bu cihazda kaydedilmemiş değişikliklerin var. Bu arada başka bir cihazda ' + (LIVE.server ? '(' + esc(clock(LIVE.server)) + ') ' : '') + 'daha yeni bir kayıt yapılmış. Hangisi kalsın?</p>' +
    '<div class="field"><div class="acts"><button class="btn pri" data-act="livetheirs">Diğer cihazdakini al</button><button class="btn" data-act="livemine">Bu cihazdakini kaydet</button></div>' +
    '<p class="sub">Diğer cihazdakini alırsan bu cihazdaki değişiklikler silinir; bu cihazdakini kaydedersen diğer cihazdaki son değişiklikler silinir. Emin değilsen önce bu cihazdakinin yedeğini indir.</p>' +
    '<div class="acts"><button class="btn" data-act="export">Yedeği indir</button></div></div>');
}
function liveTheirs() { // bu cihazdaki değişiklikleri bırak, sunucudakini al
  closeSheet(true);
  LIVE.saved = S.t || 0; LIVE.state = 'wait';
  syncPull(true);
}
function liveMine() { // bu cihazdakini sunucudaki son kaydın üzerine yaz
  closeSheet(true);
  LIVE.base = LIVE.server; LIVE.state = 'saving'; syncKeep();
  syncNow();
}
/* “Yayındaki hâle dön”: bu cihazdaki değişiklikler gider; sunucuda kayıt varsa o alınır */
function liveReset() {
  if (!API || VISITOR) return;
  LIVE.saved = S.t || 0; LIVE.fresh = true;
  if (LIVE.state === 'conflict') LIVE.state = 'wait';
  syncKeep();
  syncPull(true);
}

/* ziyaretçi: güncel kopya sayfaya gömülü veriden yeniyse onu göster */
async function liveVisitor() {
  let j = null;
  try { const r = await fetch(API, { cache: 'no-cache', headers: { accept: 'application/json' } }); j = await r.json().catch(() => null); if (!r.ok) j = null; } catch (e) { return; }
  if (!j || j.off || !revOK(j.rev) || j.rev <= (S.rev || SEED.rev || 0)) return;
  const st = SD.cleanState(j.data, (cc) => typeof cc === 'string' && !!M[cc]);
  if (!st) return;
  st.rev = j.rev; st.t = j.rev;
  if (NOPLAN) st.plans = []; // planlar sekmesi gizliyken plan gösterilmez
  useState(st);
  photosSet([]);
  refresh();
  if (curView() === 'ulke') render('ulke', true);
}

function syncInit(fromSeed) {
  if (!API) { liveShow('off'); return; }
  if (VISITOR) { liveVisitor(); return; }
  syncLoad();
  if (fromSeed) { LIVE.saved = S.t || 0; LIVE.fresh = true; } // gömülü veri bir değişiklik sayılmaz
  liveShow('wait');
  addEventListener('online', () => { if (!LIVE.busy) (LIVE.on && edited() ? syncNow() : syncPull()); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { if (LIVE.on && edited()) syncNow(); } // sekme kapanmadan gönder
    else if (!LIVE.busy && LIVE.state !== 'off') syncPull();
  });
  syncPull();
}
