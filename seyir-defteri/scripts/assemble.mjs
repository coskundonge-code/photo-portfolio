// Seyir Defteri — kaynakları tek sayfada birleştirir. Hangi klasörden çağrıldığı fark etmez.
//   site   → ../public/seyir-defteri/app.html : web sitesinin sunduğu sayfa. Büyük veri (data/), kitaplıklar (vendor/),
//            yazı tipleri (fonts/) ve fotoğraflar (photos/) yanındaki klasörlerden gelir; başka sunucuya istek atmaz.
//   single → dist/seyir-defteri.html          : her şeyi içinde taşıyan tek dosya (eskisi gibi).
// Kullanım: node scripts/assemble.mjs [--check | --site]
//   (seçeneksiz) iki sürümü de yazar · --check: hiçbir şey yazmaz, app.html güncel mi bakar
//   --site: yalnız app.html'i yazar. Sitenin derlemesi (kök package.json "prebuild") bunu çağırır; yalnız Node'un
//           kendi modüllerini kullanır, bu klasörde npm install gerekmez.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.resolve(APP, '../public/seyir-defteri');
const OUT = { site: path.join(PUB, 'app.html'), single: path.join(APP, 'dist/seyir-defteri.html') };
const rd = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n'); // satır sonu CRLF olarak indirilmiş kaynak da aynı çıktıyı verir
const src = (f) => rd(path.join(APP, 'src', f));
const jsafe = (s) => s.replace(/</g, '\\u003c');
const mini = (text) => JSON.stringify(JSON.parse(text));
const tag = (id, json) => `<script type="application/json" id="${id}" data-sd>${jsafe(json)}</script>`;
const JS = ['shared.js', 'app-core.js', 'app-map.js', 'stop-card.js', 'country-guide.js', 'app-country.js', 'app-views.js', 'app-sync.js', 'app-boot.js'];
const BIG = ['world', 'regions', 'cities', 'flags'];

// site: ilk boyamadan önce çalışsın diye <head> içinde, kendi başına küçük bir betik.
// 1) Uygulama kipi belirleyene kadar düğmeler gizli kalsın diye "sd-boot" sınıfını koyar (app-boot.js kaldırır).
// 2) Karşılaştırma için görünüm seçimi: ?gorunum=deniz, ?harita=gri (gömülüyken ana sayfanın adresinden okunur).
const EARLY = "(function(){var d=document.documentElement,w=window;d.classList.add('sd-boot');try{var f=w.frameElement;if(f&&f.hasAttribute('data-sd-host'))w=w.parent}catch(e){w=window}try{var q=new URLSearchParams(w.location.search);if(q.get('gorunum')==='deniz')d.setAttribute('data-skin','deniz');if(q.get('harita')==='gri')d.removeAttribute('data-harita')}catch(e){}})();";
// data-harita="gece": koyu zeminli, mavi tonlu dünya haritası (src/map-gece.css). Kaldırılırsa sade görünümün gri haritası döner.
const HTML = { site: '<html lang="tr" data-skin="sade" data-harita="gece" data-theme="light">', single: '<html lang="tr">' };
const HEAD = {
  site: [
    '<meta name="robots" content="noindex" data-sd>',
    '<meta name="googlebot" content="noindex, indexifembedded" data-sd>',
    '<meta name="sd-mode" content="site" data-sd>',
    '<meta name="sd-owner" content="adminAuth" data-sd>',
    '<meta name="sd-host" content="/seyir-defteri" data-sd>',
    '<meta name="sd-api" content="/api/seyir-defteri" data-sd>', // canlı veri: sitenin sunucusu (app/api/seyir-defteri)
    '<script data-sd>' + EARLY + '</script>',
  ],
  single: [
    // tek dosyanın tanıtımı (sitedeki sayfa noindex; orada gereksiz)
    '<meta name="claude:search" content="Kişisel gezi haritası ve seyahat defteri. Gidilen ülkeler, şehirler ve yerler dünya haritasında işaretlenir; ülke haritaları, istatistik karnesi, gezi planları ve fotoğraf albümü vardır. Deniz haritası görünümünde, Türkçe bir uygulamadır. Diğer adlarıyla: travel map, gezilen ülkeler haritası, visited countries tracker." data-sd>',
    '<link rel="preconnect" href="https://fonts.googleapis.com" data-sd>',
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin data-sd>',
    '<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&amp;family=Barlow:wght@400;500;600&amp;family=IBM+Plex+Mono:ital,wght@0,400;0,500;1,400&amp;display=swap" rel="stylesheet" data-sd>',
  ],
};
const LIBS = {
  site: ['<script src="vendor/d3.min.js" data-sd></script>', '<script src="vendor/topojson.min.js" data-sd></script>'],
  single: [
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js" data-sd></script>',
    '<script src="https://cdnjs.cloudflare.com/ajax/libs/topojson/3.0.2/topojson.min.js" data-sd></script>',
  ],
};

