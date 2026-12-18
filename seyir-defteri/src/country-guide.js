/* The hosted atlas supplies only public place names and approximate coordinates.
   Suggestions are separate from visited pins, personal plans, and coverage. */
function countryGuide(cc) {
  if (!HOSTW || !document.documentElement.classList.contains('sd-atlas')) return null;
  try {
    const points = JSON.parse(window.frameElement.dataset.sdRoutes || '{}')[cc];
    return Array.isArray(points) && points.length ? points : null;
  } catch {
    return null;
  }
}

function guideIntro(cc, points, statusPill) {
  const m = M[cc];
  const local = window.frameElement.dataset.sdStudio === 'local';
  const planner = local ? '/seyir-defteri/atolye/plan' : '/admin/seyir-defteri/plan';
  const action =
    local || OWNER
      ? '<a class="guide-plan" href="' +
        planner +
        '?ulke=' +
        cc +
        '" target="_top">' +
        '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-9 3v5m-2.5-2.5h5"/></svg>Seyahat planıma ekle <span>↗</span></a>'
      : '';
  const header =
    '<div class="cp-head"><img class="guide-cover" src="/earth/countries/' +
    cc +
    '.webp" alt="' +
    esc(m.tr) +
    ' · Temsili fotoğraf">' +
    '<div class="guide-top"><button class="ibtn" data-act="back" aria-label="Geri">' +
    I.back +
    '</button>' +
    statusPill +
    '</div>' +
    '<div class="cp-title"><div class="sub">' +
    flag(cc, 'sm') +
    esc(CONT[m.k]) +
    (m.en && m.en !== m.tr ? ' · ' + esc(m.en) : '') +
    '</div>' +
    '<h1' +
    (m.tr.length > 17 ? ' class="long"' : '') +
    '>' +
    esc(m.tr) +
    '</h1></div></div>';
  const route = points
    .map(
      (p, i) =>
        '<button type="button" class="guide-stop" aria-pressed="false" data-stop="' +
        i +
        '" title="Haritada göster"><b>0' +
        (i + 1) +
        '</b>' +
        esc(p.n) +
        '</button>',
    )
    .join('');
  return (
    '<div class="guide-intro">' +
    header +
    '<div class="guide-caption"><a href="/earth/countries/credits.json" target="_blank" rel="noreferrer">Temsili fotoğraf · Wikimedia Commons ↗</a></div>' +
    '<div class="guide-trip"><h2>Öne çıkan duraklar</h2><div class="guide-route">' +
    route +
    '</div>' +
    action +
    '</div></div>'
  );
}

let guideCredits;
function showCredit(cc) {
  const el = $('.guide-caption');
  if (!el) return;
  if (!guideCredits)
    guideCredits = fetch('/earth/countries/credits.json')
      .then((r) => r.json())
      .catch(() => {
        guideCredits = null;
      });
  guideCredits.then((all) => {
    const credit = all && all[cc];
    if (!credit || !el.isConnected) return;
    el.innerHTML =
      'Temsili fotoğraf · <a href="https://commons.wikimedia.org/wiki/File:' +
      esc(credit.file) +
      '" target="_blank" rel="noreferrer">' +
      esc(credit.author) +
      '</a> · <a href="' +
      esc(credit.terms) +
      '" target="_blank" rel="noreferrer">' +
      esc(credit.license) +
      '</a>';
  });
}

