// Seyir Defteri — bütün testler: npm test   (Chrome başka yerdeyse CHROME_PATH=<chrome> npm test)
// Sırayla: derleme (yeni derleme, ardından --check) · yayın araçları (publish.mjs) · sahibinin akışları (func.mjs) · site sürümü (site.mjs)
// · canlı kayıt (live.mjs: sitedeki otomatik kayıt, sahte bir sunucuyla).
// Suitler birbirini beklemeden çalışmaz (yayın araçları gerçek dosyalara dokunulmadığını da denetler). Biri başarısızsa çıkış kodu 1.
// Yalnızca bazıları: node test/run.mjs func site   (adlar: derleme, yayin, func, site, canli)
import { spawn } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HTML = path.resolve(APP, '../public/seyir-defteri/app.html');
const sum = (f) => (fs.existsSync(f) ? crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') : '');
/* bir node betiğini çalıştırır; çıktısını olduğu gibi geçirir, ok/FAIL satırlarını sayar */
function node(args) {
  return new Promise((res) => {
    let out = '';
    const c = spawn(process.execPath, args, { cwd: APP, env: process.env, stdio: ['ignore', 'pipe', 'pipe'] });
    c.stdout.on('data', (d) => { out += d; process.stdout.write(d); });
    c.stderr.on('data', (d) => { out += d; process.stderr.write(d); });
    c.on('error', (e) => { console.error(String(e)); res({ code: 1, ok: 0, fail: 0 }); });
    c.on('close', (code) => res({ code: code === 0 ? 0 : code || 1, ok: (out.match(/^ {2}ok {3}/gm) || []).length, fail: (out.match(/^ {2}FAIL /gm) || []).length }));
  });
}
const SUITES = [
  ['derleme', 'derleme', async () => {
    const before = sum(HTML), a = await node(['scripts/assemble.mjs']);
    if (a.code) return { code: a.code, note: 'derleme başarısız' };
    const changed = !!before && before !== sum(HTML), b = await node(['scripts/assemble.mjs', '--check']);
    return { code: b.code, note: b.code ? 'app.html yeni derlemeyle aynı değil' : 'yeni derleme, app.html güncel' + (changed ? ' (dikkat: diskteki app.html eskiydi, bu derlemeyle değişti)' : '') };
  }],
  ['yayin', 'yayın araçları', () => node(['test/publish.mjs'])],
  ['func', 'sahibinin akışları', () => node(['test/func.mjs'])],
  ['site', 'site sürümü', () => node(['test/site.mjs'])],
  ['canli', 'canlı kayıt', () => node(['test/live.mjs'])],
];
const want = process.argv.slice(2), unknown = want.filter((w) => !SUITES.some((s) => s[0] === w));
if (unknown.length) { console.error('Bilinmeyen suit: ' + unknown.join(', ') + '. Adlar: ' + SUITES.map((s) => s[0]).join(', ')); process.exit(2); }
const R = [];
for (const [id, name, fn] of SUITES) {
  if (want.length && !want.includes(id)) continue;
  console.log('\n===== ' + name + ' =====');
  const t0 = Date.now(), r = await fn();
  // kontrol saymayan adım (derleme) çıkış koduyla, ötekiler çıkış kodu + en az bir kontrol + sıfır FAIL ile geçer
  r.pass = r.code === 0 && (r.note !== undefined || (r.ok > 0 && r.fail === 0));
  R.push(Object.assign(r, { name, s: ((Date.now() - t0) / 1000).toFixed(1) }));
}
console.log('\n===== özet =====');
for (const r of R) console.log((r.pass ? '  ok   ' : '  FAIL ') + (r.name + ':').padEnd(20) + (r.note !== undefined ? r.note : r.fail ? r.fail + ' kontrol başarısız (' + (r.ok + r.fail) + ' kontrolden)' : r.code ? 'yarıda kaldı (çıkış kodu ' + r.code + ', ' + r.ok + ' kontrol geçmişti)' : r.ok ? r.ok + ' kontrol geçti' : 'hiç kontrol çalışmadı') + '  [' + r.s + ' sn]');
const bad = R.filter((r) => !r.pass).length, total = R.reduce((n, r) => n + (r.ok || 0), 0);
console.log(bad ? bad + ' SUİT BAŞARISIZ (' + R.length + ' suitten)' : 'BÜTÜN SUİTLER GEÇTİ (' + R.length + ' suit, ' + total + ' kontrol)');
process.exit(bad ? 1 : 0);
