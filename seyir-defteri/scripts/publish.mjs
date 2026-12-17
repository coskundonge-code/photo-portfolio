// Seyir Defteri — sahibinin yedeğini (Ayarlar → Yedeği indir) yayınlanan veriye çevirir. Hangi klasörden çağrıldığı fark etmez.
//   node scripts/publish.mjs <yedek.json> [--planlar] [--fotografsiz] [--kuru]
//   --planlar      planları da yayınlar. Planlar özeldir: bu seçenek verilmedikçe yayınlanmaz.
//   --fotografsiz  fotoğrafları yayınlamaz (yayındaki fotoğraf dosyaları da silinir).
//   --kuru         yalnızca özeti yazar, hiçbir dosyaya dokunmaz.
//   --kok <klasör> (test için) çıktı kökü: içinde seyir-defteri/ ve public/ bulunan klasör. Verilmezse gerçek ağaç.
// Yazdıkları: data/seed.json, data/seed-photos.json, ../public/seyir-defteri/photos/*; sonra sayfalar yeniden kurulur.
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { APP, PUB, SD, computeCache, countryBy } from './lib/coverage.mjs';
import { formatSeed } from './lib/seed-format.mjs';

const MAX_BYTES = 3 * 1024 * 1024; // fotoğraf başına üst sınır
const SKEW = 10 * 60e3; // yedeğin alındığı cihazla bu makinenin saati arasında hoş görülen fark
const EXT = { jpeg: 'jpg', png: 'png', webp: 'webp' };
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const PH_ID = /^[a-z0-9]{1,24}$/i;
const PH_NAME = /^[a-z0-9]{1,24}\.(jpg|png|webp)$/;
const DEVICE = /^(con|prn|aux|nul|com\d|lpt\d)$/i; // Windows'ta dosya adı olamayan adlar
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
// dosya içeriği bildirilen türde mi (ilk baytlar)
const isType = (b, t) => (t === 'jpeg' ? b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
  : t === 'png' ? b.length > 8 && b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(4) === 0x0d0a1a0a
  : b.length > 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP');
const plain = (s) => String(s).replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' '); // özete yazılan metinde denetim karakteri kalmaz
const some = (L, n = 12) => L.slice(0, n).join(', ') + (L.length > n ? ' … ve ' + (L.length - n) + ' tane daha' : '');
const day = (t) => {
  const d = new Date(t);
  if (isNaN(d)) return String(t);
  try { return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul' }).format(d); } catch (e) { return d.toISOString(); }
};

// Yedekteki fotoğraf kayıtlarını yayın listesine ve yazılacak dosyalara çevirir. have: yayındaki dosyalar (ad → sha256).
function photoSet(list, has, have) {
  const out = [], files = [], skip = [], n = { add: 0, same: 0, change: 0 };
  const ids = new Set(), names = new Set();
  const safe = (p) => (SD._obj(p) && typeof p.id === 'string' && PH_ID.test(p.id) && !DEVICE.test(p.id) ? p.id.toLowerCase() : '');
  const known = new Set(list.map(safe)); // yeni verilen kimlik yedekteki geçerli bir kimliğe ya da yayındaki bir dosyaya çarpmasın
  let seq = 0;
  const fresh = () => { let id; do id = 'f' + ++seq; while (ids.has(id) || known.has(id) || Object.values(EXT).some((x) => have.has(id + '.' + x))); return id; };
  const dim = (x) => (Number.isInteger(x) && x > 0 && x < 65536 ? x : 0);
  list.forEach((p, i) => {
    const no = (why) => { skip.push('#' + (i + 1) + (safe(p) ? ' (' + safe(p) + ')' : '') + ': ' + why); };
    if (!SD._obj(p)) return no('kayıt bozuk');
    if (!has(p.cc)) return no('ülke kodu geçersiz');
    const d = typeof p.data === 'string' ? p.data : '';
    const at = /^photos\/([a-z0-9]{1,24})\.(jpg|png|webp)$/.exec(d);
    let id, file;
    if (at) { // sitede zaten duran dosya
      id = at[1]; file = id + '.' + at[2];
      if (!have.has(file)) return no('dosya yayında yok: ' + file);
      if (ids.has(id)) return no('aynı fotoğraf ikinci kez');
      n.same++;
    } else {
      const m = /^data:image\/(jpeg|png|webp);base64,/.exec(d.slice(0, 32));
      if (!m) return no('tür desteklenmiyor (yalnızca JPEG, PNG, WebP)');
      const b64 = d.slice(m[0].length);
      if (b64.length > Math.ceil(MAX_BYTES / 3) * 4) return no('3 MB sınırını aşıyor');
      if (!/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return no('veri bozuk (base64 değil)');
      const bytes = Buffer.from(b64, 'base64');
      if (!isType(bytes, m[1])) return no('içerik bildirilen türde değil (' + m[1] + ')');
      if (bytes.length > MAX_BYTES) return no('3 MB sınırını aşıyor');
      const dg = sha(bytes), ext = EXT[m[1]];
      id = safe(p);
      if (!id || ids.has(id)) { // kimlik kullanılamıyor: aynı içerik yayında duruyorsa onun adı (yeniden yayında ad değişmesin), yoksa yeni ad
        const twin = [...have].find(([f, h]) => h === dg && f.endsWith('.' + ext) && !ids.has(f.split('.')[0]) && !known.has(f.split('.')[0]));
        id = twin ? twin[0].split('.')[0] : fresh();
      }
      file = id + '.' + ext;
      if (have.get(file) === dg) n.same++; // yayındakiyle aynı; yeniden yazılmaz
      else { files.push({ file, bytes }); if (have.has(file)) n.change++; else n.add++; }
    }
    ids.add(id); names.add(file);
    out.push({ id, cc: p.cc, cap: SD._text(p.cap, 200), t: SD._num(p.t, 0, 8.64e15) ? p.t : 0, w: dim(p.w), h: dim(p.h), data: 'photos/' + file });
  });
  return { out, files, skip, n, remove: [...have.keys()].filter((f) => !names.has(f)) };
}

/* Saf çekirdek: yedek → yayınlanacak veri. Diske yazmaz.
   current: { seed: yayındaki seed (karşılaştırma için), files: yayındaki fotoğraf dosyaları (ad → sha256; ad dizisi de olur) }
   Döner: { seed, photoList (seed-photos kayıtları), photoFiles [{file, bytes}] (yazılacaklar), photoRemove [ad] (silinecekler), report [satır] } */
export function makeSeed(backup, { plans = false, photos = true, now = Date.now(), current } = {}) {
  const by = countryBy(), has = (cc) => !!by[cc];
  if (!SD._obj(backup) || backup.app !== 'seyir-defteri' || backup.v !== 1) throw new Error('Bu dosya bir Seyir Defteri yedeği değil.');
  const st = SD.cleanState(backup.state, has);
  if (!st) throw new Error('Yedekteki veri okunamadı (v1 biçiminde değil).');
  const cur = current && current.seed ? SD.cleanState(current.seed, has) : null;
  const cf = current && current.files;
  const have = new Map((!cf ? [] : Array.isArray(cf) ? cf.map((f) => [f, '']) : cf instanceof Map ? [...cf] : Object.entries(cf)).filter(([f]) => typeof f === 'string' && PH_NAME.test(f)));

  const stamped = SD._num(st.t, 1, now + SKEW); // gelecekteki zaman damgası kabul edilmez: o saate dek yapılan değişiklikler eski sayılıp atılırdı
  const rev = stamped ? st.t : now;
  const seed = { v: 1, rev, owner: st.owner, countries: st.countries, places: st.places, plans: plans ? st.plans : [], cache: computeCache(st), nextId: st.nextId, t: rev };
  const inList = Array.isArray(backup.photos) ? backup.photos : [];
  const ph = photoSet(photos ? inList : [], has, have);

  // ----- özet -----
  const R = [], nm = (cc) => by[cc].tr;
  const key = (p) => [p.cc, p.k, p.n, p.lat, p.lng].join('|');
  const lab = (p) => plain(p.n) + ' (' + nm(p.cc) + ')';
  const minus = (A, B) => { // A'da olup B'de olmayanlar (yinelenen kayıtlar sayılarak)
    const left = new Map();
    for (const p of B) left.set(key(p), (left.get(key(p)) || 0) + 1);
    return A.filter((p) => { const c = left.get(key(p)) || 0; if (c) left.set(key(p), c - 1); return !c; });
  };
  const ccs = Object.keys(seed.countries), nC = seed.places.filter((p) => p.k === 'c').length;
  R.push('Defter: ' + (plain(seed.owner.name) || '(adsız)') + ' · ev: ' + plain(seed.owner.home.n) + ' (' + nm(seed.owner.home.cc) + ')');
  R.push('Toplam: ' + ccs.length + ' ülke, ' + nC + ' şehir, ' + (seed.places.length - nC) + ' yer');
  if (cur) {
    const cAdd = ccs.filter((c) => !cur.countries[c]), cDel = Object.keys(cur.countries).filter((c) => !seed.countries[c]);
    const pAdd = minus(seed.places, cur.places), pDel = minus(cur.places, seed.places);
    R.push('Ülkeler: ' + (cAdd.length || cDel.length ? cAdd.length + ' eklendi, ' + cDel.length + ' çıktı' : 'değişiklik yok'));
    if (cAdd.length) R.push('  + ' + some(cAdd.map(nm), 40));
    if (cDel.length) R.push('  − ' + some(cDel.map(nm), 40));
    R.push('Şehirler ve yerler: ' + (pAdd.length || pDel.length ? pAdd.length + ' eklendi, ' + pDel.length + ' çıktı' : 'değişiklik yok'));
    if (pAdd.length) R.push('  + ' + some(pAdd.map(lab)));
    if (pDel.length) R.push('  − ' + some(pDel.map(lab)));
  } else R.push(current && current.seed ? 'Yayındaki veri okunamadı; karşılaştırma yapılamadı.' : 'Yayında veri yok: ilk yayın.');
  const noted = ccs.filter((c) => seed.countries[c].note);
  if (noted.length) R.push('Notlar: ' + noted.length + ' ülkenin notu herkese açık olur: ' + some(noted.map(nm)));

  const nP = st.plans.length, nOld = cur ? cur.plans.length : 0;
  if (plans) R.push('Planlar: ' + (nP ? nP + ' plan YAYINLANIYOR (--planlar verildi): ' + some(st.plans.map((p) => plain(p.title) || 'Adsız plan')) : 'yedekte plan yok.'));
  else R.push('Planlar: ' + (nP ? 'yedekteki ' + nP + ' plan YAYINLANMIYOR.' : 'yedekte plan yok.') + ' Planlar özeldir; --planlar verilmedikçe yayınlanmaz.');
  if (nOld && !seed.plans.length) R.push('  Yayındaki ' + nOld + ' plan siteden kalkar.');

  if (!photos) R.push('Fotoğraflar: YAYINLANMIYOR (--fotografsiz). Yedekte ' + inList.length + ' fotoğraf var.');
  else if (!inList.length) R.push('Fotoğraflar: yedekte fotoğraf yok.');
  else R.push('Fotoğraflar: ' + ph.out.length + ' fotoğraf yayınlanır (' + ph.n.add + ' yeni, ' + ph.n.same + ' aynı kaldı, ' + ph.n.change + ' değişti)' + (ph.skip.length ? '; ' + ph.skip.length + ' kayıt atlandı' : ''));
  for (const s of ph.skip) R.push('  atlandı ' + s);
  if (ph.remove.length) R.push('  Yayındaki ' + ph.remove.length + ' fotoğraf dosyası silinir: ' + some(ph.remove));

  const old = cur && typeof cur.rev === 'number' ? cur.rev : null;
  R.push('Sürüm (rev): ' + (old === null ? '' : day(old) + ' → ') + day(rev));
  if (!stamped) R.push(typeof st.t === 'number' && st.t > now ? 'UYARI: yedekteki zaman damgası gelecekte (' + day(st.t) + '); şimdiki zaman kullanıldı. Yedeğin alındığı cihazın saati ileri olabilir.' :'  Yedekte değişiklik zamanı yok; şimdiki zaman kullanıldı.');
  if (old !== null && rev < old) R.push('UYARI: bu yedek yayındaki veriden ESKİ. Yayınlarsan site o günkü hâle döner; tarayıcısında daha yeni kayıt olan cihazlar bunu görmez.');
  if (old !== null && rev === old) R.push('  Yedek yayındaki veriyle aynı sürümde; sürüm değişmiyor.');

  return { seed, photoList: ph.out, photoFiles: ph.files, photoRemove: ph.remove, report: R };
}

/* Yedek dosyasını okur, özeti yazar; dry değilse veriyi ve sayfaları yazar. root: çıktı kökü (testler için). */
export async function publish(file, { plans = false, photos = true, dry = false, root = '', now = Date.now(), log = console.log } = {}) {
  const app = root ? path.join(root, 'seyir-defteri') : APP, pub = root ? path.join(root, 'public', 'seyir-defteri') : PUB;
  const F = { seed: path.join(app, 'data', 'seed.json'), list: path.join(app, 'data', 'seed-photos.json'), photos: path.join(pub, 'photos'), site: path.join(pub, 'app.html'), single: path.join(app, 'dist', 'seyir-defteri.html') };
  const rel = (f) => path.relative(path.resolve(app, '..'), f).split(path.sep).join('/');
  const kb = (s) => (Buffer.byteLength(s) / 1024).toFixed(0) + ' KB';
  let backup;
  try { backup = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { throw new Error('Yedek dosyası okunamadı: ' + file + ' (' + e.message + ')'); }
  let cur = null;
  if (fs.existsSync(F.seed)) { try { cur = JSON.parse(fs.readFileSync(F.seed, 'utf8')); } catch (e) { cur = {}; } }
  const bytes = new Map(); // yayındaki fotoğraf dosyaları
  if (fs.existsSync(F.photos)) for (const e of fs.readdirSync(F.photos, { withFileTypes: true })) if (e.isFile() && PH_NAME.test(e.name)) bytes.set(e.name, fs.readFileSync(path.join(F.photos, e.name)));
  const r = makeSeed(backup, { plans, photos, now, current: { seed: cur, files: new Map([...bytes].map(([f, b]) => [f, sha(b)])) } });
  log('Yayın özeti — ' + path.basename(file) + (root ? '  [çıktı kökü: ' + root + ']' : ''));
  for (const s of r.report) log(s);
  if (dry) { log('--kuru: hiçbir dosyaya dokunulmadı.'); return r; }

  // Önce her şey bellekte kurulur; derleme hata verirse ağaç olduğu gibi kalır.
  const seedText = formatSeed(r.seed);
  const listText = r.photoList.length ? '[\n' + r.photoList.map((p) => JSON.stringify(p)).join(',\n') + '\n]\n' : '';
  const seed = JSON.parse(seedText), list = listText ? JSON.parse(listText) : [];
  for (const f of r.photoFiles) bytes.set(f.file, f.bytes);
  const inline = list.map((p) => { const f = p.data.slice(7); return Object.assign({}, p, { data: 'data:' + MIME[f.split('.').pop()] + ';base64,' + bytes.get(f).toString('base64') }); });
  const { build } = await import('./assemble.mjs');
  const site = build({ variant: 'site', seed, photos: list }), single = build({ variant: 'single', seed, photos: inline });

  // Sıra: yeni fotoğraflar → veri → sayfalar → artık kullanılmayan fotoğraflar (yarıda kalırsa sayfa eksik dosya göstermez).
  const put = (f, data) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };
  for (const f of r.photoFiles) put(path.join(F.photos, f.file), f.bytes);
  put(F.seed, seedText);
  if (listText) put(F.list, listText); else fs.rmSync(F.list, { force: true });
  put(F.site, site);
  put(F.single, single);
  for (const f of r.photoRemove) fs.rmSync(path.join(F.photos, f), { force: true });
  log('Yazıldı: ' + rel(F.seed) + ' ' + kb(seedText) + ' · ' + rel(F.list) + (listText ? ' ' + r.photoList.length + ' kayıt' : ' yok') + ' · ' + rel(F.photos) + '/ +' + r.photoFiles.length + ' −' + r.photoRemove.length);
  log('Sayfalar: ' + rel(F.site) + ' ' + kb(site) + ' | tek dosya: ' + rel(F.single) + ' ' + kb(single));
  log('Dosyalar güncellendi. Önce npm test; siteye çıkması için değişikliklerin depoya gönderilmesi gerekir.');
  return r;
}

const direct = (() => { try { return !!process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch (e) { return false; } })();
if (direct) {
  const USAGE = 'Kullanım: node scripts/publish.mjs <yedek.json> [--planlar] [--fotografsiz] [--kuru]\n  Planlar özeldir: --planlar verilmedikçe yayınlanmaz.';
  const args = process.argv.slice(2), files = [], opt = {};
  let bad = '';
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--planlar') opt.plans = true;
    else if (a === '--fotografsiz') opt.photos = false;
    else if (a === '--kuru') opt.dry = true;
    else if (a === '--kok' && args[i + 1]) opt.root = path.resolve(args[++i]);
    else if (a.startsWith('-')) bad = bad || 'Bilinmeyen ya da eksik seçenek: ' + a;
    else files.push(a);
  }
  if (!bad && files.length !== 1) bad = files.length ? 'Tek bir yedek dosyası ver.' : 'Yedek dosyası verilmedi.';
  if (bad) { console.error(bad + '\n' + USAGE); process.exit(2); }
  try { await publish(files[0], opt); } catch (e) { console.error('Yayınlanamadı: ' + (e && e.message ? e.message : e)); process.exit(1); }
}