// Reproject the same NASA Blue Marble texture used on the globe. Sample a local
// crop, including a wrap at the date line, and redraw only after a zoom finishes.
let terrainPhoto;
function mapRelief(box, projection, w, h) {
  if (!terrainPhoto) {
    terrainPhoto = new Image();
    terrainPhoto.src = '/earth/relief.jpg';
  }
  const canvas = document.createElement('canvas');
  canvas.className = 'guide-terrain';
  canvas.setAttribute('aria-hidden', 'true');
  const old = box.querySelector('canvas');
  if (old) old.remove();
  box.prepend(canvas);
  const W = (canvas.width = Math.min(900, w)),
    H = (canvas.height = Math.min(900, h));
  const ctx = canvas.getContext('2d');
  let base = d3.zoomIdentity;
  let current = base;
  function transform(t) {
    current = t;
    const scale = t.k / base.k;
    canvas.style.transform =
      'translate(' + (t.x - base.x * scale) + 'px,' + (t.y - base.y * scale) + 'px) scale(' + scale + ')';
  }
  function paint() {
    if (!canvas.isConnected || !ctx || !terrainPhoto.naturalWidth) return;
    base = current;
    const wrap = terrainPhoto.naturalWidth,
      height = terrainPhoto.naturalHeight;
    const reference = projection.invert(base.invert([w / 2, h / 2]))[0];
    const sample = (x, y) => {
      const [lng, lat] = projection.invert(base.invert([(x * w) / W, (y * h) / H]));
      const delta = ((lng - reference + 540) % 360) - 180;
      return [((180 + reference + delta) * wrap) / 360, ((90 - lat) * height) / 180];
    };
    // A small mesh avoids a costly inverse projection for each screen pixel.
    const step = 8,
      nx = Math.ceil(W / step),
      ny = Math.ceil(H / step);
    const mesh = Array.from({ length: ny + 1 }, (_, y) =>
      Array.from({ length: nx + 1 }, (_, x) => sample(x * step, y * step)),
    );
    const flat = mesh.flat();
    if (flat.some(([x, y]) => !isFinite(x) || !isFinite(y))) return;
    const xs = flat.map((p) => p[0]),
      ys = flat.map((p) => p[1]);
    const left = Math.floor(Math.min(...xs)),
      top = Math.floor(Math.min(...ys));
    const width = Math.ceil(Math.max(...xs)) - left + 2,
      depth = Math.ceil(Math.max(...ys)) - top + 2;
    const src = document.createElement('canvas');
    const ratio = Math.min(1, 1800 / Math.max(width, depth));
    src.width = Math.ceil(width * ratio) + 1;
    src.height = Math.ceil(depth * ratio) + 1;
    const s = src.getContext('2d');
    if (!s) return;
    s.scale(ratio, ratio);
    for (const offset of [-wrap, 0, wrap]) s.drawImage(terrainPhoto, offset - left, -top);
    const tex = s.getImageData(0, 0, src.width, src.height).data;
    const out = ctx.createImageData(W, H),
      buf = out.data;
    for (let y = 0; y < H; y++) {
      const iy = Math.floor(y / step),
        fy = (y % step) / step;
      for (let x = 0; x < W; x++) {
        const ix = Math.floor(x / step),
          fx = (x % step) / step;
        const a = mesh[iy][ix],
          b = mesh[iy][ix + 1],
          c = mesh[iy + 1][ix],
          d = mesh[iy + 1][ix + 1];
        const u =
          ((a[0] * (1 - fx) + b[0] * fx) * (1 - fy) + (c[0] * (1 - fx) + d[0] * fx) * fy - left) * ratio;
        const v =
          ((a[1] * (1 - fx) + b[1] * fx) * (1 - fy) + (c[1] * (1 - fx) + d[1] * fx) * fy - top) * ratio;
        const p = (Math.floor(v) * src.width + Math.floor(u)) * 4,
          target = (y * W + x) * 4;
        const dx = u % 1,
          dy = v % 1,
          q = p + src.width * 4;
        for (let channel = 0; channel < 3; channel++) {
          buf[target + channel] =
            (tex[p + channel] * (1 - dx) + tex[p + 4 + channel] * dx) * (1 - dy) +
            (tex[q + channel] * (1 - dx) + tex[q + 4 + channel] * dx) * dy;
        }
        buf[target + 3] = 255;
      }
    }
    ctx.putImageData(out, 0, 0);
    transform(base);
  }
  terrainPhoto
    .decode()
    .then(paint)
    .catch(() => {});
  return { transform, paint };
}

