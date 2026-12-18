// One small, attributed gallery per country. Only a selected stop requests images.
const stopCatalogs = new Map();
function stopCatalog(cc) {
  if (!stopCatalogs.has(cc)) {
    stopCatalogs.set(
      cc,
      fetch('/earth/stops/' + cc + '.json')
        .then((res) => {
          if (!res.ok) throw Error();
          return res.json();
        })
        .catch(() => {
          stopCatalogs.delete(cc);
          return null;
        }),
    );
  }
  return stopCatalogs.get(cc);
}

function closeStopCard() {
  const card = $('.stop-card');
  if (card) card.remove();
  $('.guide-intro')?.classList.remove('viewing-stop');
}

function openStopCard(cc, d) {
  const intro = $('.guide-intro');
  if (!intro) return;
  closeStopCard();
  const card = document.createElement('section');
  card.className = 'stop-card';
  card.setAttribute('aria-label', d.n);
  const planner = intro.querySelector('.guide-plan');
  const ownerAction = planner
    ? '<div class="stop-actions"><button class="guide-plan stop-add" type="button">＋ Seyahat planıma ekle</button><a class="stop-editor" target="_top">Planımı aç ↗</a></div><output class="stop-status" aria-live="polite"></output>'
    : '';
  card.innerHTML =
    '<div class="stop-media"><img class="stop-photo" alt=""><button class="stop-close" aria-label="Ülkeye dön" type="button">×</button>' +
    '<div class="stop-arrows" hidden><button type="button" aria-label="Önceki fotoğraf">‹</button><span aria-live="polite"></span><button type="button" aria-label="Sonraki fotoğraf">›</button></div></div>' +
    '<div class="stop-credit guide-caption"></div><div class="stop-info"><div class="stop-country"></div>' +
    '<h2 tabindex="-1"></h2><p class="stop-desc" aria-live="polite">Durak yükleniyor…</p>' +
    ownerAction +
    '</div>';
  intro.classList.add('viewing-stop');
  intro.prepend(card);
  const el = (selector) => card.querySelector(selector);
  el('.stop-country').textContent = M[cc].tr + '  /  Durak 0' + (d.i + 1);
  el('h2').textContent = d.n;
  el('.stop-close').onclick = () => {
    cpZoom(0);
    $('.guide-stop[data-stop="' + d.i + '"]')?.focus({ preventScroll: true });
  };
  if (planner) {
    const add = el('.stop-add'),
      status = el('.stop-status');
    el('.stop-editor').href = planner.href + '&durak=' + d.i;
    add.onclick = async () => {
      if (add.disabled) return;
      add.disabled = true;
      status.textContent = 'Kaydediliyor…';
      try {
        const result = await window.frameElement.saveStop(cc, d.i);
        add.textContent = '✓ Planımda';
        status.textContent =
          result === 'existing'
            ? 'Bu durak zaten planında.'
            : 'Özel planına kaydedildi. Tarihi planında seçebilirsin.';
      } catch (error) {
        add.disabled = false;
        status.textContent = error?.message?.match(/^[A-ZÇŞÜÖĞİ].*\.$/)
          ? error.message
          : 'Kaydedilemedi. Bağlantını kontrol edip tekrar dene.';
      }
    };
  }
  const panel = $('#v-ulke');
  panel.scrollTop = 0;
  el('h2').focus({ preventScroll: true });
  stopCatalog(cc).then((rows) => {
    if (!card.isConnected) return;
    const row = rows?.find((item) => item.name === d.n);
    const credit = el('.stop-credit');
    const image = el('.stop-photo');
    const arrows = el('.stop-arrows');
    function missing() {
      el('.stop-media').classList.add('unavailable');
      credit.textContent = 'Fotoğraf yüklenemedi.';
    }
    if (!row) {
      missing();
      el('.stop-desc').textContent = 'Durak bilgisi alınamadı. ';
      const retry = document.createElement('button');
      retry.textContent = 'Tekrar dene';
      retry.onclick = () => {
        stopCatalogs.delete(cc);
        openStopCard(cc, d);
      };
      el('.stop-desc').append(retry);
      return;
    }
    el('.stop-desc').textContent = row.text;
    const photos = row.photos;
    if (!photos.length) {
      missing();
      return;
    }
    arrows.hidden = photos.length <= 1;
    let current = 0;
    function show(pos) {
      current = (pos + photos.length) % photos.length;
      const pic = photos[current];
      image.onerror = missing;
      el('.stop-media').classList.remove('unavailable');
      image.src = '/earth/stops/img/' + pic.id + '.webp';
      image.alt = (pic.label || d.n) + ' · ' + (current + 1);
      image.style.objectFit = pic.fit ? 'contain' : 'cover';
      el('.stop-arrows span').textContent = current + 1 + ' / ' + photos.length;
      credit.innerHTML =
        esc(pic.label || 'Temsili fotoğraf') +
        ' · <a href="https://commons.wikimedia.org/wiki/File:' +
        esc(pic.file) +
        '" target="_blank" rel="noreferrer">' +
        esc(pic.author) +
        '</a> · <a href="' +
        esc(pic.terms) +
        '" target="_blank" rel="noreferrer">' +
        esc(pic.license) +
        '</a>';
    }
    el('.stop-arrows button:first-child').onclick = () => show(current - 1);
    el('.stop-arrows button:last-child').onclick = () => show(current + 1);
    card.onkeydown = (event) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        event.stopPropagation();
        show(current + (event.key === 'ArrowLeft' ? -1 : 1));
      }
    };
    let start;
    image.ontouchstart = (e) => {
      start = e.touches.length === 1 ? e.touches[0] : null;
    };
    image.ontouchend = (e) => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.clientX,
        dy = e.changedTouches[0].clientY - start.clientY;
      start = null;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) show(current + (dx < 0 ? 1 : -1));
    };
    show(0);
  });
}
