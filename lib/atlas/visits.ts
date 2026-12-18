import shared from '@/seyir-defteri/src/shared.js';
import { geoBounds, geoContains, geoDistance } from 'd3-geo';
import { feature } from 'topojson-client';
import { byCode, initial, localVisitsKey, Log, norm, Place, stops } from './model';
import type { GazetteerRow } from './checklist';

// Keep the complete owner record, including private plans and the map's next place id.
export type VisitLog = Log & { v: number; nextId: number; plans: unknown[] };
export type VisitRecord = { rev: number; data: VisitLog };
export type CityData = Pick<Place, 'n' | 'lat' | 'lng'> & { id?: string };
const owner = '/api/seyir-defteri/sahip';
const seed = initial as VisitLog;
const geo = { geoBounds, geoContains, geoDistance };
type Index = { list: { n: string }[] };
const SD = shared as unknown as {
  regionIndex: (d3: typeof geo, topo: { feature: typeof feature }, data: unknown) => Index;
  locate: (d3: typeof geo, index: Index, lat: number, lng: number) => number;
  autoLevel: (
    area: number | null | undefined,
    home: boolean,
    count: number,
    total: number,
    places: number,
  ) => number;
};

export type CityCatalog = {
  cities: Record<string, GazetteerRow[]>;
  provinceOf: (p: Place) => string;
};
let catalog: Promise<CityCatalog> | undefined;
export function getCityCatalog() {
  if (!catalog) {
    catalog = fetch('/seyir-defteri/data/visit-cities.json')
      .then(async (response) => {
        if (!response.ok) throw Error();
        const { cities, provinces } = await response.json();
        if (cities?.TR?.length !== 81) throw Error();
        const tr = SD.regionIndex(geo, { feature }, provinces);
        return {
          cities,
          provinceOf: (p: Place) => tr.list[SD.locate(geo, tr, p.lat, p.lng)]?.n ?? '',
        };
      })
      .catch((error) => {
        catalog = undefined;
        throw error;
      });
  }
  return catalog;
}

export async function readVisits(local: boolean): Promise<VisitRecord> {
  let record;
  if (local) {
    record = JSON.parse(localStorage.getItem(localVisitsKey) || 'null') || { rev: 0, data: seed };
  } else {
    const res = await fetch(owner, { cache: 'no-store' });
    if (!res.ok) throw new Error('Defter okunamadı.');
    record = await res.json();
    if (record.auth || record.off) throw new Error('Yönetici oturumunu ve kayıt bağlantısını kontrol et.');
    if (record.rev === 0 && record.data === null) record.data = seed;
  }
  const { rev, data } = record;
  if (
    !Number.isSafeInteger(rev) ||
    rev < 0 ||
    data?.v !== 1 ||
    !data.countries ||
    !data.owner?.home ||
    !Array.isArray(data.places) ||
    !Array.isArray(data.plans) ||
    !Number.isSafeInteger(data.nextId)
  ) {
    throw new Error('Defterin tamamı okunamadı. Mevcut kayıtlar korundu.');
  }
  return { rev, data };
}

export function withVisit(log: VisitLog, cc: string, city?: CityData): VisitLog {
  if (!Object.hasOwn(byCode, cc)) throw new Error('Ülke seç.');
  const visited = log.countries[cc]?.s === 'v';
  const updated = { ...log, cache: { ...log.cache } };
  if (!city) {
    if (visited) throw new Error('Bu ülke zaten kayıtlı.');
    updated.countries = { ...log.countries, [cc]: { ...log.countries[cc], s: 'v' } };
  } else {
    const n = city.n.trim().replace(/\s+/g, ' ');
    if (
      !visited ||
      !n ||
      n.length > 60 ||
      !Number.isFinite(city.lat) ||
      Math.abs(city.lat) > 90 ||
      !Number.isFinite(city.lng) ||
      Math.abs(city.lng) > 180
    )
      throw new Error('Şehir adını ve koordinatları kontrol et.');
    const values = { n, lat: +city.lat.toFixed(3), lng: +city.lng.toFixed(3) };
    if (
      stops(log, cc).some(
        (p) =>
          p.id !== city.id &&
          p.k === 'c' &&
          (norm(p.n) === norm(n) || (p.lat === values.lat && p.lng === values.lng)),
      )
    ) {
      throw new Error('Bu şehir zaten kayıtlı.');
    }
    if (city.id) {
      const old = log.places.find((p) => p.id === city.id && p.cc === cc && p.k === 'c');
      if (!old) throw new Error('Şehir bulunamadı.');
      const geoId = old.lat === values.lat && old.lng === values.lng ? old.geoId : undefined;
      updated.places = log.places.map((p) => (p === old ? { ...p, ...values, geoId } : p));
    } else {
      const id = 'p' + updated.nextId++;
      updated.places = [...log.places, { ...values, cc, id, k: 'c' }];
    }
  }
  return updated;
}

// Use the same region boundaries and scoring as Haritam. Never leave stale counts on a changed country.
let regions: Record<string, unknown> | undefined;
async function refreshCoverage(log: VisitLog, cc: string) {
  if (!regions) {
    const res = await fetch('/seyir-defteri/data/regions.json');
    if (!res.ok) throw new Error('Bölge haritası yüklenemedi. Tekrar dene.');
    regions = (await res.json()) as Record<string, unknown>;
  }
  const points = stops(log, cc);
  const index = regions[cc] ? SD.regionIndex(geo, { feature }, regions[cc]) : null;
  const touched = new Set<number>();
  if (index)
    for (const p of points) {
      const i = SD.locate(geo, index, p.lat, p.lng);
      if (i >= 0) touched.add(i);
    }
  const total = index?.list.length ?? 0;
  log.cache[cc] = [
    touched.size,
    total,
    SD.autoLevel(byCode[cc].ar, log.owner.home.cc === cc, touched.size, total, points.length),
  ];
}

export async function saveVisit(record: VisitRecord, local: boolean, cc: string, city?: CityData) {
  const data = withVisit(record.data, cc, city);
  const affected = city?.id ? (data.places.find((p) => p.id === city.id)?.also ?? []) : [];
  return saveVisitChanges(record, local, data, [cc, ...affected]);
}

export async function saveVisitChanges(
  record: VisitRecord,
  local: boolean,
  data: VisitLog,
  affected: string[],
) {
  for (const code of affected) {
    if (data.countries[code]?.s === 'v') await refreshCoverage(data, code);
    else delete data.cache[code];
  }
  const conflict = 'Defter başka bir pencerede değişti. Listeyi yenileyip tekrar dene.';
  if (local) {
    if ((await readVisits(true)).rev !== record.rev) throw new Error(conflict);
    const next = { data, rev: record.rev + 1 };
    localStorage.setItem(localVisitsKey, JSON.stringify(next));
    return next;
  }
  const res = await fetch(owner, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ base: record.rev, state: data }),
  });
  if (res.status === 409) throw new Error(conflict);
  if (!res.ok) throw new Error('Değişiklik kaydedilemedi. Oturumunu ve bağlantını kontrol et.');
  const { rev } = await res.json();
  if (!Number.isSafeInteger(rev) || rev <= record.rev)
    throw new Error('Kayıt doğrulanamadı. Listeyi yenile.');
  return { data, rev: rev as number };
}
