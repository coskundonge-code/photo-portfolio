import { useEffect, useRef, useState } from 'react';
import { clamp, makeSurface, rad, Size, start, View, wrap } from './terrain';

export type XY = [number, number];
const mid = ([x, y]: XY, [a, b]: XY): XY => [(x + a) / 2, (y + b) / 2];
const span = ([x, y]: XY, [a, b]: XY) => Math.hypot(a - x, b - y);

// Orthographic projection, with geographic north up. Refine the inverse iteratively
// when zooming so the spot under a mouse pointer stays put, even near a limb.
export function geographic([x, y]: XY, s: Size, v: View): XY | null {
  const u = (x - s.w / 2) / (s.r * v.zoom),
    t = (s.h / 2 - y) / (s.r * v.zoom);
  if (u * u + t * t > 1) return null;
  const z = Math.sqrt(Math.max(0, 1 - u * u - t * t)),
    sn = Math.sin(v.lat * rad),
    cs = Math.cos(v.lat * rad);
  return [wrap(v.lon + Math.atan2(u, z * cs - t * sn) / rad), Math.asin(clamp(t * cs + z * sn, -1, 1)) / rad];
}
function magnify(v: View, k: number, s: Size, focus?: XY) {
  const zoom = clamp(k, 0.78, 32);
  const next = { ...v, zoom };
  if (!focus || zoom === v.zoom) return next;
  const anchor = geographic(focus, s, v);
  if (!anchor) return next;
  for (let i = 0; i < 4; i++) {
    const now = geographic(focus, s, next);
    if (!now) break;
    next.lat = clamp(next.lat + anchor[1] - now[1], -89.9, 89.9);
    next.lon = wrap(next.lon + wrap(anchor[0] - now[0]));
  }
  return next;
}
function turn(v: View, x: number, y: number, r: number) {
  return {
    ...v,
    lon: wrap(v.lon - x / (r * v.zoom * rad)),
    lat: clamp(v.lat + y / (r * v.zoom * rad), -89.9, 89.9),
  };
}
function load(src: string) {
  const img = new Image();
  img.src = src;
  return img.decode().then(() => img);
}

export function useGlobe() {
  const zone = useRef<HTMLDivElement>(null),
    surface = useRef<HTMLDivElement>(null);
  const [size, resize] = useState<Size>({ w: 0, h: 0, r: 1 }),
    [view, update] = useState(start),
    [busy, moving] = useState(false);
  const [ready, loaded] = useState(false);
  const current = useRef(start),
    ignore = useRef(false),
    dimensions = useRef(size);
  const render = useRef<ReturnType<typeof makeSurface>>();
  const command = useRef<(key: string) => void>(() => {});
  useEffect(() => {
    const host = surface.current!,
      el = zone.current!;
    let live = true,
      frame = 0,
      idle = 0,
      active = false;
    const draw = () => {
      frame = 0;
      const s = dimensions.current,
        v = current.current;
      if (s.w && s.h) render.current?.render(s, v, active);
      update(v);
      moving(active);
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const change = (v: View) => {
      current.current = v;
      active = true;
      queue();
      clearTimeout(idle);
      idle = window.setTimeout(() => {
        active = false;
        queue();
      }, 140);
    };
    const observer = new ResizeObserver(() => {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      dimensions.current = { w, h, r: Math.min(w * 0.464, h * 0.46) };
      resize(dimensions.current);
      queue();
    });
    observer.observe(el);
    const prepare = () =>
      Promise.all([load('/earth/relief.jpg'), load('/earth/lights.jpg')])
        .then(([day, night]) => {
          if (!live) return;
          render.current?.dispose();
          render.current = makeSurface(host, day, night);
          host.firstChild?.addEventListener('webglcontextlost', restore);
          loaded(true);
          queue();
        })
        .catch(() => {
          if (live) loaded(false);
        });
    const restore = (e: Event) => {
      e.preventDefault();
      if (live) {
        loaded(false);
        prepare();
      }
    };
    prepare();
    const touches = new Map<number, XY>();
    let from: XY = [0, 0];
    function coords(e: MouseEvent): XY {
      const b = el.getBoundingClientRect();
      return [e.clientX - b.left, e.clientY - b.top];
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const v = current.current;
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 300 : 1);
      change(magnify(v, v.zoom * Math.exp(-clamp(delta, -260, 260) * 0.0023), dimensions.current, coords(e)));
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || touches.size >= 2) return;
      from = coords(e);
      ignore.current = touches.size > 0;
      touches.set(e.pointerId, from);
      // Capture on the original link so a tap remains a genuine native click.
      (e.target as Element).setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      const prev = touches.get(e.pointerId);
      if (!prev) return;
      const to = coords(e);
      if (!ignore.current && span(from, to) < 4) return;
      if (!el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
      ignore.current = true;
      const other = Array.from(touches).find(([id]) => id !== e.pointerId)?.[1];
      touches.set(e.pointerId, to);
      const s = dimensions.current;
      let v = current.current;
      if (other)
        v = magnify(v, (v.zoom * span(other, to)) / Math.max(1, span(other, prev)), s, mid(prev, other));
      const speed = other ? 0.5 : 1;
      change(turn(v, (to[0] - prev[0]) * speed, (to[1] - prev[1]) * speed, s.r));
    };
    const up = (e: PointerEvent) => {
      touches.delete(e.pointerId);
    };
    const click = (e: MouseEvent) => {
      if (e.detail && ignore.current) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    const block = (e: DragEvent) => e.preventDefault();
    command.current = (key) => {
      const s = dimensions.current,
        v = current.current;
      switch (key) {
        case 'Home':
          change(start);
          break;
        case '+':
        case '=':
          change(magnify(v, v.zoom * 1.5, s));
          break;
        case '-':
          change(magnify(v, v.zoom / 1.5, s));
          break;
        case 'ArrowLeft':
          change(turn(v, 55, 0, s.r));
          break;
        case 'ArrowRight':
          change(turn(v, -55, 0, s.r));
          break;
        case 'ArrowUp':
          change(turn(v, 0, 55, s.r));
          break;
        case 'ArrowDown':
          change(turn(v, 0, -55, s.r));
          break;
      }
    };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerup', up);

    el.addEventListener('click', click, true);
    el.addEventListener('dragstart', block);
    return () => {
      live = false;
      observer.disconnect();
      clearTimeout(idle);
      cancelAnimationFrame(frame);
      render.current?.dispose();
      render.current = undefined;
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('pointerup', up);

      el.removeEventListener('click', click, true);
      el.removeEventListener('dragstart', block);
    };
  }, []);
  return { zone, surface, view, size, busy, ready, command };
}
