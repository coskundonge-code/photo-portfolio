/* ===== ülke sayfası ===== */
const CP = { cc: null, t: null, sel: -1, pick: false, tmp: null };

function renderCountry() {
  const cc = ui.cc, m = M[cc], v = $('#v-ulke');
  if (!m) { v.innerHTML = '<div class="wrap"><p class="empty">Bu ülke bulunamadı.</p></div>'; return; }
  const st = status(cc), L = (D.by[cc] || []).slice().sort((a, b) => a.n.localeCompare(b.n, 'tr'));
  const cities = L.filter((p) => p.k === 'c'), sights = L.filter((p) => p.k === 's');
  const stops = D.stops.filter((s) => s.cc === cc);
  const c = S.cache[cc];
  const stPill = st === 'v' ? '<span class="pill v">' + VIS + '</span>' : st === 'p' ? '<span class="pill p">Planda</span>' : '<span class="pill n">Gitmedim</span>';
  const place = (p, planned) => '<div class="pl-i"><span class="gl ' + (planned ? 'p' : p.k === 's' ? 's' : '') + '"></span><span class="nm"><b>' + esc(p.n) + '</b><small>' + placeSub(p, planned) + '</small></span>' + (planned ? '' : '<button class="del" data-edit data-act="delplace" data-id="' + esc(p.id) + '" aria-label="' + esc(p.n) + ' sil">' + I.trash + '</button>') + '</div>';
  const ph = PH.list.filter((p) => p.cc === cc);
  const note = (S.countries[cc] && S.countries[cc].note) || '';
  CP.guide = countryGuide(cc);
  v.classList.toggle('guided', !!CP.guide);
  if (CP.observer) CP.observer.disconnect();
  let h = CP.guide ? '' : '<div class="cp-head"><button class="ibtn" data-act="back" aria-label="Geri">' + I.back + '</button>' + flag(cc, 'lg') + '<div class="cp-title"><h1>' + esc(m.tr) + '</h1><div class="sub">' + esc(CONT[m.k]) + (m.en && m.en !== m.tr ? ' · ' + esc(m.en) : '') + '</div></div>' + stPill + '</div>';
  h += '<div class="cp-grid">' + (CP.guide ? guideIntro(cc, CP.guide, stPill) : '') + '<div class="cp-map" id="cp-map"><svg class="cm" id="cmap" role="img" aria-label="' + esc(m.tr) + ' haritası"></svg><div class="zc"><button class="ibtn" data-act="czin" aria-label="Yakınlaştır">' + I.plus + '</button><button class="ibtn" data-act="czout" aria-label="Uzaklaştır">' + I.minus + '</button><button class="ibtn" data-act="cfit" aria-label="Haritayı sığdır">' + I.fit + '</button></div><div class="cp-cap" id="cp-cap"></div></div>';
  if (CP.guide) h += '<div class="map-source">NASA Blue Marble · Natural Earth · GeoNames</div>';
  h += '<div class="cp-body">' + journeyLink(cc);
  // durum düğmeleri: tek durum, “Gezdim” açık / kapalı
  h += '<div class="sec" data-edit><div class="acts">' + visBtn(cc) +
    (st === 'p' ? '<button class="btn" data-act="unwish" data-cc="' + cc + '">Plandan çıkar</button>' : st === '' ? '<button class="btn" data-act="wish" data-cc="' + cc + '">İstek listesine ekle</button>' : '') +
    '<button class="btn" data-act="pick" id="b-pick">' + I.pin + 'Haritadan yer ekle</button></div><div id="pickform"></div></div>';
  // bölgeler: ayak bastığım il / eyalet sayısı (kademe yok; bölgesi olmayan ya da henüz yer eklenmemiş ülkede gösterilmez)
  if (st === 'v' && c && c[1] > 1 && c[0] > 0) {
    h += '<div class="sec cov"><div class="sec-h"><h2>Bölgeler</h2></div><div class="cov-t"><b class="num">' + c[0] + '/' + c[1] + '</b><span>bölgeye ayak bastım</span></div><div class="bar"><i style="width:' + Math.round((c[0] / c[1]) * 100) + '%"></i></div></div>';
  }
  // şehirler ve yerler (ziyaretçide boş bölüm gösterilmez)
  if (cities.length || !VISITOR) h += '<div class="sec"><div class="sec-h"><h2>Şehirler</h2><span class="cap num" data-u="şehir">' + cities.length + '</span></div>' + (cities.length ? cities.map((p) => place(p)).join('') : '<p class="sub">Henüz şehir yok.</p>') +
    '<div class="adder" data-edit><label class="field"><span>Şehir ekle</span><input class="inp" id="cp-q" type="search" placeholder="Şehir adı yaz" autocomplete="off"></label><div id="cp-sugg"></div></div></div>';
  if (sights.length || stops.length) {
    h += '<div class="sec"><div class="sec-h"><h2>Yerler</h2><span class="cap num" data-u="yer">' + sights.length + '</span></div>' + sights.map((p) => place(p)).join('') + stops.map((s) => place({ n: s.n, lat: s.lat, lng: s.lng, k: 'c' }, true)).join('') + '</div>';
  }
  // künye
  h += '<div class="sec"><div class="sec-h"><h2>Künye</h2></div><div class="kv">' +
    '<div><span class="cap">Başkent</span><b>' + esc(m.cap || '–') + '</b></div>' +
    '<div><span class="cap">Nüfus</span><b class="num">' + popText(m.pop) + '</b></div>' +
    '<div><span class="cap">Yüzölçümü</span><b class="num">' + (m.ar ? fmt(m.ar) + ' km²' : '–') + '</b></div>' +
    '<div><span class="cap">Para birimi</span><b>' + esc((m.cu || []).map((x) => x[1] + ' (' + x[0] + ')').join(', ') || '–') + '</b></div>' +
    '<div><span class="cap">Diller</span><b>' + esc((m.lg || []).join(', ') || '–') + '</b></div>' +
    '<div><span class="cap">Evden uzaklık</span><b class="num" id="cp-dist">–</b></div></div></div>';
  // not
  if (VISITOR) { if (note) h += '<div class="sec"><div class="sec-h"><h2>Not</h2></div><p class="notev">' + esc(note) + '</p></div>'; }
  else h += '<div class="sec"><div class="sec-h"><h2>Not</h2></div><div data-view>' + (note ? '<p class="notev">' + esc(note) + '</p>' : '<p class="sub">Not yok.</p>') + '</div><div data-edit><label class="field"><span>Bu ülke için notun</span><textarea class="inp" id="cp-note" placeholder="Ne zaman gittin, ne sevdin, bir dahaki sefere ne yaparsın?">' + esc(note) + '</textarea></label></div></div>';
  // fotoğraflar
  if (ph.length || !VISITOR) h += '<div class="sec"><div class="sec-h"><h2>Fotoğraflar</h2><span class="cap num" data-u="fotoğraf">' + ph.length + '</span></div>' + (ph.length ? '<div class="photos">' + ph.map((p) => '<button data-act="photo" data-id="' + esc(p.id) + '" aria-label="Fotoğrafı aç"><img src="' + esc(p.data) + '" alt="' + esc(p.cap || m.tr) + '" loading="lazy"></button>').join('') + '</div>' : '<p class="sub">Bu ülkeye fotoğraf eklenmedi.</p>') + '<div class="acts" data-edit style="margin-top:10px"><button class="btn" data-act="addphoto" data-cc="' + cc + '">' + I.cam + 'Fotoğraf ekle</button></div></div>';
  // komşular
  if ((m.br || []).length) h += '<div class="sec"><div class="sec-h"><h2>Komşular</h2></div><div class="chips nb">' + m.br.filter((b) => M[b]).map((b) => '<button class="chip" data-act="country" data-cc="' + b + '">' + flag(b, 'sm') + esc(M[b].tr) + (status(b) === 'v' ? ' ' + I.check.replace('class="ic"', 'class="ic" style="width:14px;height:14px;color:var(--v3)"') : '') + '</button>').join('') + '</div></div>';
  h += '</div></div>';
  v.innerHTML = h;
  if (CP.guide) {
    showCredit(cc);
    const box = $('#cp-map');
    if (window.ResizeObserver) {
      let w = box.clientWidth, h = box.clientHeight;
      CP.observer = new ResizeObserver(() => {
        if (!box.isConnected || !box.clientWidth || !box.clientHeight || (w === box.clientWidth && h === box.clientHeight)) return;
        w = box.clientWidth; h = box.clientHeight;
        cpMap(cc);
      });
      CP.observer.observe(box);
    }
  }
  v.scrollTop = 0;
  const hm = S.owner.home;
  if (m.ll) { const km = kmBetween({ lat: hm.lat, lng: hm.lng }, { lat: m.ll[0], lng: m.ll[1] }); $('#cp-dist').textContent = cc === hm.cc ? 'Ev burası' : fmt(km) + ' km · ' + fmt(km / 1.852) + ' dmil'; }
  CP.cc = cc; CP.sel = -1; CP.pick = false; CP.tmp = null;
  cpMap(cc);
}

