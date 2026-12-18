/* Seyir Defteri — paylaşılan coğrafi yardımcılar (hem tarayıcıda hem derleme sırasında çalışır) */
var SD = (typeof SD !== 'undefined' && SD) || {};

/* Bir ülkenin bölge topolojisinden hızlı arama dizini kurar. */
SD.regionIndex = function (d3, topojson, topo) {
  var fc = topojson.feature(topo, topo.objects.r);
  var list = fc.features.map(function (f, i) {
    return { i: i, n: (f.properties && f.properties.n) || '', f: f, b: d3.geoBounds(f) };
  });
  return { list: list, fc: fc };
};

SD._inBounds = function (b, lng, lat) {
  var w = b[0][0], s = b[0][1], e = b[1][0], n = b[1][1];
  if (lat < s - 0.3 || lat > n + 0.3) return false;
  if (w <= e) return lng >= w - 0.3 && lng <= e + 0.3;
  return lng >= w - 0.3 || lng <= e + 0.3; // tarih çizgisini aşan bölge
};

SD._eachCoord = function (geom, fn) {
  var polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];
  for (var a = 0; a < polys.length; a++) for (var b = 0; b < polys[a].length; b++) {
    var ring = polys[a][b];
    for (var c = 0; c < ring.length; c++) fn(ring[c]);
  }
};

/* Noktanın düştüğü bölgenin sırasını verir; kıyıda kalan noktalar için en yakın bölgeye bakar. */
SD.locate = function (d3, idx, lat, lng) {
  var p = [lng, lat], i, r;
  for (i = 0; i < idx.list.length; i++) {
    r = idx.list[i];
    if (SD._inBounds(r.b, lng, lat) && d3.geoContains(r.f, p)) return r.i;
  }
  var best = -1, bestD = 0.02; // ~125 km (radyan)
  for (i = 0; i < idx.list.length; i++) {
    r = idx.list[i];
    if (!r.f.geometry) continue;
    SD._eachCoord(r.f.geometry, function (c) {
      var d = d3.geoDistance(p, c);
      if (d < bestD) { bestD = d; best = r.i; }
    });
  }
  return best;
};

/* Tanışıklık düzeyi: 1 Uğradım · 2 Gördüm · 3 Gezdim · 4 Avucumun içi */
SD.autoLevel = function (areaKm2, isHome, touched, total, nPlaces) {
  if (isHome) return 4;
  if (areaKm2 != null && areaKm2 < 2500) return 4;
  var share = total > 0 ? touched / total : 0;
  if (total > 0 && share >= 0.5) return 4;
  if (total > 0 && share >= 0.25) return 3;
  if (nPlaces >= 8) return 3;
  if ((total > 0 && share >= 0.1) || nPlaces >= 3) return 2;
  return 1;
};

SD.fold = function (s) {
  return String(s || '').toLocaleLowerCase('tr')
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
};

/* ----- durum temizliği -----
   Dışarıdan gelen durumu (yedek dosyası) alan alan doğrular ve yeni bir nesne kurar; v1 değilse null döner.
   Şablonlar düzey (lv), kimlik ve ülke kodu alanlarını kaçışsız yazar; o güvenin tek dayanağı burasıdır.
   hasCountry(cc) → ülke biliniyor mu. Bilinmeyen alanlar atılır, hata fırlatılmaz. */
