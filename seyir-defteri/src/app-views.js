/* ===== ülkeler listesi ===== */
function renderList() {
  const v = $('#v-ulkeler');
  const nV = D.visited.length, nP = META.filter((m) => status(m.c) === 'p').length;
  if (!$('#l-q')) {
    v.innerHTML = '<div class="wrap" style="padding-top:0"><div class="lhead"><label class="field"><span>Ülke ara</span><input class="inp" id="l-q" type="search" placeholder="Ülke adı" autocomplete="off"></label><div class="lhead-r" id="l-f"></div></div><div id="l-rows"></div></div>';
    $('#l-q').value = ui.q;
  }
  $('#l-f').innerHTML = [['v', 'Gittiklerim', nV], ['p', 'Planda', nP], ['a', 'Tümü', META.length]].filter((f) => !(NOPLAN && f[0] === 'p')).map((f) => '<button class="chip" data-act="filter" data-f="' + f[0] + '" aria-pressed="' + (ui.filter === f[0]) + '">' + f[1] + ' <span class="num">' + f[2] + '</span></button>').join('') +
    '<select class="inp" id="l-cont" aria-label="Kıta"><option value="">Tüm kıtalar</option>' + CONT_ORDER.map((k) => '<option value="' + k + '"' + (ui.cont === k ? ' selected' : '') + '>' + CONT[k] + '</option>').join('') + '</select>';
  const k = SD.fold(ui.q);
  let L = META.filter((m) => {
    const st = status(m.c);
    if (!k && ui.filter === 'v' && st !== 'v') return false;
    if (!k && ui.filter === 'p' && st !== 'p') return false;
    if (ui.cont && m.k !== ui.cont) return false;
    if (k && SD.fold(m.tr + ' ' + m.en + ' ' + (m.al || '') + ' ' + m.c).indexOf(k) < 0) return false;
    return true;
  });
  if (!k && ui.filter === 'v') L = L.slice().sort((a, b) => (D.by[b.c] || []).length - (D.by[a.c] || []).length || a.tr.localeCompare(b.tr, 'tr'));
  const rows = L.map((m) => {
    const st = status(m.c);
    const sub = st === 'v' ? (countText(m.c) || 'Yer eklenmedi') : st === 'p' ? 'Planda' : CONT[m.k];
    const right = st === 'v' ? pips(level(m.c)) : st === 'p' ? '<span class="pill p">Plan</span>' : '';
    return '<button class="row" data-act="country" data-cc="' + m.c + '">' + flag(m.c) + '<span class="row-m"><span class="row-t">' + esc(m.tr) + '</span><span class="row-s">' + esc(sub) + '</span></span>' + right + I.go + '</button>';
  }).join('');
  $('#l-rows').innerHTML = rows ? '<div class="rows">' + rows + '</div>' : '<p class="empty">' + (k ? '“' + esc(ui.q) + '” için ülke bulunamadı.' : ui.filter === 'p' ? 'Planda ülke yok.' + (VISITOR ? '' : ' Bir ülke sayfasından istek listene ekleyebilirsin.') : 'Bu listede ülke yok.') + '</p>';
}