function placeSub(p, planned) {
  const a = [p.kind || (planned ? 'Planda' : ''), p._r || ''].filter(Boolean).map(esc);
  a.push('<span class="mono num">' + dms(p.lat, p.lng) + '</span>');
  return a.join(' · ');
}
async function cpMap(cc) {
  const box = $('#cp-map');
  if (!box) return;
  let ix = null;
  try { ix = await regionIdx(cc); } catch (e) { ix = null; }
  if (ui.cc !== cc || !box.isConnected || !$('#cmap')) return;
  const m = M[cc];
  const r = box.getBoundingClientRect(), w = Math.max(200, Math.round(r.width)), h = Math.max(200, Math.round(r.height));
  const svg = d3.select('#cmap').attr('viewBox', '0 0 ' + w + ' ' + h);
  svg.selectAll('*').remove();
  const own = ix ? ix.fc : WM.featBy && WM.featBy[cc] ? { type: 'FeatureCollection', features: [WM.featBy[cc]] } : null;
  let center = m.ll ? [m.ll[1], m.ll[0]] : [0, 0];
  if (own) center = d3.geoCentroid(own);
  const proj = d3.geoAzimuthalEqualArea().rotate([-center[0], -center[1]]).clipAngle(150);
  if (own && CP.guide) {
    const area = { type: 'FeatureCollection', features: [...own.features,
      {type: 'Feature', geometry: { type: 'MultiPoint', coordinates: CP.guide.map(p => [p.lng,p.lat]) }}] };
    proj.fitExtent([[34, 32], [w - 34, h - 68]], area);
  } else if (own) proj.fitExtent([[22, 22], [w - 22, h - 34]], own);
  else proj.scale(w * 4).translate([w / 2, h / 2]);
  const maxScale = 6371 * 40; // çok küçük adalarda aşırı yakınlaşma olmasın
  if (proj.scale() > maxScale) proj.scale(maxScale).translate([w / 2, h / 2]);
  // en yakın ölçekte bile nokta kadar kalan ülke (Vatikan gibi): görünüm --cm-far verdiyse (ölçek = kutunun kısa kenarı × --cm-far) çevresiyle birlikte gösterilir, yeri halkayla işaretlenir
  const far = own ? cssNum('--cm-far', 0) : 0, ob = far ? d3.geoPath(proj).bounds(own) : null;
  const speck = !!ob && Math.max(ob[1][0] - ob[0][0], ob[1][1] - ob[0][1]) < 12;
  if (speck) proj.scale(far * Math.min(w, h)).translate([w / 2, h / 2]);
  svg.classed('far', speck);
  proj.clipExtent([[-w, -h], [2 * w, 2 * h]]);
  const path = d3.geoPath(proj);
  const g = svg.append('g');
  const relief = CP.guide ? mapRelief(box, proj, w, h) : null;
  if (WM.feats) g.append('g').selectAll('path').data(WM.feats.filter((f) => f.properties.cc !== cc || !ix)).join('path').attr('class', 'ctx').attr('d', path);
  const mine = (D.by[cc] || []);
  const touched = new Set();
  if (ix) for (const p of mine) { const ri = SD.locate(d3, ix, p.lat, p.lng); if (ri >= 0) { touched.add(ri); p._r = ix.list[ri].n; } }
  const planned = new Set();
  const stops = D.stops.filter((s) => s.cc === cc);
  if (ix) for (const s of stops) { const ri = SD.locate(d3, ix, s.lat, s.lng); if (ri >= 0 && !touched.has(ri)) planned.add(ri); }
  let rg = null;
  if (ix) {
    rg = g.append('g').selectAll('path').data(ix.list).join('path').attr('class', (d) => 'rg' + (touched.has(d.i) ? ' on' : planned.has(d.i) ? ' pl' : '')).attr('d', (d) => path(d.f));
  }
  if (CP.guide && own) g.append('path').attr('class','outline').attr('d', path(own));
  const pins = mine.map((p) => ({ id: p.id, n: p.n, lat: p.lat, lng: p.lng, c: p.k === 's' ? 'ps' : 'pc', pr: p.k === 's' ? 5 : 6 }))
    .concat(stops.map((s, i) => ({ id: 's' + i, n: s.n, lat: s.lat, lng: s.lng, c: 'pp', pr: 3 })));
  const xy = (d) => proj([d.lng, d.lat]) || [-99, -99];
  const spot = speck ? g.append('circle').attr('class', 'spot').attr('fill', 'none').attr('cx', w / 2).attr('cy', h / 2) : null;
  const pinG = g.append('g');
  pinG.selectAll('circle').data(pins).join('circle').attr('class', (d) => 'pin ' + d.c).attr('cx', (d) => xy(d)[0]).attr('cy', (d) => xy(d)[1]);
  const lblG = g.append('g').attr('class', 'lbls');
  const labels = pins.map((d) => ({ text: d.n, x: xy(d)[0], y: xy(d)[1], pr: d.pr, anchor: 'start', ok: true, tw: d.n.length * 6.2 + 6, st: d.c === 'pp' ? 'p' : 'v' })).sort((a, b) => b.pr - a.pr);
  lblG.selectAll('text').data(labels).join('text').attr('class', (d) => 'lb city' + (d.st === 'p' ? ' pp' : '')).attr('x', (d) => d.x).attr('y', (d) => d.y).text((d) => d.text).each(function (d) { d.el = this; });
  const tmpG = g.append('g');
  const guideScale = CP.guide ? guidePlot(g, CP.guide, proj, box, w, h, cc) : null;
  CP.t = d3.zoomIdentity;
  const scale = () => {
    const k = CP.t.k;
    pinG.selectAll('circle').attr('r', 4 / k);
    lblG.attr('font-size', 12 / k).attr('stroke-width', 3 / k);
    lblG.selectAll('text').attr('dx', 7 / k);
    tmpG.selectAll('circle').attr('r', 6 / k);
    if (spot) spot.attr('r', 11 / k);
    hatchScale('sd-hatch-c', k);
    declutter(labels, CP.t, w, h);
    if (guideScale) guideScale(CP.t, labels);
    if (relief) relief.transform(CP.t);
  };
  const zoom = d3.zoom().scaleExtent([0.7, 60]).on('zoom', (ev) => { CP.t = ev.transform; g.attr('transform', ev.transform); scale(); });
  if (relief) zoom.on('end.relief', relief.paint);
  svg.call(zoom).property('__zoom', d3.zoomIdentity);
  CP.zoom = zoom; CP.svg = svg; CP.proj = proj; CP.tmpG = tmpG; CP.scale = scale;
  scale();
  const cap = (html) => { const el = $('#cp-cap'); if (el) el.innerHTML = html ? '<span>' + html + '</span>' : ''; };
  if (ix && ix.list.length > 1) cap('<b>' + (CP.guide && !touched.size ? ix.list.length : touched.size + '/' + ix.list.length) + '</b> bölge · bir bölgeye dokun');
  svg.on('click', (ev) => {
    if (CP.pick) {
      const p = d3.pointer(ev, svg.node());
      const ll = proj.invert([(p[0] - CP.t.x) / CP.t.k, (p[1] - CP.t.y) / CP.t.k]);
      if (!ll || !isFinite(ll[0])) return;
      CP.tmp = { lat: +ll[1].toFixed(3), lng: +ll[0].toFixed(3) };
      tmpG.selectAll('circle').data([CP.tmp]).join('circle').attr('class', 'pin pp').attr('cx', (p[0] - CP.t.x) / CP.t.k).attr('cy', (p[1] - CP.t.y) / CP.t.k);
      scale();
      pickForm();
      return;
    }
    const d = d3.select(ev.target).datum();
    if (rg && d && d.f && d.i != null) {
      CP.sel = d.i;
      rg.classed('sel', (x) => x.i === d.i);
      const here = mine.filter((p) => p._r === d.n).map((p) => p.n);
      cap('<b>' + esc(d.n) + '</b>' + (here.length ? ' · ' + esc(here.join(', ')) : ' · henüz gitmedim'));
    } else if (d && d.n && d.lat != null) {
      cap('<b>' + esc(d.n) + '</b> · ' + dms(d.lat, d.lng));
    }
  });
  // bölge adları hesaplandı: listedeki alt satırları tazele
  $$('#v-ulke .pl-i').forEach((row) => {
    const id = row.querySelector('[data-id]'); if (!id) return;
    const p = mine.find((x) => x.id === id.getAttribute('data-id'));
    if (p && p._r) row.querySelector('small').innerHTML = placeSub(p, false);
  });
}
function cpZoom(f) {
  if (!CP.svg || !CP.zoom) return;
  if (f === 0 && CP.guide && CP.clearFocus) CP.clearFocus();
  (reduced() ? CP.svg : CP.svg.transition().duration(250)).call(f === 0 ? CP.zoom.transform : CP.zoom.scaleBy, f === 0 ? d3.zoomIdentity : f);
}

