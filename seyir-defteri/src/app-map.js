/* ===== dünya haritası ===== */
const WM = { ready: false, t: null, w: 0, h: 0, sel: null, raf: 0 };
/* düz harita (görünümün --wm-flat değişkeni 1 ise): Miller silindirik izdüşümü, kutuplar kırpılır.
   Enlem aralığı Antarktika'yı dışarıda bırakır (Ateş Toprağı ve Grönland'ın kuzeyi içeride kalır). */
const FLAT_LAT = [-57, 83.7];
function millerRaw(l, p) { return [l, 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * p))]; }
millerRaw.invert = (x, y) => [x, 2.5 * Math.atan(Math.exp(0.8 * y)) - 0.625 * Math.PI];
const flatBox = () => ({ type: 'MultiPoint', coordinates: [[-179.999, FLAT_LAT[0]], [179.999, FLAT_LAT[1]], [0, FLAT_LAT[0]], [0, FLAT_LAT[1]]] });
/* şehir ve yer işaretleri dünya görünümünde gizli: bu yakınlıktan sonra ya da "işaretler" düğmesiyle görünür */
const PIN_K = 2.5;
const CITY_LABEL_K = 5;
const CONT_BOX = { EU: [-24, 34, 45, 71.5], AS: [26, -11, 150, 76], AF: [-19, -35.5, 52, 38], NA: [-168, 7, -52, 73], SA: [-82, -56, -34, 13], OC: [110, -48, 180, 2] };

/* etiketleri üst üste bindirmeden göster: önceliğe göre sırayla yerleştir */
function declutter(items, t, w, h) {
  const placed = [];
  for (const it of items) {
    let show = false;
    if (it.ok) {
      const x = it.x * t.k + t.x, y = it.y * t.k + t.y;
      const x0 = it.anchor === 'start' ? x + 5 : x - it.tw / 2, x1 = x0 + it.tw, y0 = y - 7, y1 = y + 7;
      if (x1 > 0 && x0 < w && y1 > 0 && y0 < h) {
        show = true;
        for (const b of placed) if (x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]) { show = false; break; }
        if (show) placed.push([x0 - 2, y0 - 1, x1 + 2, y1 + 1]);
      }
    }
    if (it.el) it.el.style.display = show ? '' : 'none';
  }
}

async function wmInit() {
  const topo = await load('world');
  WM.feats = topojson.feature(topo, topo.objects.c).features;
  WM.featBy = {};
  WM.feats.forEach((f) => { WM.featBy[f.properties.cc] = f; });
  const svg = (WM.svg = d3.select('#wmap'));
  svg.selectAll('*').remove();
  const g = (WM.g = svg.append('g'));
  WM.sphere = g.append('path').attr('class', 'sphere');
  WM.grat = g.append('path').attr('class', 'grat');
  WM.grat2 = g.append('path').attr('class', 'grat sp');
  WM.paths = g.append('g').selectAll('path').data(WM.feats).join('path').attr('data-cc', (d) => d.properties.cc);
  // kıyı çizgisi (yalnızca tek ülkeye ait kenarlar): boyasız ve çizgisiz gelir, “sade” görünüm ince bir çizgi verir
  WM.coast = g.append('path').attr('class', 'coast').attr('fill', 'none').datum(topojson.mesh(topo, topo.objects.c, (a, b) => a === b));
  WM.dotG = g.append('g');
  WM.pinG = g.append('g').attr('class', 'pins');
  WM.lblG = g.append('g');
  WM.t = d3.zoomIdentity;
  WM.zoom = d3.zoom().scaleExtent([1, 45])
    .filter((ev) => {
      if (ev.type === 'touchstart' && ev.touches && ev.touches.length === 1 && WM.t.k <= 1.01 && !$('#mw').classList.contains('full') && !wide()) return false;
      return (!ev.ctrlKey || ev.type === 'wheel') && !ev.button;
    })
    .on('zoom', (ev) => {
      WM.t = ev.transform;
      g.attr('transform', ev.transform);
      if (!WM.raf) WM.raf = requestAnimationFrame(() => { WM.raf = 0; wmScale(); });
    })
    .on('end', () => { wmScale(); wmLabels(); });
  svg.call(WM.zoom);
  svg.on('click', (ev) => {
    const el = ev.target.closest ? ev.target.closest('[data-cc]') : null;
    if (el && el.getAttribute('data-cc') !== 'ZZ') countrySheet(el.getAttribute('data-cc'));
  });
  svg.on('pointermove', (ev) => {
    if (ev.pointerType !== 'mouse' || !WM.proj) return;
    const p = d3.pointer(ev, svg.node());
    const ll = WM.proj.invert([(p[0] - WM.t.x) / WM.t.k, (p[1] - WM.t.y) / WM.t.k]);
    if (ll && isFinite(ll[0]) && Math.abs(ll[1]) <= 90) $('#coord').textContent = dms(ll[1], ll[0]);
  });
  svg.on('pointerleave', wmHomeCoord);
  WM.ready = true;
  wmLayout(true);
  try { new ResizeObserver(() => wmLayout(false)).observe($('#mapbox')); } catch (e) { addEventListener('resize', () => wmLayout(false)); }
}
function wmHomeCoord() { const hm = S.owner.home; $('#coord').textContent = 'EV · ' + hm.n + ' ' + dms(hm.lat, hm.lng); }