/* ===== karne ===== */
function stats() {
  const vis = D.visited.map((cc) => M[cc]);
  const sum = (L, f) => L.reduce((a, m) => a + (f(m) || 0), 0);
  const land = META.filter((m) => m.c !== 'AQ');
  const o = {};
  o.n = vis.length; o.all = META.length;
  o.un = vis.filter((m) => m.un).length; o.unAll = META.filter((m) => m.un).length;
  o.cities = S.places.filter((p) => p.k === 'c').length; o.sights = S.places.length - o.cities;
  o.area = sum(vis.filter((m) => m.c !== 'AQ'), (m) => m.ar); o.areaAll = sum(land, (m) => m.ar);
  o.pop = sum(vis, (m) => m.pop); o.popAll = sum(META, (m) => m.pop);
  o.conts = CONT_ORDER.map((k) => ({ k, all: META.filter((m) => m.k === k).length, v: vis.filter((m) => m.k === k).length }));
  o.lv = [0, 0, 0, 0, 0]; D.visited.forEach((cc) => { o.lv[level(cc)]++; });
  o.cov = D.visited.map((cc) => ({ cc, c: S.cache[cc] })).filter((x) => x.c && x.c[1] > 1).sort((a, b) => b.c[0] / b.c[1] - a.c[0] / a.c[1] || b.c[0] - a.c[0]);
  const P = S.places;
  if (P.length) {
    o.north = P.reduce((a, b) => (b.lat > a.lat ? b : a)); o.south = P.reduce((a, b) => (b.lat < a.lat ? b : a));
    o.east = P.reduce((a, b) => (b.lng > a.lng ? b : a)); o.west = P.reduce((a, b) => (b.lng < a.lng ? b : a));
    const hm = S.owner.home;
    o.far = P.map((p) => ({ p, km: kmBetween(hm, p) })).reduce((a, b) => (b.km > a.km ? b : a));
    o.span = o.north.lat - o.south.lat;
    o.southern = P.filter((p) => p.lat < 0).length; o.western = P.filter((p) => p.lng < 0).length;
  }
  const lg = {}, cu = {};
  vis.forEach((m) => { (m.lg || []).forEach((l) => { lg[l] = (lg[l] || 0) + 1; }); (m.cu || []).forEach((c) => { cu[c[0]] = cu[c[0]] || { n: c[1], k: 0 }; cu[c[0]].k++; }); });
  o.lg = Object.keys(lg).map((l) => [l, lg[l]]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'tr'));
  o.cu = Object.keys(cu).map((c) => [c, cu[c].n, cu[c].k]).sort((a, b) => b[2] - a[2] || a[1].localeCompare(b[1], 'tr'));
  const ABC = 'ABCÇDEFGHIİJKLMNOÖPRSŞTUÜVYZ'.split('');
  const first = new Set(vis.map((m) => m.tr.charAt(0).toLocaleUpperCase('tr')));
  o.az = ABC.map((l) => [l, first.has(l)]);
  const byArea = vis.filter((m) => m.ar).sort((a, b) => b.ar - a.ar);
  o.big = byArea[0]; o.small = byArea[byArea.length - 1];
  const nb = {};
  vis.forEach((m) => (m.br || []).forEach((b) => { if (M[b] && status(b) !== 'v') nb[b] = (nb[b] || 0) + 1; }));
  o.nb = Object.keys(nb).map((b) => [b, nb[b]]).sort((a, b) => b[1] - a[1] || M[a[0]].tr.localeCompare(M[b[0]].tr, 'tr'));
  const hm = S.owner.home;
  o.near = META.filter((m) => m.ll && status(m.c) !== 'v' && m.un).map((m) => [m.c, kmBetween(hm, { lat: m.ll[0], lng: m.ll[1] })]).sort((a, b) => a[1] - b[1]);
  o.next = Math.max(5, Math.ceil((o.n + 1) / 5) * 5);
  return o;
}
function renderKarne() {
  const v = $('#v-karne');
  if (!D.visited.length) { v.innerHTML = '<div class="wrap"><p class="empty">' + (VISITOR ? 'Henüz ülke eklenmedi.' : 'Karne, gittiğin ülkeler eklendikçe dolar. Düzenle’ye basıp haritadan ya da Ülkeler listesinden ülke ekle.') + '</p></div>'; return; }
  const o = stats();
  const pl = (p) => '<b>' + esc(p.n) + '</b><small>' + esc(M[p.cc].tr) + ' · <span class="mono num">' + dms(p.lat, p.lng) + '</span></small>';
  let h = '<div class="wrap"><div class="kgrid">';
  h += '<div class="kc"><h2>Özet</h2><div class="tiles">' +
    '<div class="tile"><b class="num">' + o.n + '<small>/ ' + o.all + '</small></b><span>ülke ve bölge</span></div>' +
    '<div class="tile"><b class="num">' + o.un + '<small>/ ' + o.unAll + '</small></b><span>BM üyesi ülke</span></div>' +
    '<div class="tile"><b class="num">' + o.conts.filter((c) => c.v).length + '<small>/ 7</small></b><span>kıta</span></div>' +
    '<div class="tile"><b class="num">' + o.cities + '</b><span>şehir</span></div>' +
    '<div class="tile"><b class="num">' + o.sights + '</b><span>yer</span></div></div></div>';
  h += '<div class="kc h"><h2>Dünyadaki payım</h2><div class="share">' +
    '<div class="share-r"><b class="num">%' + pct(o.n, o.all) + '</b><div>Ülke ve bölgelerin ' + o.n + ' tanesi<div class="bar"><i style="width:' + (o.n / o.all) * 100 + '%"></i></div></div></div>' +
    '<div class="share-r"><b class="num">%' + pct(o.area, o.areaAll) + '</b><div>Gittiğim ülkelerin karalardaki payı<div class="bar"><i style="width:' + (o.area / o.areaAll) * 100 + '%"></i></div></div></div>' +
    '<div class="share-r"><b class="num">%' + pct(o.pop, o.popAll) + '</b><div>Dünya nüfusunun bu ülkelerde yaşayan kısmı<div class="bar"><i style="width:' + (o.pop / o.popAll) * 100 + '%"></i></div></div></div>' +
    '</div><p class="note">Kara payı Antarktika hariç ülke yüzölçümlerinden, nüfus payı Natural Earth tahminlerinden hesaplanır.</p></div>';
  h += '<div class="kc h"><h2>Kıtalar</h2>' + o.conts.map((c) => '<div class="crow"><span>' + CONT[c.k] + '</span><span class="bar"><i style="width:' + (c.all ? (c.v / c.all) * 100 : 0) + '%"></i></span><span class="frac num">' + c.v + '/' + c.all + '</span></div>').join('') + '</div>';
  h += '<div class="kc h"><h2>Tanışıklık</h2><div class="lvbar">' + [1, 2, 3, 4].map((i) => (o.lv[i] ? '<i style="flex:' + o.lv[i] + '"></i>' : '<i style="flex:0;min-width:0"></i>')).join('') + '</div><div class="lvkey">' + [1, 2, 3, 4].map((i) => '<span><i style="background:var(--v' + i + ')"></i>' + LV[i] + ' <b class="num">' + o.lv[i] + '</b></span>').join('') + '</div>' +
    '<div class="rows">' + o.cov.slice(0, 7).map((x) => '<button class="row" data-act="country" data-cc="' + x.cc + '">' + flag(x.cc) + '<span class="row-m"><span class="row-t">' + esc(M[x.cc].tr) + '</span></span><span class="bar"><i style="width:' + Math.round((x.c[0] / x.c[1]) * 100) + '%"></i></span><span class="frac num">' + x.c[0] + '/' + x.c[1] + '</span></button>').join('') + '</div>' +
    '<p class="note">Düzey, ayak bastığım bölgelerin (il, eyalet) oranından çıkar' + (VISITOR ? '.' : '; ülke sayfasından elle değiştirilebilir.') + '</p></div>';
  if (o.north) {
    h += '<div class="kc h"><h2>Uç noktalar</h2><div class="ext">' +
      '<div><span class="cap">En kuzey</span>' + pl(o.north) + '</div><div><span class="cap">En güney</span>' + pl(o.south) + '</div>' +
      '<div><span class="cap">En doğu</span>' + pl(o.east) + '</div><div><span class="cap">En batı</span>' + pl(o.west) + '</div></div>' +
      '<p class="lead" style="margin-top:16px">Evden en uzak nokta <b>' + esc(o.far.p.n) + '</b>: kuş uçuşu <b class="num">' + fmt(o.far.km) + ' km</b> (<span class="num">' + fmt(o.far.km / 1.852) + '</span> deniz mili).</p>' +
      '<p class="note">Kuzeyden güneye ' + Math.round(o.span) + '° enlem açıklığı · ' + o.southern + ' yer Güney Yarımküre’de, ' + o.western + ' yer Batı Yarımküre’de.</p></div>';
  }
  h += '<div class="kc h"><h2>Diller ve paralar</h2><p class="lead">Gittiğim ülkelerde <b class="num">' + o.lg.length + '</b> resmî dil konuşuluyor, <b class="num">' + o.cu.length + '</b> ayrı para birimi kullanılıyor.</p>' +
    '<div class="chips" style="margin-bottom:10px">' + o.lg.slice(0, 14).map((l) => '<span class="chip">' + esc(l[0]) + ' <span class="num sub">' + l[1] + '</span></span>').join('') + (o.lg.length > 14 ? '<span class="chip">+' + (o.lg.length - 14) + '</span>' : '') + '</div>' +
    '<div class="chips">' + o.cu.slice(0, 12).map((c) => '<span class="chip">' + esc(c[1]) + ' <span class="mono">' + esc(c[0]) + '</span></span>').join('') + (o.cu.length > 12 ? '<span class="chip">+' + (o.cu.length - 12) + '</span>' : '') + '</div></div>';
  const miss = o.az.filter((x) => !x[1]).map((x) => x[0]);
  h += '<div class="kc h"><h2>A’dan Z’ye</h2><p class="lead">Ülke adlarının baş harfleriyle alfabenin <b class="num">' + o.az.filter((x) => x[1]).length + '/29</b> harfini tuttum.</p><div class="az">' + o.az.map((x) => '<span class="' + (x[1] ? 'on' : '') + '">' + x[0] + '</span>').join('') + '</div>' + (miss.length ? '<p class="note">Eksik harfler: ' + miss.join(', ') + '. Türkçede Ğ ile başlayan ülke yok.</p>' : '') + '</div>';
  if (o.big && o.small && o.big !== o.small) h += '<div class="kc h"><h2>En büyük, en küçük</h2><div class="ext"><div><span class="cap">En büyük</span><b>' + esc(o.big.tr) + '</b><small class="num">' + fmt(o.big.ar) + ' km²</small></div><div><span class="cap">En küçük</span><b>' + esc(o.small.tr) + '</b><small class="num">' + nf.format(o.small.ar) + ' km²</small></div></div><p class="note">Aradaki fark yaklaşık ' + fmt(o.big.ar / Math.max(o.small.ar, 0.44)) + ' kat.</p></div>';
  h += '<div class="kc h"><h2>Sıradaki eşik</h2><div class="ms"><b class="num">' + (o.next - o.n) + '</b><p>ülke sonra <b>' + o.next + '</b> olur. Dünyadaki payım o zaman %' + pct(o.next, o.all) + ' olur.</p></div><div class="bar" style="height:10px;margin-top:14px"><i style="width:' + (o.n / o.next) * 100 + '%"></i></div></div>';
  if (o.nb.length) h += '<div class="kc"><h2>Kapı komşuları</h2><p class="lead">Gittiğim ülkelere sınırı olup henüz gitmediğim <b class="num">' + o.nb.length + '</b> ülke var.</p><div class="chips nb">' + o.nb.slice(0, 24).map((b) => '<button class="chip" data-act="country" data-cc="' + b[0] + '">' + flag(b[0], 'sm') + esc(M[b[0]].tr) + (b[1] > 1 ? ' <span class="num sub">×' + b[1] + '</span>' : '') + '</button>').join('') + '</div><p class="note">×2 ve üstü, gittiğim kaç ülkeye komşu olduğunu gösterir.</p></div>';
  h += '</div></div>';
  v.innerHTML = h;
}