// Fotoğraf adresi ya sitedeki dosyadır (photos/<ad>) ya da gömülü veridir (data:). Başka adres sayfaya girmez.
const PH_FILE = /^photos\/([a-z0-9]{1,24}\.(jpg|png|webp))$/;
const PH_DATA = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
function photoList(photos, site, dir) {
  if (!Array.isArray(photos)) throw new Error('photos bir dizi olmalı');
  return photos.map((p) => {
    const d = p && typeof p.data === 'string' ? p.data : '';
    const m = PH_FILE.exec(d);
    if (!m && !PH_DATA.test(d)) throw new Error('Fotoğraf adresi geçersiz (photos/<ad>.jpg|png|webp ya da data:image bekleniyor): ' + JSON.stringify(p && p.id));
    if (!m || site) return p;
    const f = path.join(dir, m[1]);
    if (!fs.existsSync(f)) throw new Error('Fotoğraf dosyası yok: ' + f);
    return Object.assign({}, p, { data: 'data:' + MIME[m[2]] + ';base64,' + fs.readFileSync(f).toString('base64') });
  });
}

// Şablondaki yer tutucuları tek geçişte doldurur; eklenen içerik yeniden taranmaz.
function fill(tpl, map) {
  const keys = Object.keys(map);
  for (const k of keys) if (tpl.split(k).length !== 2) throw new Error('Şablonda ' + k + ' tam bir kez bulunmalı');
  const quote = (s) => s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  return tpl.replace(new RegExp(keys.map(quote).join('|'), 'g'), (k) => map[k]);
}

/* variant: 'site' | 'single' · seed: nesne (yoksa data/seed.json) · photos: [{id,cc,cap,t,w,h,data}] (yoksa data/seed-photos.json, o da yoksa [])
   photoDir: tek dosyada photos/<ad> kayıtlarının okunacağı klasör (yoksa ../public/seyir-defteri/photos) */
export function build({ variant, seed, photos, photoDir } = {}) {
  if (variant !== 'site' && variant !== 'single') throw new Error("variant 'site' ya da 'single' olmalı");
  const site = variant === 'site';
  if (seed === undefined) seed = JSON.parse(rd(path.join(APP, 'data/seed.json')));
  if (!seed || typeof seed !== 'object' || Array.isArray(seed)) throw new Error('seed bir nesne olmalı');
  if (photos === undefined) { const f = path.join(APP, 'data/seed-photos.json'); photos = fs.existsSync(f) ? JSON.parse(rd(f)) : []; }
  photos = photoList(photos, site, photoDir || path.join(PUB, 'photos'));
  const data = [tag('d-countries', mini(rd(path.join(APP, 'data/countries.json')))), tag('seed', JSON.stringify(seed))];
  if (photos.length) data.push(tag('seed-photos', JSON.stringify(photos)));
  if (!site) for (const n of BIG) data.push(tag('d-' + n, mini(rd(path.join(PUB, 'data', n + '.json')))));
  const css = (site ? src('fonts.css').trimEnd() + '\n' : '') + src('style.css') + (site ? src('skin-sade.css') + src('map-gece.css') + src('country-guide.css') : ''); // sade görünüm ve gece haritası yalnızca site sürümünde
  const js = "(function(){'use strict';\n" + JS.map(src).join('\n') + '\n})();';
  return fill(src('template.html'), {
    '<html lang="tr">': HTML[variant],
    '<!--__HEAD__-->': HEAD[variant].join('\n'),
    '/*__CSS__*/': css,
    '<!--__DATA__-->': data.join('\n'),
    '<!--__LIBS__-->': LIBS[variant].join('\n'),
    '/*__JS__*/': js,
  });
}

const direct = (() => { try { return !!process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch (e) { return false; } })();
if (direct) {
  const args = process.argv.slice(2);
  const use = '\nKullanım: node scripts/assemble.mjs [--check | --site]';
  const bad = args.filter((a) => a !== '--check' && a !== '--site');
  if (bad.length) { console.error('Bilinmeyen seçenek: ' + bad.join(' ') + use); process.exit(2); }
  if (new Set(args).size > 1) { console.error('--check ile --site birlikte verilmez.' + use); process.exit(2); }
  const kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(0) + ' KB';
  const rel = (f) => path.relative(APP, f).split(path.sep).join('/');
  const site = build({ variant: 'site' });
  if (args.includes('--check')) {
    // hiçbir şey yazmaz: diskteki app.html güncel kaynaktan üretilenle aynı mı?
    const cur = fs.existsSync(OUT.site) ? rd(OUT.site) : null;
    if (cur !== site) {
      console.error(rel(OUT.site) + (cur === null ? ' yok.' : ' güncel değil: kaynak ya da veri değişmiş, dosya yeniden üretilmemiş.') + ' Düzeltmek için: npm run build');
      process.exit(1);
    }
    console.log(rel(OUT.site) + ' güncel (' + kb(site) + ')');
  } else if (args.includes('--site')) {
    fs.mkdirSync(path.dirname(OUT.site), { recursive: true });
    fs.writeFileSync(OUT.site, site);
    console.log('site: ' + rel(OUT.site) + ' ' + kb(site));
  } else {
    const single = build({ variant: 'single' });
    fs.mkdirSync(path.dirname(OUT.site), { recursive: true });
    fs.writeFileSync(OUT.site, site);
    fs.mkdirSync(path.dirname(OUT.single), { recursive: true });
    fs.writeFileSync(OUT.single, single);
    console.log('site: ' + rel(OUT.site) + ' ' + kb(site) + ' | tek dosya: ' + rel(OUT.single) + ' ' + kb(single));
  }
}