SD._ID = /^[A-Za-z0-9]{1,24}$/;
SD._obj = function (x) { return !!x && typeof x === 'object' && !Array.isArray(x); };
SD._num = function (x, lo, hi) { return typeof x === 'number' && isFinite(x) && x >= lo && x <= hi; };
SD._lv = function (x) { return x === 1 || x === 2 || x === 3 || x === 4; };
SD._r3 = function (x) { var r = +x.toFixed(3); return r === 0 ? 0 : r; }; // -0 → 0
/* Dize değilse '' verir; kırpar, en çok max karakter bırakır (emojiyi ortasından bölmez). */
SD._text = function (x, max) {
  if (typeof x !== 'string') return '';
  x = x.trim();
  if (x.length <= max) return x;
  var c = x.charCodeAt(max - 1);
  return x.slice(0, c >= 0xD800 && c <= 0xDBFF ? max - 1 : max).trim();
};
SD.cleanState = function (raw, hasCountry) {
  try { return SD._clean(raw, hasCountry); } catch (e) { return null; }
};
SD._clean = function (raw, hasCountry) {
  var obj = SD._obj, num = SD._num, text = SD._text, r3 = SD._r3;
  if (typeof hasCountry !== 'function' || !obj(raw) || raw.v !== 1 || !obj(raw.countries) || !Array.isArray(raw.places)) return null;
  // kod önce biçimce sınanır: hasCountry düz bir nesneye baksa bile __proto__, constructor gibi adlar geçemez
  var has = function (cc) { return typeof cc === 'string' && /^[A-Z]{2}$/.test(cc) && !!hasCountry(cc); };
  var codes = function (list, skip) { // geçerli, yinelenmeyen ülke kodları
    var out = [], i;
    if (Array.isArray(list)) for (i = 0; i < list.length; i++) if (list[i] !== skip && has(list[i]) && out.indexOf(list[i]) < 0) out.push(list[i]);
    return out;
  };
  var spot = function (p) { // ad + ülke + koordinat; biri bozuksa null
    if (!obj(p) || !has(p.cc) || !num(p.lat, -90, 90) || !num(p.lng, -180, 180)) return null;
    var n = text(p.n, 60);
    return n ? { n: n, cc: p.cc, lat: r3(p.lat), lng: r3(p.lng) } : null;
  };
  // kimlik geçerliyse ve ilk kez görülüyorsa alınır; sonundaki sayı nextId için izlenir (aşırı büyük sayı yenilenir)
  var max = 0;
  var take = function (id, seen) {
    if (typeof id !== 'string' || !SD._ID.test(id) || seen[id]) return '';
    var m = /\d+$/.exec(id), k = m ? +m[0] : 0;
    if (k >= 1e9) return '';
    if (k > max) max = k;
    seen[id] = 1;
    return id;
  };
  var i, j, c, e, s, x, keys;

  var out = { v: 1 }, o = obj(raw.owner) ? raw.owner : {}, hm = spot(o.home);
  if (num(raw.rev, -Infinity, Infinity)) out.rev = raw.rev;
  if (num(raw.t, -Infinity, Infinity)) out.t = raw.t;
  out.owner = { name: text(o.name, 40), home: hm ? { n: hm.n, cc: hm.cc, lat: o.home.lat, lng: o.home.lng } : { n: 'İstanbul', cc: 'TR', lat: 41.014, lng: 28.95 } };

  var C = {};
  keys = Object.keys(raw.countries);
  for (i = 0; i < keys.length; i++) {
    c = raw.countries[keys[i]];
    if (!has(keys[i]) || !obj(c) || c.s !== 'v') continue;
    e = { s: 'v' };
    if (SD._lv(c.lv)) e.lv = c.lv;
    s = text(c.note, 2000); if (s) e.note = s;
    C[keys[i]] = e;
  }

  var P = [], seenP = Object.create(null);
  for (i = 0; i < raw.places.length; i++) {
    c = raw.places[i]; x = spot(c);
    if (!x) continue;
    e = { id: take(c.id, seenP), cc: x.cc, n: x.n, lat: x.lat, lng: x.lng, k: c.k === 's' ? 's' : 'c' };
    s = text(c.kind, 40); if (s) e.kind = s;
    s = codes(c.also, x.cc); if (s.length) e.also = s;
    P.push(e);
  }

  var L = [], seenL = Object.create(null), plans = Array.isArray(raw.plans) ? raw.plans : [];
  for (i = 0; i < plans.length; i++) {
    c = plans[i];
    if (!obj(c)) continue;
    s = [];
    if (Array.isArray(c.stops)) for (j = 0; j < c.stops.length; j++) { x = spot(c.stops[j]); if (x) s.push(x); }
    L.push({ id: take(c.id, seenL), title: text(c.title, 60), when: typeof c.when === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(c.when) ? c.when : '', note: text(c.note, 600), ccs: codes(c.ccs), stops: s });
  }

  // nextId kullanılan her sayıdan büyük olmalı; kimliği bozuk ya da yinelenen kayıtlar yenisini alır
  var next = num(raw.nextId, 1, 1e9) && Math.floor(raw.nextId) === raw.nextId ? raw.nextId : 1;
  if (next <= max) next = max + 1;
  for (i = 0; i < P.length; i++) if (!P[i].id) P[i].id = 'p' + next++;
  for (i = 0; i < L.length; i++) if (!L[i].id) L[i].id = 'pl' + next++;

  // kapsama önbelleği yalnızca gidilen ülkeler için ve biçimi tamsa kalır (emin olmak isteyen yeniden hesaplar)
  var K = {}, rc = obj(raw.cache) ? raw.cache : {};
  keys = Object.keys(C);
  for (i = 0; i < keys.length; i++) {
    c = rc[keys[i]];
    if (Array.isArray(c) && c.length === 3 && num(c[0], 0, Infinity) && num(c[1], 0, Infinity) && SD._lv(c[2])) K[keys[i]] = [c[0], c[1], c[2]];
  }

  var del = [], seenD = Object.create(null);
  if (Array.isArray(raw.phDel)) for (i = 0; i < raw.phDel.length; i++) {
    x = raw.phDel[i];
    if (typeof x === 'string' && SD._ID.test(x) && !seenD[x]) { seenD[x] = 1; del.push(x); }
  }

  out.countries = C; out.places = P; out.plans = L; out.cache = K; out.nextId = next; out.phDel = del;
  return out;
};

