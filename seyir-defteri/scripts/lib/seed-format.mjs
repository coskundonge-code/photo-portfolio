// Seyir Defteri — başlangıç verisini (seed) git farkı okunur biçimde yazar:
// her ülke, yer, plan ve kapsama kaydı kendi satırında. Aynı veri her zaman aynı metni üretir.
const ORDER = ['v', 'rev', 'owner', 'countries', 'places', 'plans', 'cache', 'nextId'];
const j = (x) => JSON.stringify(x);
const lines = (rows) => (rows.length ? '\n' + rows.join(',\n') + '\n' : '');
export function formatSeed(seed) {
  const keys = ORDER.filter((k) => k in seed).concat(Object.keys(seed).filter((k) => !ORDER.includes(k)).sort());
  const parts = keys.map((k) => {
    const v = seed[k];
    if ((k === 'countries' || k === 'cache') && v && typeof v === 'object' && !Array.isArray(v)) return j(k) + ':{' + lines(Object.keys(v).map((c) => j(c) + ':' + j(v[c]))) + '}';
    if ((k === 'places' || k === 'plans') && Array.isArray(v)) return j(k) + ':[' + lines(v.map(j)) + ']';
    return j(k) + ':' + j(v);
  });
  return '{\n' + parts.join(',\n') + '\n}\n';
}
