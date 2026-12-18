/* ===== gezinme, olaylar, açılış ===== */
function iyelik(v) {
  const s = String(v).replace(/[^0-9]/g, '');
  if (!s) return 'i';
  const n = parseInt(s, 10), d = n % 10, t = Math.floor(n / 10) % 10;
  if (n === 0) return 'ı';
  if (d) return ['', 'i', 'si', 'ü', 'ü', 'i', 'sı', 'si', 'i', 'u'][d];
  if (t) return ['', 'u', 'si', 'u', 'ı', 'si', 'ı', 'i', 'i', 'ı'][t];
  return n % 1000 === 0 ? 'i' : 'ü';
}
const curView = () => (ui.cc ? 'ulke' : ui.tab);
let backTo = null; // ülke sayfasının geri okunun geri alabileceği kayıt (go, goBack)
function route() {
  const h = hsec();
  if (backTo && h !== backTo.at) backTo = null; // başka bir kayda geçildi: geri okunun bildiği kayıt artık bu değil
  const m = /^ulke-([a-z]{2})$/.exec(h);
  if (m && M[m[1].toUpperCase()]) ui.cc = m[1].toUpperCase();
  else {
    ui.cc = null;
    if (tabOK(h)) ui.tab = h;
    else if (!h) ui.tab = 'harita'; // geri gidip adresi boş ilk kayda dönünce: harita
    else if (TAB_OFF.indexOf(h) >= 0) { ui.tab = 'harita'; try { history.replaceState(null, '', '#harita'); } catch (e) { /* yok */ } } // ziyaretçide gizli sekme
  }
  show();
  hostSync();
}
/* bölüm değiştirmenin tek yeri. Aynı bölümse yalnızca yeniden çizer. Site sayfasının içindeyken kayıt ana sayfanın
   geçmişine eklenir (hostPush); orada bölümsüz adres de haritadır, haritadayken “Harita”ya basmak kayıt eklemez */
function go(h) {
  const cur = hsec();
  if (cur === h || (HOSTW && !cur && h === 'harita' && curView() === 'harita')) route();
  else {
    // bir sekmeden ülke sayfası açılıyor: sayfadaki geri oku bu kaydı geri alabilsin (bkz. 'back')
    backTo = /^ulke-/.test(h) && !ui.cc ? { at: h, tab: ui.tab } : null;
    if (!hostPush(h)) location.hash = h;
  }
}
/* ülke sayfasındaki geri oku: sayfa az önce bir sekmeden açıldıysa geçmişte bir adım geri gider (tarayıcının
   Geri tuşuyla aynı iş; yeni kayıt açmaz, yoksa Geri tuşu liste ile ülke arasında gidip gelirdi). Öbür durumlarda
   (paylaşılan bağlantıyla gelindi, Geri/İleri ile buraya dönüldü, başka ülkeye geçildi) sekmeye gider */
