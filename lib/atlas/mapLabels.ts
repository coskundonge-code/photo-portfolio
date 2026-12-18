import { Lang, order, world } from './model';

type XY = [number, number];
export const countryZoom = 1.06;
export const cityZoom = 5;

// Larger countries get the first available space within each priority group.
const countries = [...world].sort((a, b) => (b.ar ?? 0) - (a.ar ?? 0));
export function countryLabels(
  lang: Lang,
  project: (p: XY) => XY | null,
  visited: (cc: string) => boolean,
  width: number,
  height: number,
  font: number,
  zoom: number,
) {
  const out: { cc: string; x: number; y: number; seen: boolean; label: boolean }[] = [];
  const used: { x: number; y: number; half: number }[] = [];
  const sorted = countries
    .map((m) => ({
      m,
      rank: !visited(m.c) ? 0 : order.includes(m.c) ? 2 : 1,
    }))
    .sort((a, b) => b.rank - a.rank);
  for (const { m, rank } of sorted) {
    const seen = rank > 0;
    if (!seen && (m.c === 'AQ' || (m.ar ?? 0) * zoom * zoom < 600000)) continue;
    const xy = project([m.ll[1], m.ll[0]]);
    if (!xy) continue;
    const [x, y] = xy;
    if (x < 4 || y < 4 || x > width - 4 || y > height - 4) continue;
    if (out.some((p) => Math.hypot(x - p.x, y - p.y) < font)) continue;
    const half = font * (0.3 * m[lang].length + 0.7);
    const baseline = seen ? y - font : y;
    if (seen && used.some((p) => Math.abs(x - p.x) < p.half && Math.abs(y - p.y) < font * 0.9)) continue;
    const label =
      (zoom >= 2.5 || (m.ar ?? 0) >= 5000) &&
      x > half &&
      x < width - half &&
      baseline > font &&
      baseline < height - font &&
      !used.some((p) => Math.abs(x - p.x) < half + p.half && Math.abs(baseline - p.y) < font * 1.75) &&
      !out.some((p) => p.seen && Math.abs(x - p.x) < half && Math.abs(baseline - p.y) < font * 0.85);
    if (label) used.push({ x, y: baseline, half });
    if (seen || label) out.push({ cc: m.c, x, y, seen, label });
  }
  return out;
}

// Both the SVG atlas and the globe place stop names just to the right of a marker.
export function cityLabelSpace(width: number, font: number) {
  const boxes: { left: number; right: number; y: number }[] = [];
  return (x: number, y: number, name: string) => {
    const right = x + font * (1.3 + name.length * 0.58);
    if (right > width || boxes.some((p) => Math.abs(p.y - y) < font * 1.6 && x < p.right && right > p.left))
      return false;
    boxes.push({ left: x - font * 0.6, right, y });
    return true;
  };
}