/* ===== planlar ===== */
function planCard(pl) {
  const ccs = Array.from(new Set((pl.ccs || []).concat((pl.stops || []).map((s) => s.cc)))).filter((c) => M[c]);
  let h = '<article class="plan"><span class="plan-w">' + esc(whenText(pl.when)) + '</span><h3>' + esc(pl.title || 'Adsız plan') + '</h3>';
  if (ccs.length) h += '<div class="chips">' + ccs.map((c) => '<button class="chip" data-act="country" data-cc="' + c + '">' + flag(c, 'sm') + esc(M[c].tr) + '</button>').join('') + '</div>';
  if ((pl.stops || []).length) h += '<p><span class="cap">Duraklar</span><br>' + pl.stops.map((s) => esc(s.n)).join(' → ') + '</p>';
  if (pl.note) h += '<p class="notev">' + esc(pl.note) + '</p>';
  if (!ccs.length && !pl.note) h += '<p class="sub">Bu listeye henüz ülke eklenmedi.</p>';
  if (ui.confirm === pl.id) h += '<div class="confirm"><span>Plan silinsin mi?</span><button class="btn sm mk" data-act="plandel2" data-id="' + esc(pl.id) + '">Sil</button><button class="btn sm" data-act="plancancel">Vazgeç</button></div>';
  else if (ui.confirm === 'done:' + pl.id) h += '<div class="confirm"><span>Ülkeler ve duraklar gittiklerine eklenir, plan kapanır.</span><button class="btn sm mk" data-act="plandone2" data-id="' + esc(pl.id) + '">Tamam, gittim</button><button class="btn sm" data-act="plancancel">Vazgeç</button></div>';
  else h += '<div class="plan-a" data-edit>' + (ccs.length ? '<button class="btn sm mk" data-act="plandone" data-id="' + esc(pl.id) + '">' + I.check + 'Gittim</button>' : '') + '<button class="btn sm" data-act="planedit" data-id="' + esc(pl.id) + '">Düzenle</button><button class="btn sm" data-act="plandel" data-id="' + esc(pl.id) + '">Sil</button></div>';
  return h + '</article>';
}
function renderPlans() {
  const v = $('#v-planlar');
  const L = S.plans.slice().sort((a, b) => (a.when ? 0 : 1) - (b.when ? 0 : 1) || String(a.when).localeCompare(String(b.when)));
  const o = stats();
  const idea = (cc, sub) => '<div class="row"><button class="row" style="border:0;padding:0;flex:1" data-act="country" data-cc="' + cc + '">' + flag(cc) + '<span class="row-m"><span class="row-t">' + esc(M[cc].tr) + '</span><span class="row-s">' + esc(sub) + '</span></span></button>' + (status(cc) === 'p' ? '<span class="pill p">Plan</span>' : '<button class="btn sm" data-edit data-act="wish" data-cc="' + cc + '">' + I.plus + 'İstek</button>') + '</div>';
  let h = '<div class="wrap"><div class="sec-t" style="margin-top:0"><h2>Planlarım</h2><span class="cap num" data-u="plan">' + L.length + '</span></div>';
  h += L.length ? '<div class="plans">' + L.map(planCard).join('') + '</div>' : '<p class="empty">' + (VISITOR ? 'Plan yok.' : 'Henüz plan yok. Gitmek istediğin yerleri burada toplarsın; gidince tek dokunuşla haritana geçer.') + '</p>';
  h += '<div class="acts" data-edit style="margin-top:14px"><button class="btn mk" data-act="plannew">' + I.plus + 'Yeni plan</button></div>';
  h += '<div class="sec-t"><h2>Fikirler</h2></div><div class="ideas"><div><p class="cap" style="margin:6px 0">Gittiğim ülkelerin komşuları</p><div class="rows">' + (o.nb.slice(0, 6).map((b) => idea(b[0], b[1] > 1 ? 'Gittiğim ' + b[1] + ' ülkeye komşu' : 'Gittiğim bir ülkeye komşu')).join('') || '<p class="sub">Öneri çıkmadı.</p>') + '</div></div>' +
    '<div><p class="cap" style="margin:6px 0">' + esc(S.owner.home.n) + '’a en yakın gidilmemiş ülkeler</p><div class="rows">' + o.near.slice(0, 6).map((b) => idea(b[0], fmt(b[1]) + ' km · ' + fmt(b[1] / 1.852) + ' deniz mili')).join('') + '</div></div></div></div>';
  v.innerHTML = h;
}
function planForm(pl) {
  const d = ui.draft || (ui.draft = pl ? JSON.parse(JSON.stringify(pl)) : { id: '', title: '', when: '', note: '', ccs: [], stops: [] });
  const body = '<label class="field"><span>Planın adı</span><input class="inp" id="pf-title" maxlength="60" placeholder="Örn. Balkan turu" value="' + esc(d.title) + '"></label>' +
    '<label class="field"><span>Ne zaman (boş bırakırsan “bir gün”)</span><input class="inp" id="pf-when" type="month" value="' + esc(d.when) + '"></label>' +
    '<div class="field"><span>Ülkeler ve duraklar</span><div class="chips" id="pf-chips"></div></div>' +
    '<label class="field"><span>Ülke ya da şehir ekle</span><input class="inp" id="pf-q" type="search" placeholder="Ülke ya da şehir adı yaz" autocomplete="off"></label><div id="pf-sugg"></div>' +
    '<label class="field"><span>Not</span><textarea class="inp" id="pf-note" maxlength="600">' + esc(d.note) + '</textarea></label>' +
    '<div class="acts"><button class="btn mk" data-act="plansave">Kaydet</button><button class="btn" data-act="close">Vazgeç</button></div>';
  openSheet(pl || d.id ? 'Planı düzenle' : 'Yeni plan', body, () => { ui.draft = null; });
  planChips();
}
function planChips() {
  const d = ui.draft, el = $('#pf-chips');
  if (!d || !el) return;
  el.innerHTML = (d.ccs.map((c, i) => (M[c] ? '<span class="chip">' + flag(c, 'sm') + esc(M[c].tr) + '<button class="x" data-act="pf-rc" data-i="' + i + '" aria-label="' + esc(M[c].tr) + ' çıkar">' + I.x + '</button></span>' : '')).join('') +
    d.stops.map((s, i) => '<span class="chip" style="border-color:var(--mark)">' + esc(s.n) + '<button class="x" data-act="pf-rs" data-i="' + i + '" aria-label="' + esc(s.n) + ' çıkar">' + I.x + '</button></span>').join('')) || '<span class="sub">Henüz eklenmedi.</span>';
}