function pickToggle(on) {
  CP.pick = on == null ? !CP.pick : on;
  const box = $('#cp-map'), b = $('#b-pick');
  if (box) box.classList.toggle('picking', CP.pick);
  if (b) b.setAttribute('aria-pressed', String(CP.pick));
  if (!CP.pick) { CP.tmp = null; if (CP.tmpG) CP.tmpG.selectAll('*').remove(); const f = $('#pickform'); if (f) f.innerHTML = ''; }
  else { const f = $('#pickform'); if (f) f.innerHTML = '<p class="sub" style="margin-top:10px">Haritada yerin olduğu noktaya dokun.</p>'; if (!wide()) $('#v-ulke').scrollTop = 0; }
}
function pickForm() {
  const f = $('#pickform');
  if (!f || !CP.tmp) return;
  const old = $('#pk-n') ? $('#pk-n').value : '';
  f.innerHTML = '<div class="adder"><p class="mono num">' + dms(CP.tmp.lat, CP.tmp.lng) + '</p><label class="field"><span>Yerin adı</span><input class="inp" id="pk-n" maxlength="60" placeholder="Örn. Göreme, Ölüdeniz" value="' + esc(old) + '"></label><label class="field"><span>Türü</span><select class="inp" id="pk-k"><option value="c">Şehir, kasaba</option><option value="s">Yer (doğa, tarih, gezi noktası)</option></select></label><div class="acts"><button class="btn mk" data-act="picksave">Ekle</button><button class="btn" data-act="pick">Vazgeç</button></div></div>';
}