function wmLayout(force) {
  if (!WM.ready) return;
  const box = $('#mapbox').getBoundingClientRect();
  const w = Math.round(box.width), h = Math.round(box.height);
  if (w < 50 || h < 50) return;
  if (!force && w === WM.w && Math.abs(h - WM.h) < 2) return;
  let keep = null;
  if (!force && !WM.resetNext && WM.proj && WM.t && WM.t.k > 1.01) {
    const c = WM.proj.invert([(WM.w / 2 - WM.t.x) / WM.t.k, (WM.h / 2 - WM.t.y) / WM.t.k]);
    if (c && isFinite(c[0]) && isFinite(c[1])) keep = { c: c, k: WM.t.k };
  }
  WM.resetNext = false;
  WM.w = w; WM.h = h;
  WM.svg.attr('viewBox', '0 0 ' + w + ' ' + h);
  WM.flat = cssNum('--wm-flat', 0) > 0;
  const pad = WM.flat ? 0 : wide() ? 22 : 8;
  WM.proj = WM.flat
    ? d3.geoProjection(millerRaw).fitExtent([[0, 0], [w, h]], flatBox())
    : d3.geoEqualEarth().fitExtent([[pad, pad], [w - pad, h - pad]], { type: 'Sphere' });
  WM.path = d3.geoPath(WM.proj);
  // düz haritada çerçeve ve enlem-boylam ağı yok
  WM.sphere.attr('d', WM.flat ? null : WM.path({ type: 'Sphere' }));
  WM.grat.attr('d', WM.flat ? null : WM.path(d3.geoGraticule().step([30, 30])()));
  const par = (lat) => ({ type: 'LineString', coordinates: d3.range(-180, 181, 6).map((x) => [x, lat]) });
  WM.grat2.attr('d', WM.flat ? null : [0, 23.44, -23.44, 66.56, -66.56].map((l) => WM.path(par(l))).join(''));
  WM.paths.attr('d', WM.path);
  WM.coast.attr('d', WM.path);
  WM.bb = {};
  WM.feats.forEach((f) => { WM.bb[f.properties.cc] = WM.path.bounds(f); });
  WM.zoom.extent([[0, 0], [w, h]]).translateExtent([[0, 0], [w, h]]);
  WM.svg.call(WM.zoom.transform, d3.zoomIdentity);
  if (keep) { const p = WM.proj(keep.c); WM.svg.call(WM.zoom.scaleTo, keep.k); WM.svg.call(WM.zoom.translateTo, p[0], p[1]); }
  else if ($('#mw').classList.contains('full') && h > w * 1.15) {
    // dik ekranda büyütülmüş harita: evin çevresinden başla
    const hm = S.owner.home, p = WM.proj([hm.lng, hm.lat]), sb = WM.path.bounds(WM.flat ? flatBox() : { type: 'Sphere' });
    WM.svg.call(WM.zoom.scaleTo, Math.min(4, (h * 0.94) / Math.max(1, sb[1][1] - sb[0][1])));
    WM.svg.call(WM.zoom.translateTo, p[0], (sb[0][1] + sb[1][1]) / 2);
  }
  wmMarkers();
  wmHomeCoord();
}