/* ortak arama: ülkeler + şehirler */
let CIDX = null;
async function searchAll(q, limit) {
  const k = SD.fold(q);
  const out = { c: [], p: [] };
  if (k.length < 2) return out;
  out.c = META.filter((m) => SD.fold(m.tr + ' ' + m.en + ' ' + (m.al || '')).indexOf(k) >= 0).sort((a, b) => (SD.fold(a.tr).indexOf(k) === 0 ? 0 : 1) - (SD.fold(b.tr).indexOf(k) === 0 ? 0 : 1)).slice(0, 5);
  try {
    if (!CITY) CITY = await load('cities');
    if (!CIDX) { CIDX = []; Object.keys(CITY).forEach((cc) => CITY[cc].forEach((c) => CIDX.push([SD.fold(c[0] + (c[4] ? ' ' + c[4] : '')), c, cc]))); }
    const hits = [];
    for (const r of CIDX) { const i = r[0].indexOf(k); if (i >= 0) { hits.push([i === 0 ? 0 : 1, -r[1][3], r]); if (hits.length > 400) break; } }
    hits.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    out.p = hits.slice(0, limit || 8).map((x) => ({ n: x[2][1][0], lat: x[2][1][1], lng: x[2][1][2], cc: x[2][2] }));
  } catch (e) { out.err = true; }
  return out;
}
async function planSuggest(q) {
  const box = $('#pf-sugg');
  if (!box) return;
  const r = await searchAll(q, 6);
  if (!$('#pf-q') || $('#pf-q').value !== q) return;
  box.innerHTML = r.c.length || r.p.length ? '<div class="sugg">' + r.c.map((m) => '<button data-act="pf-ac" data-cc="' + m.c + '">' + flag(m.c) + '<b>' + esc(m.tr) + '</b><small>ülke</small></button>').join('') + r.p.map((p) => '<button data-act="pf-as" data-n="' + esc(p.n) + '" data-cc="' + p.cc + '" data-lat="' + p.lat + '" data-lng="' + p.lng + '"><span class="gl p"></span><b>' + esc(p.n) + '</b><small>' + esc(M[p.cc].tr) + '</small></button>').join('') + '</div>' : (SD.fold(q).length >= 2 ? '<p class="sub">Sonuç yok.</p>' : '');
}
function planDone(id) {
  const pl = S.plans.find((p) => p.id === id);
  if (!pl) return;
  const ccs = new Set((pl.ccs || []).concat((pl.stops || []).map((s) => s.cc)));
  ccs.forEach((cc) => { if (M[cc]) { S.countries[cc] = Object.assign({}, S.countries[cc], { s: 'v' }); touch(cc); } });
  (pl.stops || []).forEach((s) => { if (M[s.cc] && !S.places.some((p) => p.cc === s.cc && SD.fold(p.n) === SD.fold(s.n))) S.places.push({ id: uid('p'), cc: s.cc, n: s.n, lat: s.lat, lng: s.lng, k: 'c' }); });
  S.plans = S.plans.filter((p) => p.id !== id);
  ui.confirm = null;
  commit('Hayırlı olsun. ' + (pl.title || 'Plan') + ' gittiklerine eklendi.');
}