/* ülke sayfasında şehir arama */
let CITY = null;
async function citySuggest(cc, q) {
  const box = $('#cp-sugg');
  if (!box) return;
  const k = SD.fold(q);
  if (k.length < 2) { box.innerHTML = ''; return; }
  if (!CITY) { try { CITY = await load('cities'); } catch (e) { box.innerHTML = '<p class="sub">Şehir listesi yüklenemedi. Haritadan yer ekleyebilirsin.</p>'; return; } }
  const have = new Set((D.by[cc] || []).map((p) => SD.fold(p.n)));
  const L = (CITY[cc] || []).filter((c) => SD.fold(c[0] + ' ' + (c[4] || '')).indexOf(k) >= 0 && !have.has(SD.fold(c[0]))).slice(0, 7);
  if ($('#cp-q') && SD.fold($('#cp-q').value) !== k) return;
  box.innerHTML = L.length
    ? '<div class="sugg">' + L.map((c) => '<button data-act="addcity" data-n="' + esc(c[0]) + '" data-lat="' + c[1] + '" data-lng="' + c[2] + '"><span class="gl"></span><b>' + esc(c[0]) + '</b><small class="num">' + (c[3] ? fmt(c[3] * 1000) + ' kişi' : '') + '</small></button>').join('') + '</div>'
    : '<p class="sub">Listede yok. “Haritadan yer ekle” ile istediğin noktayı işaretleyebilirsin.</p>';
}