function wmMarkers() {
  if (!WM.ready || !WM.proj) return;
  const P = (lat, lng) => WM.proj([lng, lat]);
  WM.paths.attr('class', (d) => { const cc = d.properties.cc; return 'c ' + (cc === 'ZZ' ? 'zz' : cls(cc)) + (WM.sel === cc ? ' sel' : ''); });
  const tiny = META.filter((m) => m.ll && (m.ti || !m.sh));
  WM.dotG.selectAll('circle').data(tiny, (d) => d.c).join('circle')
    .attr('class', (d) => 'dot ' + cls(d.c)).attr('data-cc', (d) => d.c)
    .attr('cx', (d) => P(d.ll[0], d.ll[1])[0]).attr('cy', (d) => P(d.ll[0], d.ll[1])[1]);
  const hm = S.owner.home;
  const pins = S.places.map((p) => ({ id: p.id, lat: p.lat, lng: p.lng, c: p.k === 's' ? 'ps' : 'pc', n: p.n }))
    .concat(D.stops.map((s, i) => ({ id: 'st' + i, lat: s.lat, lng: s.lng, c: 'pp', n: s.n })))
    .concat([{ id: 'home', lat: hm.lat, lng: hm.lng, c: 'home', n: '' }]);
  WM.pinG.selectAll('circle').data(pins, (d) => d.id).join('circle')
    .attr('class', (d) => 'pin ' + d.c).attr('cx', (d) => P(d.lat, d.lng)[0]).attr('cy', (d) => P(d.lat, d.lng)[1]);
  // etiketler: ülke adları (iskandil sayısı gibi yanında yer adedi) ve şehir adları
  const L = [];
  for (const m of META) {
    const st = status(m.c);
    if (!st || !m.ll) continue;
    const xy = P(m.ll[0], m.ll[1]);
    const n = (D.by[m.c] || []).length;
    const bb = WM.bb[m.c];
    L.push({ kind: 'c', cc: m.c, text: m.tr, snd: st === 'v' && n ? String(n) : '', x: xy[0], y: xy[1], pr: (st === 'v' ? 100 + level(m.c) * 10 : 50) + Math.min(n, 9), bw: bb ? bb[1][0] - bb[0][0] : 0, tiny: !!m.ti || !m.sh, st: st });
  }
  for (const p of pins) { if (!p.n) continue; const xy = P(p.lat, p.lng); L.push({ kind: 'p', text: p.n, x: xy[0], y: xy[1], pr: p.c === 'pp' ? 5 : 10, st: p.c === 'pp' ? 'p' : 'v' }); }
  L.sort((a, b) => b.pr - a.pr);
  WM.lbl = L;
  WM.lblG.selectAll('text').data(L).join('text')
    .attr('class', (d) => 'lb' + (d.kind === 'p' ? ' city' : '') + (d.st === 'p' ? ' pp' : ''))
    .attr('x', (d) => d.x).attr('y', (d) => d.y)
    .each(function (d) { d.el = this; this.textContent = ''; const a = document.createElementNS('http://www.w3.org/2000/svg', 'tspan'); a.textContent = d.text; this.appendChild(a); if (d.snd) { const b = document.createElementNS('http://www.w3.org/2000/svg', 'tspan'); b.setAttribute('class', 'snd'); b.setAttribute('dx', '0.35em'); b.textContent = d.snd; this.appendChild(b); } });
  wmScale();
  wmLabels();
}

function wmScale() {
  if (!WM.ready) return;
  const k = WM.t.k;
  WM.svg.classed('zk3', k >= 3);
  $('#mapbox').classList.toggle('zoomed', k > 1.01); // görünüm için kanca: yakınlaşmış harita bir pencereden görünür
  // gece haritasında işaretler yakınlaşınca ya da düğmeyle görünür; öbür görünümlerde eskisi gibi (telefonda dünya görünümünde gizli)
  WM.pinG.classed('far', !ui.pins && (WM.flat ? k < PIN_K : k < 1.8 && WM.w < 700));
  const pb = $('#b-pins');
  if (pb) pb.setAttribute('aria-pressed', ui.pins ? 'true' : 'false');
  WM.dotG.selectAll('circle').attr('r', (k < 2 ? 2.6 : 3.4) / k);
  const pr = (k < 2.5 ? 1.5 : k < 7 ? 2.2 : 3.2) / k;
  WM.pinG.selectAll('circle').attr('r', (d) => (d.c === 'home' ? pr * 1.5 : pr));
  WM.lblG.attr('font-size', 11.5 / k).attr('stroke-width', 3 / k);
  WM.lblG.selectAll('text.city').attr('dx', 6 / k);
  hatchScale('sd-hatch', k);
}
/* “Planda” taraması (sade görünüm): yakınlaşınca çizgi aralığı ekranda aynı kalsın */
function hatchScale(id, k) { const p = document.getElementById(id); if (p) p.setAttribute('patternTransform', 'rotate(45) scale(' + 1 / k + ')'); }
function wmLabels() {
  if (!WM.ready || !WM.lbl) return;
  const k = WM.t.k, lw = cssNum('--lbw', 1); // --lbw: görünümün ülke adı yazısı taban yazıdan ne kadar geniş
  for (const d of WM.lbl) {
    d.tw = (d.text.length + (d.snd ? d.snd.length + 1 : 0)) * (d.kind === 'p' ? 6 : 6.6 * lw) + 4;
    d.anchor = d.kind === 'p' ? 'start' : 'middle';
    if (d.kind === 'c') d.ok = d.tiny ? k >= 5 : k >= 1.06 && d.bw * k >= d.tw * 0.52;
    else d.ok = k >= CITY_LABEL_K;
  }
  declutter(WM.lbl, WM.t, WM.w, WM.h);
}