/* Both site views share the original report calculations. Private plans are never needed. */
SD.travelStats = function (S, META, visited, level, kmBetween, CONT_ORDER) {
    var M = Object.create(null);
    META.forEach(function (m) { M[m.c] = m; });
    var vis = visited.map(function (cc) { return M[cc]; });
    var sum = function (L, f) { return L.reduce(function (a, m) { return a + (f(m) || 0); }, 0); };
    var land = META.filter(function (m) { return m.c !== 'AQ'; });
    var o = {};
    o.n = vis.length;
    o.all = META.length;
    o.un = vis.filter(function (m) { return m.un; }).length;
    o.unAll = META.filter(function (m) { return m.un; }).length;
    o.cities = S.places.filter(function (p) { return p.k === 'c'; }).length;
    o.sights = S.places.length - o.cities;
    o.area = sum(vis.filter(function (m) { return m.c !== 'AQ'; }), function (m) { return m.ar; });
    o.areaAll = sum(land, function (m) { return m.ar; });
    o.pop = sum(vis, function (m) { return m.pop; });
    o.popAll = sum(META, function (m) { return m.pop; });
    o.conts = CONT_ORDER.map(function (k) { return ({ k: k, all: META.filter(function (m) { return m.k === k; }).length, v: vis.filter(function (m) { return m.k === k; }).length }); });
    o.lv = [0, 0, 0, 0, 0];
    visited.forEach(function (cc) { o.lv[level(cc)]++; });
    o.cov = visited.map(function (cc) { return ({ cc: cc, c: S.cache[cc] }); }).filter(function (x) { return x.c && x.c[1] > 1; }).sort(function (a, b) { return b.c[0] / b.c[1] - a.c[0] / a.c[1] || b.c[0] - a.c[0]; });
    var P = S.places;
    if (P.length) {
        o.north = P.reduce(function (a, b) { return (b.lat > a.lat ? b : a); });
        o.south = P.reduce(function (a, b) { return (b.lat < a.lat ? b : a); });
        o.east = P.reduce(function (a, b) { return (b.lng > a.lng ? b : a); });
        o.west = P.reduce(function (a, b) { return (b.lng < a.lng ? b : a); });
        var hm_1 = S.owner.home;
        o.far = P.map(function (p) { return ({ p: p, km: kmBetween(hm_1, p) }); }).reduce(function (a, b) { return (b.km > a.km ? b : a); });
        o.span = o.north.lat - o.south.lat;
        o.southern = P.filter(function (p) { return p.lat < 0; }).length;
        o.western = P.filter(function (p) { return p.lng < 0; }).length;
    }
    var lg = {}, cu = {};
    vis.forEach(function (m) { (m.lg || []).forEach(function (l) { lg[l] = (lg[l] || 0) + 1; }); (m.cu || []).forEach(function (c) { cu[c[0]] = cu[c[0]] || { n: c[1], k: 0 }; cu[c[0]].k++; }); });
    o.lg = Object.keys(lg).map(function (l) { return [l, lg[l]]; }).sort(function (a, b) { return b[1] - a[1] || a[0].localeCompare(b[0], 'tr'); });
    o.cu = Object.keys(cu).map(function (c) { return [c, cu[c].n, cu[c].k]; }).sort(function (a, b) { return b[2] - a[2] || a[1].localeCompare(b[1], 'tr'); });
    var ABC = 'ABCÇDEFGHIİJKLMNOÖPRSŞTUÜVYZ'.split('');
    var first = vis.map(function (m) { return m.tr.charAt(0).toLocaleUpperCase('tr'); });
    o.az = ABC.map(function (l) { return [l, first.indexOf(l) >= 0]; });
    var byArea = vis.filter(function (m) { return m.ar; }).sort(function (a, b) { return b.ar - a.ar; });
    o.big = byArea[0];
    o.small = byArea[byArea.length - 1];
    var nb = {};
    vis.forEach(function (m) { return (m.br || []).forEach(function (b) { if (M[b] && visited.indexOf(b) < 0)
        nb[b] = (nb[b] || 0) + 1; }); });
    o.nb = Object.keys(nb).map(function (b) { return [b, nb[b]]; }).sort(function (a, b) { return b[1] - a[1] || M[a[0]].tr.localeCompare(M[b[0]].tr, 'tr'); });
    var hm = S.owner.home;
    o.near = META.filter(function (m) { return m.ll && visited.indexOf(m.c) < 0 && m.un; }).map(function (m) { return [m.c, kmBetween(hm, { lat: m.ll[0], lng: m.ll[1] })]; }).sort(function (a, b) { return a[1] - b[1]; });
    o.next = Math.max(5, Math.ceil((o.n + 1) / 5) * 5);
    return o;
};

/* Sitenin sunucusu (Next.js API) aynı denetimi kullanır; tarayıcıda module tanımsızdır, bu satır bir şey yapmaz. */
if (typeof module === 'object' && module && module.exports) module.exports = SD;