/* ----- değişiklikler ----- */
function touch(cc) { delete S.cache[cc]; }
function setVisited(cc, on) {
  if (on) { S.countries[cc] = Object.assign({}, S.countries[cc], { s: 'v' }); touch(cc); commit(M[cc].tr + ' gezdiklerine eklendi.'); }
  else {
    const n = (D.by[cc] || []).filter((p) => p.cc === cc).length;
    S.places = S.places.filter((p) => p.cc !== cc);
    delete S.countries[cc]; touch(cc);
    commit(M[cc].tr + ' çıkarıldı' + (n ? ' (' + n + ' yer ile birlikte).' : '.'));
  }
}
/* “Gezdim” kapatılınca ülkeye eklenmiş yerler de silinir: yer varsa önce düğmenin yerinde bir şeritle sorulur.
   Şerit yalnızca sayfada durur (kayıt yok); sayfa yeniden çizilirse vazgeçilmiş sayılır. */
function unvisitAsk(t, cc) {
  const n = (D.by[cc] || []).filter((p) => p.cc === cc).length;
  const box = t && t.parentNode;
  if (!n || !box) { setVisited(cc, false); return; }
  t.outerHTML = '<div class="confirm"><span>' + esc(M[cc].tr) + ' çıkarılırsa eklediğim ' + n + ' yer de silinir.</span><button class="btn sm mk" data-act="unvisit2" data-cc="' + cc + '">Çıkar</button><button class="btn sm" data-act="unvisitno" data-cc="' + cc + '">Vazgeç</button></div>';
  const no = box.querySelector('[data-act=unvisitno]');
  if (no) no.focus({ preventScroll: true });
}
function unvisitKeep(t, cc) {
  const strip = t.closest('.confirm'), box = strip && strip.parentNode;
  if (!strip) return;
  strip.outerHTML = visBtn(cc);
  const b = box.querySelector('.vtog');
  if (b) b.focus({ preventScroll: true });
}
function wishPlan() {
  let pl = S.plans.find((p) => p.id === 'wish');
  if (!pl) { pl = { id: 'wish', title: 'İstek listem', when: '', note: '', ccs: [], stops: [] }; S.plans.push(pl); }
  return pl;
}
function setWish(cc, on) {
  if (on) { const pl = wishPlan(); if (pl.ccs.indexOf(cc) < 0) pl.ccs.push(cc); commit(M[cc].tr + ' istek listesine eklendi.'); }
  else {
    for (const pl of S.plans) { pl.ccs = (pl.ccs || []).filter((c) => c !== cc); pl.stops = (pl.stops || []).filter((s) => s.cc !== cc); }
    S.plans = S.plans.filter((pl) => pl.ccs.length || pl.stops.length || pl.id === 'wish' || pl.title);
    commit(M[cc].tr + ' planlardan çıkarıldı.');
  }
}
function addPlace(cc, n, lat, lng, k) {
  n = String(n || '').trim().slice(0, 60);
  if (!n || !M[cc] || !isFinite(lat) || !isFinite(lng)) return false;
  S.places.push({ id: uid('p'), cc, n, lat: +(+lat).toFixed(3), lng: +(+lng).toFixed(3), k: k === 's' ? 's' : 'c' });
  S.countries[cc] = Object.assign({}, S.countries[cc], { s: 'v' });
  touch(cc);
  commit(n + ' eklendi.');
  return true;
}
function delPlace(id) {
  const p = S.places.find((x) => x.id === id);
  if (!p) return;
  S.places = S.places.filter((x) => x.id !== id);
  touch(p.cc); (p.also || []).forEach(touch);
  commit(p.n + ' silindi.');
}
