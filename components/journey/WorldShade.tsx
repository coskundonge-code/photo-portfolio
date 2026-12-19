'use client';
import { memo, useEffect, useState } from 'react';
import { geoNaturalEarth1, geoPath, type GeoProjection } from 'd3-geo';
import { geography } from '@/lib/atlas/geography';
import { SHADES } from '@/lib/atlas/journey';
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

type Props = {
  world?: World;
  order: string[];
  levels: Record<string, number>;
  /** Boyanan ülke sayısı (açılış animasyonu); verilmezse hepsi boyalı. */
  shown?: number;
  label: string;
  className?: string;
};
function WorldShade({ world, order, levels, shown = order.length, label, className }: Props) {
  if (!world) return <div className={'jr-map-wait ' + (className || '')} aria-hidden />;
  const rank = new Map(order.map((cc, i) => [cc, i]));
  const tone = (cc: string) => {
    const i = rank.get(cc);
    return i !== undefined && i < shown ? SHADES[levels[cc] || 1] : undefined;
  };
  return (
    <svg
      className={'jr-world ' + (className || '')}
      viewBox={`0 0 ${MAP_W} ${MAP_H}`}
      role="img"
      aria-label={label}
      preserveAspectRatio="xMidYMid meet"
    >
      {world.shapes.map((s) => {
        const fill = tone(s.cc);
        return <path key={s.cc} d={s.d} data-on={fill ? '' : undefined} style={fill ? { fill } : undefined} />;
      })}
      {smallDots(world, order).map((p) => {
        const fill = tone(p.cc);
        return fill ? <circle key={p.cc} cx={p.x} cy={p.y} r={5.5} style={{ fill }} /> : null;
      })}
    </svg>
  );
}
export default memo(WorldShade);
