import { norm, stops, type Chapter, type Log, type Place } from './model';
import type { VisitLog } from './visits';

// GeoNames identifier, display name, coordinates, administrative area, optional alternate name.
export type GazetteerRow = [number, string, number, number, string, string?];
export type CityRow = {
  source: GazetteerRow;
  place?: Place;
  grouped: boolean;
  name: string;
  search: string;
  detail: string;
};
export type Selection = { country?: boolean; add: GazetteerRow[]; remove: string[] };
export type Changes = Record<string, Selection>;

export function chapterPoints(chapter: Chapter) {
  return [
    ...chapter.frames.flatMap((frame) => (frame.point ? [frame.point] : [])),
    ...chapter.trips.flatMap((trip) => trip.stops),
  ];
}

export function cityKey(row: GazetteerRow) {
  return row[0] || row[2] + ',' + row[3];
}

export function matchedCities(rows: GazetteerRow[], places: Place[], provinceOf?: (p: Place) => string) {
  const taken = new Map<GazetteerRow, Place>();
  const grouped = new Set<GazetteerRow>();
  const ids = new Map(rows.map((row) => [row[0], row]));
  const provinces = new Map(rows.map((row) => [norm(row[1]), row]));
  for (const p of places.filter((p) => p.k === 'c').sort((a, b) => Number(!!b.geoId) - Number(!!a.geoId))) {
    const prior = p.geoId ? ids.get(p.geoId) : undefined;
    if (prior) {
      if (taken.has(prior)) grouped.add(prior);
      taken.set(prior, p);
      continue;
    }
    const name = norm(p.n);
    if (provinceOf) {
      // A district visit counts towards its province without moving or removing the original pin.
      const row = provinces.get(name) ?? provinces.get(norm(provinceOf(p)));
      if (row) {
        if (taken.has(row) || (name !== norm(row[1]) && name !== norm(row[5] || ''))) grouped.add(row);
        taken.set(row, p);
      }
      continue;
    }
    let best: GazetteerRow | undefined;
    let distance = Infinity;
    for (const row of rows) {
      const km = 111 * Math.hypot(row[2] - p.lat, (row[3] - p.lng) * Math.cos((p.lat * Math.PI) / 180));
      if (km > 30) continue;
      const same = norm(row[1]) === name || norm(row[5] || '') === name;
      if (!same && km > 0.35) continue;
      const score = km + (same ? 0 : 31);
      if (score >= distance) continue;
      best = row;
      distance = score;
    }
    if (best) {
      if (taken.has(best)) grouped.add(best);
      taken.set(best, p);
    }
  }
  const merged: CityRow[] = [];
  const counts = new Map<string, number>();
  function put(source: GazetteerRow, place?: Place) {
    const name = source[1];
    const search = norm([name, source[5]].join(' '));
    counts.set(name, (counts.get(name) ?? 0) + 1);
    merged.push({ source, place, grouped: grouped.has(source), name, search, detail: '' });
  }
  rows.forEach((row) => put(row, taken.get(row)));
  for (const item of merged) {
    const row = item.source;
    if (counts.get(item.name)! > 1)
      item.detail = [row[4], row[2].toFixed(2) + '°, ' + row[3].toFixed(2) + '°'].filter(Boolean).join(' · ');
  }
  const collator = new Intl.Collator('tr');
  return merged.sort((a, b) => collator.compare(a.name, b.name) || collator.compare(a.detail, b.detail));
}

export function marked(log: Log, cc: string, choice?: Selection) {
  return !!choice?.add.length || (choice?.country ?? log.countries[cc]?.s === 'v');
}

// Apply all checkboxes to one snapshot. Retain the original IDs referenced by photos and trips.
export function applyChoices(log: VisitLog, changes: Changes, locked: Set<string>): VisitLog {
  const result = {
    ...log,
    countries: { ...log.countries },
    places: [...log.places],
    cache: { ...log.cache },
  };
  for (const [cc, choice] of Object.entries(changes)) {
    const removed = new Set(choice.remove);
    for (const id of choice.remove) {
      const old = log.places.find((p) => p.id === id);
      if (!old || old.cc !== cc || old.k !== 'c' || old.also?.length || locked.has(id))
        throw Error('Bağlantılı şehir değiştirilemez. Seçimlerini kontrol et.');
    }
    result.places = result.places.filter((p) => !removed.has(p.id));
    if (!marked(log, cc, choice)) {
      if (stops(result, cc).length || cc === log.owner.home.cc || locked.has(cc) || log.countries[cc]?.note)
        throw Error('Ülkenin bağlı kayıtları var. Seçimlerini kontrol et.');
      delete result.countries[cc];
      continue;
    }
    result.countries[cc] = { ...log.countries[cc], s: 'v' };
    const current = stops(result, cc).filter((p) => p.k === 'c');
    const ids = new Set(current.map((p) => p.geoId));
    const coords = new Set(current.map((p) => p.lat + ',' + p.lng));
    for (const [geoId, n, lat, lng] of choice.add) {
      if (!n || n.length > 60 || Math.abs(lat) > 90 || Math.abs(lng) > 180 || !Number.isFinite(lat + lng))
        throw Error(n + ' için şehir bilgisi geçersiz.');
      const key = lat + ',' + lng;
      // Different towns can share rounded coordinates. Prefer stable IDs where available.
      if (geoId ? ids.has(geoId) : coords.has(key)) continue;
      ids.add(geoId);
      coords.add(key);
      result.places.push({ id: 'p' + result.nextId++, cc, n, lat, lng, k: 'c', ...(geoId ? { geoId } : {}) });
    }
  }
  return result;
}