/* ===== albüm ===== */
function renderAlbum() {
  const v = $('#v-album');
  const L = PH.list.slice().reverse();
  let h = '<div class="wrap"><div class="sec-t" style="margin-top:0"><h2>Albüm</h2><span class="cap num">' + L.length + ' fotoğraf</span></div>';
  h += L.length ? '<div class="photos">' + L.map((p) => '<button data-act="photo" data-id="' + esc(p.id) + '" aria-label="Fotoğrafı aç"><img src="' + esc(p.data) + '" alt="' + esc(p.cap || (M[p.cc] ? M[p.cc].tr : '')) + '" loading="lazy"><span class="tag">' + (M[p.cc] ? flag(p.cc, 'sm') : '') + '</span></button>').join('') + '</div>'
    : '<p class="empty">' + (VISITOR ? 'Albümde fotoğraf yok.' : 'Albüm boş. Gezilerinden fotoğraf eklediğinde burada ve ilgili ülke sayfasında görünür. Fotoğraflar bu cihazda saklanır; ' + (SITE ? 'yayınlanınca herkes görür.' : '“Siteyi verimle indir” dediğinde site dosyasına gömülür.')) + '</p>';
  h += '<div class="acts" data-edit style="margin-top:14px"><button class="btn mk" data-act="addphoto">' + I.cam + 'Fotoğraf ekle</button></div>';
  if (!VISITOR) h += '<p class="note sub" data-view style="margin-top:14px">Fotoğraf eklemek için önce Düzenle’ye bas.</p>';
  h += '</div>';
  v.innerHTML = h;
}
let photoCC = null;
function photoPicker(cc) {
  if (cc) { photoCC = cc; $('#f-photo').click(); return; }
  const opts = D.visited.map((c) => M[c]).sort((a, b) => a.tr.localeCompare(b.tr, 'tr'));
  openSheet('Fotoğraf ekle', '<label class="field"><span>Hangi ülkede çekildi?</span><select class="inp" id="ph-cc">' + opts.map((m) => '<option value="' + m.c + '">' + esc(m.tr) + '</option>').join('') + '</select></label><div class="acts"><button class="btn mk" data-act="photogo">' + I.cam + 'Fotoğraf seç</button></div><p class="sub">Fotoğraflar küçültülüp bu cihazda saklanır.</p>');
}
async function photosAdd(files) {
  const cc = photoCC;
  if (!cc || !files || !files.length) return;
  let ok = 0;
  for (const f of Array.from(files).slice(0, 24)) {
    try { const s = await shrink(f); await photoPut({ id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), cc, cap: '', t: Date.now(), w: s.w, h: s.h, data: s.data }); ok++; } catch (e) { /* bu dosya atlandı */ }
  }
  closeSheet(true);
  refresh();
  toast(ok ? ok + ' fotoğraf eklendi.' : 'Fotoğraf okunamadı.');
}
function lightbox(id) {
  const L = ui.tab === 'album' && !ui.cc ? PH.list.slice().reverse() : PH.list.filter((p) => p.cc === ui.cc);
  const at = Math.max(0, L.findIndex((p) => p.id === id));
  const el = document.createElement('div');
  el.className = 'lightbox'; el.id = 'lightbox';
  el.innerHTML = '<div class="lb-top"><span class="cap" id="lb-cap"></span><button class="ibtn" data-act="lbprev" aria-label="Önceki">' + I.back + '</button><button class="ibtn" data-act="lbnext" aria-label="Sonraki">' + I.go + '</button><button class="ibtn" data-edit data-act="photodel" aria-label="Fotoğrafı sil">' + I.trash + '</button><button class="ibtn" data-act="lbclose" aria-label="Kapat">' + I.x + '</button></div><div class="lb-scr" id="lb-scr">' +
    L.map((p) => '<figure data-id="' + esc(p.id) + '"><img src="' + esc(p.data) + '" alt="' + esc(p.cap || '') + '">' + (p.cap ? '<figcaption>' + esc(p.cap) + '</figcaption>' : '') + '</figure>').join('') + '</div>';
  $('#app').appendChild(el);
  const scr = $('#lb-scr');
  const cur = () => Math.round(scr.scrollLeft / Math.max(1, scr.clientWidth));
  const cap = () => { const p = L[cur()]; if (p) $('#lb-cap').textContent = (M[p.cc] ? M[p.cc].tr : '') + ' · ' + (cur() + 1) + '/' + L.length; };
  scr.scrollLeft = at * scr.clientWidth;
  scr.addEventListener('scroll', cap, { passive: true });
  cap();
  el._go = (d) => { const f = scr.children[Math.min(L.length - 1, Math.max(0, cur() + d))]; if (f) f.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); };
  el._cur = () => L[cur()];
}

