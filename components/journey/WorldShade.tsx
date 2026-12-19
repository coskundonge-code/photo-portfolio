'use client';
import { useEffect, useState } from 'react';
import { geoNaturalEarth1, geoPath, type GeoProjection } from 'd3-geo';
import { geography } from '@/lib/atlas/geography';
import { byCode } from '@/lib/atlas/model';

export const MAP_W = 1000,
  MAP_H = 486;
export type Shape = { cc: string; d: string };
export type World = { shapes: Shape[]; projection: GeoProjection; has: Set<string> };

// Antarktika haritaya alınmaz: kartın alt bandını boşuna kaplar.
let world: Promise<World> | undefined;
export function worldShapes() {
  return (world ||= geography()
    .then((fc) => {
      const land = { ...fc, features: fc.features.filter((f) => f.properties.cc !== 'AQ') };
      const projection = geoNaturalEarth1().fitSize([MAP_W, MAP_H], land);
      const path = geoPath(projection).digits(1);
      const shapes = land.features.map((f) => ({ cc: f.properties.cc, d: path(f) || '' })).filter((s) => s.d);
      return { shapes, projection, has: new Set(shapes.map((s) => s.cc)) };
    })
    .catch((e) => {
      world = undefined;
      throw e;
    }));
}

/** Haritada görünmeyecek kadar küçük ülkeler (ya da çizimi olmayanlar) nokta ile gösterilir. */
export function smallDots(w: World, codes: string[]) {
  const dots: { cc: string; x: number; y: number }[] = [];
  for (const cc of codes) {
    const c = byCode[cc];
    const ll = c?.ll as number[] | undefined;
    if (!ll || (w.has.has(cc) && (c.ar ?? 0) >= 15000)) continue;
    const p = w.projection([ll[1], ll[0]]);
    if (p) dots.push({ cc, x: Math.round(p[0] * 10) / 10, y: Math.round(p[1] * 10) / 10 });
  }
  return dots;
}

export function useWorld() {
  const [w, set] = useState<World>();
  useEffect(() => {
    let live = true;
    worldShapes()
      .then((x) => live && set(x))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return w;
}