function goBack() {
  const b = backTo;
  backTo = null;
  if (b && hsec() === b.at && b.tab === ui.tab) {
    try { (HOSTW || window).history.back(); return; } catch (e) { /* aşağıda sekmeye gidilir */ }
  }
  go(ui.tab);
}
function show() {
  closeSheet(true);
  const lb = $('#lightbox'); if (lb) lb.remove();
  ui.confirm = null;
  const cur = curView();
  ['harita', 'ulkeler', 'karne', 'planlar', 'album', 'ulke'].forEach((v) => { $('#v-' + v).hidden = v !== cur; });
  $$('.tab').forEach((b) => { if (b.getAttribute('data-tab') === ui.tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  render(cur, true);
  if (cur === 'harita') wmLayout(false);
}
function render(cur, fresh) {
  if (cur === 'harita') renderTally();
  else if (cur === 'ulkeler') renderList();
  else if (cur === 'karne') renderKarne();
  else if (cur === 'planlar') renderPlans();
  else if (cur === 'album') renderAlbum();
  else if (cur === 'ulke') {
    if (fresh) renderCountry();
    else { const q = () => (wide() && !CP.guide ? $('.cp-body') : $('#v-ulke')); const y = q() ? q().scrollTop : 0; renderCountry(); if (q()) q().scrollTop = y; }
  }
}
function refresh() {
  renderTally();
  wmMarkers();
  const cur = curView();
  if (cur !== 'harita') render(cur, false);
  if ($('#add-q')) addSearch($('#add-q').value);
  if (ui.sheetCC && $('#layer').firstChild) countrySheet(ui.sheetCC);
}
function setEdit(on) {
  ui.edit = !!on && !VISITOR;
  $('#app').classList.toggle('editing', ui.edit);
  $('#layer').classList.toggle('editing', ui.edit); // çekmece #app'in dışında durur: oradaki düzenleme düğmeleri de bu sınıfla açılır
  $('#b-edit').setAttribute('aria-pressed', String(ui.edit));
  store.set(LS + ':edit', ui.edit ? '1' : '0');
  if (!ui.edit && CP.pick) pickToggle(false);
}

let noteT = 0, qT = 0;
const later = (f) => { clearTimeout(qT); qT = setTimeout(f, 140); };
/* ziyaretçi yalnızca bunları yapabilir: gezinme, yakınlaştırma, fotoğrafa bakma, liste süzgeci */
const V_ACTS = ['settings', 'close', 'pins', 'zin', 'zout', 'full', 'cont', 'country', 'back', 'czin', 'czout', 'cfit', 'photo', 'lbprev', 'lbnext', 'lbclose', 'filter'];

function onClick(ev) {
  const t = ev.target.closest ? ev.target.closest('[data-act],[data-tab]') : null;
  if (!t) return;
  const tab = t.getAttribute('data-tab');
  if (tab) { if (tabOK(tab)) go(tab); return; }
  const a = t.getAttribute('data-act'), cc = t.getAttribute('data-cc'), id = t.getAttribute('data-id');
  if (VISITOR && V_ACTS.indexOf(a) < 0) return;
  const z = (f) => { if (WM.ready) (reduced() ? WM.svg : WM.svg.transition().duration(250)).call(WM.zoom.scaleBy, f); };
  switch (a) {
    case 'edit': setEdit(!ui.edit); toast(ui.edit ? 'Düzenleme açık. Bitince “Bitti”ye bas.' : 'Düzenleme kapandı.'); break;
    case 'settings': ui.confirm = null; ui.sheetCC = null; if (VISITOR) aboutSheet(); else settingsSheet(); break;
    case 'close': ui.sheetCC = null; closeSheet(); break;
    case 'pins': ui.pins = !ui.pins; wmScale(); break;
    case 'zin': z(1.9); break;
    case 'zout': z(1 / 1.9); break;
    case 'full': if ($('#mw').classList.contains('full')) WM.resetNext = true; $('#mw').classList.toggle('full'); break;
    case 'cont': wmZoomCont(t.getAttribute('data-k')); break;
    case 'add': ui.sheetCC = null; addSheet(); break;
    case 'country': ui.sheetCC = null; closeSheet(true); wmSelect(null); go('ulke-' + cc.toLowerCase()); break;
    case 'back': goBack(); break;
    case 'visit': setVisited(cc, true); break;
    case 'unvisit': setVisited(cc, false); break;
    case 'wish': setWish(cc, true); break;
    case 'unwish': setWish(cc, false); break;
    case 'czin': cpZoom(1.8); break;
    case 'czout': cpZoom(1 / 1.8); break;
    case 'cfit': cpZoom(0); break;
    case 'pick': pickToggle(); break;
    case 'picksave': {
      const n = $('#pk-n') ? $('#pk-n').value.trim() : '';
      if (!n) { toast('Yerin adını yaz.'); break; }
      if (CP.tmp) addPlace(ui.cc, n, CP.tmp.lat, CP.tmp.lng, $('#pk-k').value);
      break;
    }
    case 'lv': {
      const lv = +t.getAttribute('data-lv');
      if (!S.countries[ui.cc]) break;
      if (lv) S.countries[ui.cc].lv = lv; else delete S.countries[ui.cc].lv;
      commit(lv ? 'Düzey: ' + LV[lv] : 'Düzey otomatik hesaplanıyor.');
      break;
    }
    case 'delplace': delPlace(id); break;
    case 'addcity': {
      const inPage = !cc;
      addPlace(cc || ui.cc, t.getAttribute('data-n'), +t.getAttribute('data-lat'), +t.getAttribute('data-lng'), 'c');
      if (inPage) setTimeout(() => { const i = $('#cp-q'); if (i) i.focus(); }, 0);
      break;
    }
    case 'photo': lightbox(id); break;
    case 'addphoto': if (cc) photoPicker(cc); else if (D.visited.length) photoPicker(null); else toast('Önce gittiğin bir ülke ekle.'); break;
    case 'photogo': photoCC = $('#ph-cc').value; $('#f-photo').click(); break;
    case 'photodel': { const lb = $('#lightbox'); const p = lb && lb._cur(); if (p) photoDel(p.id).then(() => { lb.remove(); refresh(); toast('Fotoğraf silindi.'); }); break; }
    case 'lbprev': $('#lightbox')._go(-1); break;
    case 'lbnext': $('#lightbox')._go(1); break;
    case 'lbclose': $('#lightbox').remove(); break;
    case 'filter': ui.filter = t.getAttribute('data-f'); renderList(); break;
    case 'plannew': ui.draft = null; planForm(null); break;
    case 'planedit': ui.draft = null; planForm(S.plans.find((p) => p.id === id)); break;
    case 'plandel': ui.confirm = id; renderPlans(); break;
    case 'plandone': ui.confirm = 'done:' + id; renderPlans(); break;
    case 'plancancel': ui.confirm = null; renderPlans(); break;
    case 'plandel2': S.plans = S.plans.filter((p) => p.id !== id); ui.confirm = null; commit('Plan silindi.'); break;
    case 'plandone2': planDone(id); break;
    case 'plansave': {
      const d = ui.draft;
      if (!d) break;
      d.title = ($('#pf-title').value || '').trim(); d.when = $('#pf-when').value || ''; d.note = ($('#pf-note').value || '').trim();
      if (!d.title && !d.ccs.length && !d.stops.length) { toast('Plana bir ad ver ya da bir ülke ekle.'); break; }
      if (!d.title) d.title = d.ccs.concat(d.stops.map((s) => s.cc)).filter((c, i, A) => A.indexOf(c) === i).map((c) => M[c].tr).slice(0, 3).join(', ');
      if (d.id) S.plans = S.plans.map((p) => (p.id === d.id ? d : p)); else { d.id = uid('pl'); S.plans.push(d); }
      ui.draft = null; closeSheet(true);
      commit('Plan kaydedildi.');
      break;
    }
    case 'pf-rc': ui.draft.ccs.splice(+t.getAttribute('data-i'), 1); planChips(); break;
    case 'pf-rs': ui.draft.stops.splice(+t.getAttribute('data-i'), 1); planChips(); break;
    case 'pf-ac': if (ui.draft.ccs.indexOf(cc) < 0) ui.draft.ccs.push(cc); $('#pf-q').value = ''; $('#pf-sugg').innerHTML = ''; planChips(); break;
    case 'pf-as': ui.draft.stops.push({ n: t.getAttribute('data-n'), cc, lat: +t.getAttribute('data-lat'), lng: +t.getAttribute('data-lng') }); $('#pf-q').value = ''; $('#pf-sugg').innerHTML = ''; planChips(); break;
    case 'export': exportJSON(); break;
    case 'import': $('#f-import').click(); break;
    case 'bake': if (!SITE) bake(); break;
    case 'reset': ui.confirm = 'reset'; settingsSheet(); break;
    case 'live': ui.confirm = null; ui.sheetCC = null; if (LIVE.state === 'conflict') conflictSheet(); else settingsSheet(); break;
    case 'livetry': LIVE.tries = 0; if (LIVE.on && edited()) syncNow(); else syncPull(); break;
    case 'livetheirs': liveTheirs(); break;
    case 'livemine': liveMine(); break;
    case 'reset2': // bu cihazdaki her şey gider: kayıtlı durum ve burada eklenen fotoğraflar
      try { localStorage.removeItem(LS); } catch (e) { /* yok */ }
      loadState(); ui.confirm = null; closeSheet(true); refresh(); liveReset();
      toast(SITE ? 'Yayındaki hâle dönüldü.' : 'Başlangıç verisine dönüldü.');
      photosReplace([]).then(refresh);
      break;
    case 'sethome':
      S.owner.home = { n: t.getAttribute('data-n'), cc, lat: +t.getAttribute('data-lat'), lng: +t.getAttribute('data-lng') };
      S.cache = {};
      commit('Ev: ' + S.owner.home.n);
      settingsSheet();
      break;
  }
}
function onInput(ev) {
  const t = ev.target, id = t.id;
  if (VISITOR && id !== 'l-q') return;
  if (id === 'l-q') { ui.q = t.value; later(renderList); }
  else if (id === 'cp-q') later(() => citySuggest(ui.cc, t.value));
  else if (id === 'cp-note') {
    clearTimeout(noteT);
    noteT = setTimeout(() => { if (!S.countries[ui.cc]) return; const v = t.value.slice(0, 2000); if (v) S.countries[ui.cc].note = v; else delete S.countries[ui.cc].note; stamp(); }, 400);
  }
  else if (id === 'pf-title' && ui.draft) ui.draft.title = t.value;
  else if (id === 'pf-when' && ui.draft) ui.draft.when = t.value;
  else if (id === 'pf-note' && ui.draft) ui.draft.note = t.value;
  else if (id === 'pf-q') later(() => planSuggest(t.value));
  else if (id === 'add-q') later(() => addSearch(t.value));
  else if (id === 'set-name') { S.owner.name = t.value.slice(0, 40); stamp(); renderTally(); }
  else if (id === 'set-home') later(() => homeSuggest(t.value));
}
function onChange(ev) {
  const t = ev.target;
  if (VISITOR && t.id !== 'l-cont') return;
  if (t.id === 'l-cont') { ui.cont = t.value; renderList(); }
  else if (t.id === 'f-photo') { photosAdd(t.files); t.value = ''; }
  else if (t.id === 'f-import') { if (t.files && t.files[0]) importJSON(t.files[0]); t.value = ''; }
}
function onKey(ev) {
  const lb = $('#lightbox');
  if (ev.key === 'Escape') { if (lb) lb.remove(); else if ($('#layer').firstChild) { ui.sheetCC = null; closeSheet(); } else if (CP.pick) pickToggle(false); else if (ui.cc && $('.stop-close')) $('.stop-close').click(); }
  else if (lb && ev.key === 'ArrowLeft') lb._go(-1);
  else if (lb && ev.key === 'ArrowRight') lb._go(1);
}

/* kipe göre iskelet: sınıflar; ziyaretçide düzenleme düğmesi yok, ayarlar yerine “hakkında”, boş sekmeler gizli */
function modeInit() {
  const app = $('#app');
  document.documentElement.classList.remove('sd-boot');
  if (!SITE) { app.classList.add('solo'); return; }
  if (HOSTW && window.frameElement.hasAttribute('data-sd-atlas')) document.documentElement.classList.add('sd-atlas');
  app.classList.add('site', VISITOR ? 'visitor' : 'owner');
  if (!VISITOR) return;
  $('#b-edit').hidden = true;
  const b = $('#b-set');
  b.setAttribute('aria-label', 'Hakkında ve kaynaklar'); b.innerHTML = I.info;
  $$('.tab').forEach((t) => { if (TAB_OFF.indexOf(t.getAttribute('data-tab')) >= 0) t.hidden = true; });
  if (NOPLAN) $('#lg-plan').hidden = true;
}
function start(d) {
  if (hostAway()) return;
  modeInit();
  if (!window.d3 || !window.topojson) {
    $('#main').innerHTML = '<div class="fatal"><h2 style="font:700 24px var(--f-d);text-transform:uppercase;letter-spacing:.05em;margin-bottom:8px">Harita açılamadı</h2><p>Harita kitaplığı yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.</p></div>';
    return;
  }
  const fromSeed = loadState();
  ui.edit = store.get(LS + ':edit') === '1';
  d = d && typeof d === 'object' ? d : {};
  if (tabOK(d.tab)) ui.tab = d.tab;
  if (typeof d.edit === 'boolean') ui.edit = d.edit;
  if (d.draft && typeof d.draft === 'object' && !VISITOR) ui.draft = d.draft;
  setEdit(ui.edit);
  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onChange);
  document.addEventListener('keydown', onKey);
  addEventListener('hashchange', route);
  hostAdopt();
  const h = hsec();
  if (!h && d.cc && M[d.cc]) ui.cc = d.cc;
  if (h) route(); else show();
  hostListen();
  // sitenin dili değişince sayı bandı da değişir (site seçimini localStorage'ta tutar; olay çerçeveye de gelir)
  addEventListener('storage', (e) => { if (e.key === 'language-storage') renderTally(); });
  syncInit(fromSeed);
  const tasks = [
    load('flags').then((f) => { FLAGS = f; }).catch(() => {}),
    wmInit().catch(() => { $('#mapbox').insertAdjacentHTML('beforeend', '<p class="empty" style="position:absolute;inset:0;padding:24px">Harita verisi yüklenemedi. Sayfayı yenilemeyi dene.</p>'); }),
    photosLoad().catch(() => {}),
  ];
  Promise.all(tasks).then(() => {
    refresh();
    if (curView() === 'ulke') render('ulke', true);
    ensureCoverage();
    if (ui.draft) planForm(null);
  });
  try { if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => ({ tab: ui.tab, cc: ui.cc, edit: ui.edit, draft: ui.draft })); } catch (e) { /* yok */ }
}
if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start);
else start((window.claude && window.claude.hot && window.claude.hot.data) || {});