/* ===== ekle penceresi ===== */
function addSheet() {
  openSheet('Deftere ekle', '<label class="field"><span>Ülke ya da şehir ara</span><input class="inp" id="add-q" type="search" placeholder="Örn. Viyana, Fas, Tokyo" autocomplete="off"></label><div id="add-r"><p class="sub">Şehri eklediğinde ülkesi de gittiklerine geçer. Listede olmayan küçük yerleri ülke sayfasındaki “Haritadan yer ekle” ile işaretleyebilirsin.</p></div>');
  setTimeout(() => { const i = $('#add-q'); if (i) i.focus(); }, 60);
}
async function addSearch(q) {
  const box = $('#add-r');
  if (!box) return;
  const r = await searchAll(q, 10);
  if (!$('#add-q') || $('#add-q').value !== q) return;
  if (SD.fold(q).length < 2) { box.innerHTML = ''; return; }
  const row = (inner, btns) => '<div class="row">' + inner + btns + '</div>';
  box.innerHTML = (r.c.length ? '<p class="cap">Ülkeler</p><div class="rows">' + r.c.map((m) => row(flag(m.c) + '<span class="row-m"><span class="row-t">' + esc(m.tr) + '</span><span class="row-s">' + (status(m.c) === 'v' ? 'Gittiklerinde' : CONT[m.k]) + '</span></span>', status(m.c) === 'v' ? '<button class="btn sm" data-act="country" data-cc="' + m.c + '">Aç</button>' : '<button class="btn sm mk" data-act="visit" data-cc="' + m.c + '">Gittim</button><button class="btn sm" data-act="wish" data-cc="' + m.c + '">İstek</button>')).join('') + '</div>' : '') +
    (r.p.length ? '<p class="cap" style="margin-top:10px">Şehirler</p><div class="rows">' + r.p.map((p) => { const have = (D.by[p.cc] || []).some((x) => SD.fold(x.n) === SD.fold(p.n)); return row('<span class="gl" style="width:10px;height:10px;border-radius:50%;background:var(--ink);flex:none"></span><span class="row-m"><span class="row-t">' + esc(p.n) + '</span><span class="row-s">' + esc(M[p.cc].tr) + '</span></span>', have ? '<span class="pill v">Var</span>' : '<button class="btn sm mk" data-act="addcity" data-cc="' + p.cc + '" data-n="' + esc(p.n) + '" data-lat="' + p.lat + '" data-lng="' + p.lng + '">Gittim</button>'); }).join('') + '</div>' : '') || '<p class="sub">' + (r.err ? 'Şehir listesi yüklenemedi; ülke adıyla arayabilirsin.' : 'Sonuç yok. Başka bir yazımla dene.') + '</p>';
}