// Pin sizes and label positions are screen-relative, independent of map zoom.
function guidePlot(g, points, proj, box, w, h, cc) {
  const stops = points.map((p, i) => ({ ...p, i, xy: proj([p.lng, p.lat]) }));
  const context = g.append('g').attr('class', 'guide-context').attr('aria-hidden', 'true');
  let towns = [];
  const known = new Set([...points, ...(D.by[cc] || [])].map((p) => SD.fold(p.n)));
  load('cities')
    .then((data) => {
      if (!context.node().isConnected) return;
      towns = (data[cc] || [])
        .filter(([n]) => !known.has(SD.fold(n)))
        .map(([n, lat, lng]) => ({
          n,
          xy: proj([lng, lat]),
          tw: n.length * 6.5 + 12,
        }));
      CP.scale();
    })
    .catch(() => {});
  const layer = g.append('g').attr('class', 'guide-points');
  const controls = $$('.guide-stop');
  const selected = controls.findIndex(button => button.getAttribute('aria-pressed')==='true');
  const marks = layer.selectAll('g').data(stops).join('g').attr('class', 'guide-marker');
  const leaders = layer
    .insert('g', ':first-child')
    .selectAll('line')
    .data(stops)
    .join('line')
    .attr('stroke', '#fff3c5')
    .attr('stroke-width', 1.4)
    .attr('vector-effect', 'non-scaling-stroke');
  marks.append('circle').attr('r', 16);
  marks.append('circle').attr('r', 10);
  marks
    .append('text')
    .attr('class', 'guide-number')
    .text((d) => d.i + 1);
  marks
    .append('text')
    .attr('class', 'guide-name')
    .text((d) => d.n);
  marks.append('title').text((d) => d.n);
  marks.each(function (d) {
    d.label = this.querySelector('.guide-name');
    d.width = d.label.getComputedTextLength() + 6;
  });
  let active = -1;
  CP.clearFocus = () => {
    closeStopCard();
    active = -1;
    controls.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    marks.classed('active', false);
  };
  function focus(d, restore = false) {
    if (CP.pick) return;
    active = d.i;
    controls.forEach((b, i) => b.setAttribute('aria-pressed', String(i === d.i)));
    marks
      .classed('active', (p) => p === d)
      .filter((p) => p === d)
      .raise();
    const k = 2.8;
    const to = d3.zoomIdentity
      .translate(w / 2, h / 2)
      .scale(k)
      .translate(-d.xy[0], -d.xy[1]);
    const target = CP.svg.interrupt();
    (reduced() ? target : target.transition().duration(550)).call(CP.zoom.transform, to);
    if (!restore) openStopCard(cc,d);
  }
  controls.forEach((b, i) => {
    b.setAttribute('aria-pressed', 'false');
    b.onclick = () => focus(stops[i]);
  });
  marks.on('click', (e, d) => {
    if (CP.pick) return;
    e.stopPropagation();
    focus(d);
  });
  if(selected>=0) requestAnimationFrame(()=>{
    if (marks.node()?.isConnected && $('.stop-card')) focus(stops[selected],true);
  });
  return (t, labels) => {
    const bounds = [];
    const overlaps = ([x, y, X, Y]) => bounds.some(([a, b, A, B]) => a < X && A > x && b < Y && B > y);
    const order = [...stops].sort((a, b) => Number(b.i === active) - Number(a.i === active));
    for (const d of order) {
      const [u, v] = t.apply(d.xy);
      d.point = [u, v];
      // Shift only overlapping badges. A leader line stays anchored at the actual coordinates.
      for (const [dx, dy] of [
        [0, 0],
        [0, -34],
        [0, 34],
        [34, 0],
        [-34, 0],
      ]) {
        const x = u + dx,
          y = v + dy;
        if (!overlaps([x - 15, y - 15, x + 15, y + 15]) && (dy === 0 || (y > 18 && y < h - 18))) {
          d.point = [x, y];
          break;
        }
      }
      const [x, y] = d.point;
      bounds.push([x - 15, y - 15, x + 15, y + 15]);
      d.pos = t.invert(d.point);
    }
    leaders
      .attr('x1', (d) => d.xy[0])
      .attr('y1', (d) => d.xy[1])
      .attr('x2', (d) => d.pos[0])
      .attr('y2', (d) => d.pos[1]);
    marks.attr('transform', (d) => 'translate(' + d.pos.join(',') + ') scale(' + 1 / t.k + ')');
    for (const d of order) {
      const [x, y] = d.point;
      d.label.style.display = 'none';
      if (x < 0 || y < 0 || x > w || y > h) continue;
      const width = d.width;
      for (const [dx, dy] of [
        [16, 0],
        [-16 - width, 0],
        [-width / 2, -24],
        [-width / 2, 24],
        [16, 20],
        [-16 - width, -20],
      ]) {
        const rect = [x + dx, y + dy - 10, x + dx + width, y + dy + 10];
        if (rect[0] < 4 || rect[2] > w - 4 || rect[1] < 3 || rect[3] > h - 3 || overlaps(rect)) continue;
        bounds.push(rect);
        d.label.setAttribute('x', dx);
        d.label.setAttribute('y', dy);
        d.label.style.display = '';
        break;
      }
    }
    for (const d of labels) {
      const x = t.applyX(d.x),
        y = t.applyY(d.y);
      if (overlaps([x, y - 8, x + d.tw + 7, y + 8]) || x + d.tw + 7 > w || x < 0) d.el.style.display = 'none';
      else if (d.el.style.display !== 'none') bounds.push([x - 5, y - 9, x + d.tw + 8, y + 9]);
    }
    const visible = [];
    const limit = t.k < 1.45 ? (w < 420 ? 2 : 4) : 12;
    for (const town of towns) {
      const [x, y] = t.apply(town.xy);
      if (x < 8 || y < 34 || x + town.tw > w - 8 || y > h - 64) continue;
      const margin = t.k < 1.45 ? 30 : 14;
      const rect = [x - 10, y - margin, x + town.tw + 10, y + margin];
      if (overlaps(rect)) continue;
      bounds.push(rect);
      visible.push(town);
      if (visible.length >= limit) break;
    }
    context
      .selectAll('text')
      .data(visible, (d) => d.n)
      .join('text')
      .attr('transform', (d) => 'translate(' + d.xy.join(',') + ') scale(' + 1 / t.k + ')')
      .text((d) => '· ' + d.n);
  };
}