function wmZoomBox(x0, y0, x1, y1, maxK) {
  if (!WM.ready) return;
  const w = WM.w, h = WM.h;
  const k = Math.max(1, Math.min(maxK || 60, 0.86 / Math.max((x1 - x0) / w, (y1 - y0) / h, 1e-6)));
  const t = d3.zoomIdentity.translate(w / 2 - (k * (x0 + x1)) / 2, h / 2 - (k * (y0 + y1)) / 2).scale(k);
  (reduced() ? WM.svg : WM.svg.transition().duration(650)).call(WM.zoom.transform, t);
}
function wmZoomCont(key) {
  if (!WM.ready) return;
  if (!key) { (reduced() ? WM.svg : WM.svg.transition().duration(550)).call(WM.zoom.transform, d3.zoomIdentity); return; }
  const b = CONT_BOX[key];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
    const p = WM.proj([b[0] + ((b[2] - b[0]) * i) / 8, b[1] + ((b[3] - b[1]) * j) / 8]);
    x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]);
  }
  wmZoomBox(x0, y0, x1, y1, 30);
}
function wmZoomCountry(cc) {
  if (!WM.ready) return;
  const bb = WM.bb[cc], m = M[cc];
  if (bb && bb[1][0] - bb[0][0] < WM.w * 0.6 && !(m && m.ti)) { wmZoomBox(bb[0][0], bb[0][1], bb[1][0], bb[1][1], 40); return; }
  if (m && m.ll) { const p = WM.proj([m.ll[1], m.ll[0]]); const r = m.ti || !m.sh ? WM.w / 60 : WM.w / 9; wmZoomBox(p[0] - r, p[1] - r, p[0] + r, p[1] + r, 60); }
}
function wmSelect(cc) { WM.sel = cc; if (WM.ready) { WM.paths.classed('sel', (d) => d.properties.cc === cc); WM.svg.classed('picked', !!cc); } }

