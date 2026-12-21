import { countryStops } from './countryStops';
import { calendarOrder, localPlanKey, planChange, type Plan } from './plans';
import { norm } from './model';

// Bir rotadaki durak adları: "Tahiti · Moʻorea · Bora Bora" → ["Tahiti", "Moʻorea", "Bora Bora"].
export function stopNames(city: string) {
  return city
    .split(/\s*[·,;→|\n–—]\s*|\s+-\s+/)
    .map((part) => part.trim())
    .filter(Boolean);
}

export function hasStop(plan: Plan, name: string) {
  return stopNames(plan.city).some((part) => norm(part) === norm(name));
}

export function addStop(entries: Plan[], cc: string, name: string) {
  if (entries.some((p) => p.cc === cc && hasStop(p, name))) return entries;
  // Never append silently to a published or scheduled trip. Group new picks by country.
  const target = entries.find(
    (p) =>
      p.cc === cc &&
      p.list === 'trip' &&
      !p.share &&
      !p.month &&
      !p.note &&
      p.city.length + name.length + 3 <= 96,
  );
  if (target)
    return entries.map((p) =>
      p === target ? { ...p, city: [p.city, name].filter(Boolean).join(' · ') } : p,
    );
  if (entries.length >= 100) throw Error('Plan sınırına ulaştın. Önce planlarını düzenle.');
  return [...entries, { cc, city: name, month: '', note: '', share: false, list: 'trip' as const }];
}

const api = '/api/seyir-defteri/atlas';
const readError = 'Planlar okunamadı. Oturumunu kontrol et ve tekrar dene.';
export async function saveMapStop(local: boolean, cc: string, index: number) {
  const stop = countryStops[cc]?.[index];
  if (!stop || !Number.isInteger(index)) throw Error('Durak bulunamadı.');
  let source;
  if (local) source = JSON.parse(localStorage.getItem(localPlanKey) || '{"rev":0,"entries":[]}');
  else {
    const response = await fetch(api + '?plans=1', { cache: 'no-store' });
    if (!response.ok) throw Error(readError);
    source = (await response.json()).planner;
  }
  const parsed = planChange.safeParse({ ...source, kind: 'plans' });
  if (!parsed.success) throw Error(readError);
  const { entries, rev } = parsed.data;
  const next = addStop(entries, cc, stop.n);
  if (next === entries) return 'existing';
  const data = planChange.parse({ kind: 'plans', rev, entries: calendarOrder(next) });
  if (local) {
    localStorage.setItem(localPlanKey, JSON.stringify({ rev: rev + 1, entries: data.entries }));
  } else {
    const response = await fetch(api, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (response.status === 409) throw Error('Planın başka bir pencerede değişti. Tekrar eklemeyi dene.');
    if (!response.ok) throw Error('Durak kaydedilemedi. Tekrar dene.');
  }
  return 'added';
}