/* ===== hakkında (ziyaretçi), ayarlar ve veri (sahibi) ===== */
const CREDITS = 'Harita: Natural Earth (kamu malı). Şehirler: GeoNames (CC BY 4.0). Ülke bilgileri: mledoze/countries (ODbL). Bayraklar: country-flag-icons (MIT). Çizim: D3 ve TopoJSON.';
function aboutSheet() {
  openSheet('Seyir Defteri hakkında',
    '<p>Gittiğim ülkeler, şehirler ve yerler. Haritada bir ülkeye dokun; ayrıntısı açılır.</p>' +
    '<p>Ton koyulaştıkça ülkeyi daha iyi tanıyorum: Uğradım, Gördüm, Gezdim, Avucumun içi. Düzey, ayak bastığım bölgelerin (il, eyalet) oranından çıkar.</p>' +
    '<p class="credits">' + CREDITS + '</p>');
}
function settingsSheet() {
  const o = S.owner;
  openSheet('Ayarlar ve veri',
    '<label class="field"><span>Defterin sahibi</span><input class="inp" id="set-name" maxlength="40" value="' + esc(o.name || '') + '" placeholder="Adın"></label>' +
    '<label class="field"><span>Ev (uzaklıklar buradan ölçülür)</span><input class="inp" id="set-home" type="search" autocomplete="off" value="' + esc(o.home.n) + '" placeholder="Şehir ara"></label><div id="set-sugg"></div>' +
    '<div class="field"><span>Yedek</span><div class="acts"><button class="btn" data-act="export">Yedeği indir</button><button class="btn" data-act="import">Yedekten yükle</button></div><p class="sub">Yedek dosyası ülkeleri, yerleri, planları, notları ve fotoğrafları içerir.</p></div>' +
    (SITE
      ? '<div class="field"><span>Sitede yayınla</span><div class="acts"><button class="btn pri" data-act="export">Yedeği indir</button></div><p class="sub">Burada yaptığın değişiklikler yalnızca bu tarayıcıda durur; ziyaretçiler son yayınlanan hâli görür. Yayınlamak için yedeği indir; bu dosya siteye işlenince herkes yeni hâli görür.</p></div>'
      : '<div class="field"><span>Kendi siten için</span><div class="acts"><button class="btn pri" data-act="bake">Siteyi verimle indir</button></div><p class="sub">Güncel verin ve fotoğrafların içine gömülmüş tek bir index.html dosyası iner. Onu sitene yüklediğinde herkes son hâlini görür. Bu cihazda yaptığın değişiklikler yalnızca bu tarayıcıda kalır; siteye yansıması için dosyayı yeniden yüklemen gerekir.</p></div>') +
    '<div class="field"><span>Sıfırla</span><div class="acts">' + (ui.confirm === 'reset' ? '<div class="confirm"><span>Bu cihazdaki değişiklikler, eklenen fotoğraflar da silinir.</span><button class="btn sm mk" data-act="reset2">Sıfırla</button><button class="btn sm" data-act="settings">Vazgeç</button></div>' : '<button class="btn" data-act="reset">' + (SITE ? 'Yayındaki hâle dön' : 'Başlangıç verisine dön') + '</button>') + '</div></div>' +
    '<p class="credits">' + CREDITS + '</p>');
}
async function homeSuggest(q) {
  const box = $('#set-sugg');
  if (!box) return;
  const r = await searchAll(q, 6);
  if (!$('#set-home') || $('#set-home').value !== q) return;
  box.innerHTML = r.p.length ? '<div class="sugg">' + r.p.map((p) => '<button data-act="sethome" data-n="' + esc(p.n) + '" data-cc="' + p.cc + '" data-lat="' + p.lat + '" data-lng="' + p.lng + '"><span class="gl"></span><b>' + esc(p.n) + '</b><small>' + esc(M[p.cc].tr) + '</small></button>').join('') + '</div>' : '';
}
function exportJSON() {
  const d = new Date();
  const name = 'seyir-defteri-yedek-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
  saveFile(name, JSON.stringify({ app: 'seyir-defteri', v: 1, state: S, photos: PH.list }));
}
/* yedek dışarıdan gelen bir dosyadır: durum SD.cleanState ile süzülür, fotoğraflar tek tek denetlenir */
const PH_OK = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const ID_OK = /^[A-Za-z0-9]{1,24}$/;
function importJSON(file) {
  const fr = new FileReader();
  fr.onload = async () => {
    try {
      const d = JSON.parse(fr.result);
      const st = d && d.app === 'seyir-defteri' ? SD.cleanState(d.state, (cc) => typeof cc === 'string' && !!M[cc]) : null;
      if (!st) throw new Error('biçim');
      // fotoğraf: gömülü görüntüyse (data:) alınır; yayındaki bir fotoğrafın kaydıysa o fotoğraf yerinde kalır; gerisi atlanır
      const pub = new Set(SEED_PHOTOS.map((p) => p.id)), keep = new Set(), seen = new Set(), own = [];
      const num = (v) => (typeof v === 'number' && isFinite(v) ? v : 0);
      for (const p of Array.isArray(d.photos) ? d.photos : []) {
        if (!p || typeof p.id !== 'string' || !ID_OK.test(p.id) || seen.has(p.id)) continue;
        if (typeof p.data === 'string' && PH_OK.test(p.data)) { seen.add(p.id); own.push({ id: p.id, cc: typeof p.cc === 'string' && M[p.cc] ? p.cc : '', cap: typeof p.cap === 'string' ? p.cap.slice(0, 200) : '', t: num(p.t), w: num(p.w), h: num(p.h), data: p.data }); }
        else if (pub.has(p.id)) { seen.add(p.id); keep.add(p.id); }
      }
      S = st;
      S.cache = {}; S.phDel = SEED_PHOTOS.map((p) => p.id).filter((id) => !keep.has(id));
      await photosReplace(own);
      closeSheet(true);
      commit('Yedek yüklendi.');
    } catch (e) { toast('Bu dosya bir Seyir Defteri yedeği değil.'); }
  };
  fr.readAsText(file);
}
async function bake() {
  toast('Site dosyası hazırlanıyor…');
  try {
    const doc = document.documentElement.cloneNode(true);
    doc.removeAttribute('data-theme'); doc.removeAttribute('class'); doc.removeAttribute('style');
    ['head', 'body'].forEach((t) => { const p = doc.querySelector(t); Array.from(p.children).forEach((n) => { if (!n.hasAttribute('data-sd')) n.remove(); }); p.removeAttribute('class'); p.removeAttribute('style'); });
    const app = doc.querySelector('#app'); app.innerHTML = SHELL; app.removeAttribute('class');
    const ly = doc.querySelector('#layer'); ly.innerHTML = ''; ly.removeAttribute('class'); doc.querySelector('#toast').innerHTML = '';
    const out = JSON.parse(JSON.stringify(S));
    out.rev = S.t || Date.now(); out.t = out.rev; out.phDel = [];
    doc.querySelector('#seed').textContent = jsafe(out);
    const body = doc.querySelector('body'), first = body.querySelector('script[src]');
    const put = (id, text) => { let el = doc.querySelector('#' + id); if (!el) { el = document.createElement('script'); el.type = 'application/json'; el.id = id; el.setAttribute('data-sd', ''); body.insertBefore(el, first); } el.textContent = text; };
    put('seed-photos', jsafe(PH.list));
    for (const n of ['world', 'regions', 'cities', 'flags']) if (!doc.querySelector('#d-' + n)) put('d-' + n, jsafe(await load(n)));
    await saveFile('index.html', '<!DOCTYPE html>\n' + doc.outerHTML);
  } catch (e) { toast('Site dosyası hazırlanamadı.'); }
}