/* harita sekmesindeki sayılar ve yan liste */
function world() {
  const all = META.length, v = D.visited.length;
  const conts = new Set(D.visited.map((cc) => M[cc].k));
  return { all, v, conts: conts.size };
}
/* sayı bandının dili: sitenin dil seçimi (site localStorage'ta tutar; çerçeve aynı kökendedir). Uygulamanın geri kalanı Türkçedir. */
const BAND = {
  tr: { c: () => 'ülke', s: () => 'şehir', y: () => 'yer', w: 'dünyanın', pct: (n) => '%' + n },
  en: { c: (n) => (n === 1 ? 'country' : 'countries'), s: (n) => (n === 1 ? 'city' : 'cities'), y: (n) => (n === 1 ? 'place' : 'places'), w: 'of the world', pct: (n) => n + '%' },
};
function siteLang() {
  if (!SITE) return 'tr';
  try { const j = JSON.parse(localStorage.getItem('language-storage') || 'null'); const l = j && j.state && j.state.language; if (l === 'tr' || l === 'en') return l; } catch (e) { /* yok */ }
  return document.documentElement.classList.contains('sd-atlas') ? 'tr' : 'en';
}
function renderTally() {
  const cities = S.places.filter((p) => p.k === 'c').length, sights = S.places.length - cities;
  const w = world();
  $('#t-c').textContent = w.v; $('#t-s').textContent = cities; $('#t-y').textContent = sights;
  const pw = pct(w.v, w.all);
  const L = BAND[siteLang()] || BAND.tr;
  $('#tally').setAttribute('lang', L === BAND.en ? 'en' : 'tr');
  $('#t-p').textContent = L.pct(pw);
  $('#t-cl').textContent = L.c(w.v); $('#t-sl').textContent = L.s(cities); $('#t-yl').textContent = L.y(sights); $('#t-pl').textContent = L.w;
  $('#t-sub').innerHTML = 'Dünyadaki ' + w.all + ' ülkenin <b>%' + pw + '</b>’' + iyelik(pw) + ' · 7 kıtanın <b>' + w.conts + '</b>’' + iyelik(w.conts);
  const nm = (S.owner.name || '').trim();
  $('#brand-s').textContent = (nm ? nm + ' · ' : '') + S.owner.home.n + ' ' + dms(S.owner.home.lat, S.owner.home.lng);
  $('#conts').innerHTML = '<button class="chip" data-act="cont" data-k="">Dünya</button>' + Object.keys(CONT_BOX).map((k) => '<button class="chip" data-act="cont" data-k="' + k + '">' + CONT[k] + '</button>').join('');
  const top = D.visited.map((cc) => ({ cc, c: S.cache[cc] || [0, 0, level(cc)], n: (D.by[cc] || []).length }))
    .filter((x) => x.c[1] > 1)
    .sort((a, b) => b.c[0] / b.c[1] - a.c[0] / a.c[1] || b.n - a.n).slice(0, 8);
  $('#extra').innerHTML = top.length
    ? '<h2>En iyi tanıdıklarım</h2><p class="sub" style="margin-bottom:6px">Ayak bastığım bölge (il, eyalet) sayısına göre.</p><div class="rows">' + top.map((x) =>
      '<button class="row" data-act="country" data-cc="' + x.cc + '">' + flag(x.cc) + '<span class="row-m"><span class="row-t">' + esc(M[x.cc].tr) + '</span><span class="row-s">' + esc(LV[level(x.cc)]) + '</span></span><span class="bar"><i style="width:' + Math.round((x.c[0] / x.c[1]) * 100) + '%"></i></span><span class="frac num">' + x.c[0] + '/' + x.c[1] + '</span></button>').join('') + '</div>'
    : VISITOR ? '' : '<p class="empty">Haritaya bir ülkeye dokunarak başla. Gittiğin yerleri eklemek için önce Düzenle’ye bas.</p>';
}

/* haritada bir ülkeye dokununca açılan kart */
function countrySheet(cc) {
  const m = M[cc];
  if (!m) return;
  wmSelect(cc);
  const st = status(cc);
  const L = D.by[cc] || [];
  const c = S.cache[cc];
  const stPill = st === 'v' ? '<span class="pill v">Gittim · ' + esc(LV[level(cc)]) + '</span>' : st === 'p' ? '<span class="pill p">Planda</span>' : '<span class="pill n">Henüz gitmedim</span>';
  const facts = [CONT[m.k], m.cap ? 'Başkent ' + m.cap : '', m.pop ? popText(m.pop) + ' kişi' : ''].filter(Boolean).join(' · ');
  let body = '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">' + stPill + (st === 'v' && c && c[1] > 1 ? '<span class="mono num">' + c[0] + '/' + c[1] + ' bölge</span>' : '') + '</div>';
  body += '<p class="sub">' + esc(facts) + '</p>';
  if (L.length) body += '<div class="chips">' + L.slice(0, 14).map((p) => '<span class="chip">' + esc(p.n) + '</span>').join('') + (L.length > 14 ? '<span class="chip">+' + (L.length - 14) + '</span>' : '') + '</div>';
  const stops = D.stops.filter((s) => s.cc === cc);
  if (stops.length) body += '<div class="chips">' + stops.map((s) => '<span class="chip" style="border-color:var(--mark);color:var(--mark)">' + esc(s.n) + '</span>').join('') + '</div>';
  body += '<div class="acts"><button class="btn pri" data-act="country" data-cc="' + cc + '">Ülke sayfasını aç</button>' + journeyLink(cc) + '</div>';
  body += '<div class="acts" data-edit>' +
    (st === 'v' ? '<button class="btn" data-act="unvisit" data-cc="' + cc + '">Gittiklerimden çıkar</button>' : '<button class="btn mk" data-act="visit" data-cc="' + cc + '">' + I.check + 'Gittim</button>') +
    (st === 'p' ? '<button class="btn" data-act="unwish" data-cc="' + cc + '">Plandan çıkar</button>' : st === '' ? '<button class="btn" data-act="wish" data-cc="' + cc + '">İstek listesine ekle</button>' : '') + '</div>';
  openSheet(flag(cc, 'lg') + ' <span style="vertical-align:middle">' + esc(m.tr) + '</span>', body, () => { ui.sheetCC = null; wmSelect(null); }, 'cs');
  ui.sheetCC = cc;
}
