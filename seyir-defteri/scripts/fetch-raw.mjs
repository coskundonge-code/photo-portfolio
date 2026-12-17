// Seyir Defteri — Natural Earth ham harita dosyalarını raw/ klasörüne indirir (yalnızca harita verisini yeniden üretmek için gerekir).
// Hazır veriler (data/ ve ../public/seyir-defteri/data/) dururken bu adıma ihtiyaç yoktur. Hangi klasörden çağrıldığı fark etmez.
import fs from 'fs';
import { fileURLToPath } from 'url';
const RAW = fileURLToPath(new URL('../raw/', import.meta.url));
const BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';
const FILES = ['ne_50m_admin_0_map_units', 'ne_50m_admin_0_countries', 'ne_10m_admin_1_states_provinces'];
fs.mkdirSync(RAW, { recursive: true });
for (const f of FILES) {
  const out = RAW + f + '.geojson';
  if (fs.existsSync(out) && fs.statSync(out).size > 1e6) { console.log('var:', 'raw/' + f + '.geojson'); continue; }
  process.stdout.write('indiriliyor: ' + f + ' … ');
  const r = await fetch(BASE + f + '.geojson');
  if (!r.ok) throw new Error(f + ' indirilemedi: HTTP ' + r.status);
  fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
  console.log((fs.statSync(out).size / 1e6).toFixed(1) + ' MB');
}
