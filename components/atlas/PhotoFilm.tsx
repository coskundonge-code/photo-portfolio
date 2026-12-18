'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  X,
  Expand,
  Shrink,
  RotateCcw,
  Maximize,
  Minimize,
} from 'lucide-react';
import './film.css';
import { Frame, Lang, picture } from '@/lib/atlas/model';

type Props = { frames: Frame[]; title: string; l: Lang; label: string };
const duration = 6200;
// Focus points for the editorial selection in cover mode. Fit mode always shows the full frame.
const focus: Record<string, string> = {
  'web-9': '50% 52%',
  'web-11': '47% 40%',
  'web-13': '74% 36%',
  'web-33': '55% 47%',
  'web-3': '48% 44%',
  'web-16': '39% 46%',
  'web-44': '52% 31%',
  'web-1': '54% 45%',
  'web-18': '43% 54%',
  'web-2': '43% 36%',
  'web-58': '48% 29%',
  'web-55': '48% 52%',
  'web-71': '37% 34%',
  'web-92': '57% 45%',
  'web-90': '46% 30%',
  'web-94': '42% 48%',
  'web-69': '40% 33%',
  'web-68': '45% 50%',
  'web-93': '58% 47%',
};

// Request native fullscreen in the click handler. The dialog also covers the viewport
// on browsers that do not support the Fullscreen API, including mobile Safari.
export default function PhotoFilm({ frames, title, l, label }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const ownsScreen = useRef(false);
  const [opened, open] = useState(false);
  const [full, fullscreen] = useState(false);
  const [fill, crop] = useState(true);
  const [index, select] = useState(0);
  const [running, play] = useState(true);
  const [show, controls] = useState(true);
  const [error, failed] = useState(false);
  const [visible, paint] = useState<Frame[]>([]);
  const hide = useRef<number>();
  const touch = useRef<[number, number]>();
  const current = frames[index],
    last = index === frames.length - 1,
    tr = l === 'tr';
  const ready = !!current && current.id === visible.at(-1)?.id;
  const url = (f: Frame) => picture(f.url, 2400);
  function wake() {
    window.clearTimeout(hide.current);
    controls(true);
    hide.current = window.setTimeout(() => controls(false), 2400);
  }
  function enter() {
    if (!document.fullscreenEnabled || document.fullscreenElement) return;
    ownsScreen.current = true;
    document.documentElement.requestFullscreen().catch(() => {
      ownsScreen.current = false;
    });
  }
  function leave() {
    if (ownsScreen.current && document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    ownsScreen.current = false;
  }
  function start() {
    select(0);
    paint([]);
    failed(false);
    play(true);
    crop(true);
    open(true);
    dialog.current?.showModal();
    enter();
    wake();
  }
  function close() {
    window.clearTimeout(hide.current);
    leave();
    open(false);
    paint([]);
    play(false);
  }
  useEffect(() => {
    function screenChanged() {
      fullscreen(!!document.fullscreenElement);
      if (!document.fullscreenElement) ownsScreen.current = false;
    }
    function background() {
      if (document.hidden) play(false);
    }
    document.addEventListener('fullscreenchange', screenChanged);
    document.addEventListener('visibilitychange', background);
    return () => {
      window.clearTimeout(hide.current);
      leave();
      document.removeEventListener('fullscreenchange', screenChanged);
      document.removeEventListener('visibilitychange', background);
    };
  }, []);
  // Keep the previous photograph on screen until the requested one is decoded.
  useEffect(() => {
    if (!opened || !current) return;
    let live = true;
    failed(false);
    const img = new Image();
    img.src = url(current);
    img
      .decode()
      .then(() => {
        if (!live) return;
        paint((old) => (old.at(-1)?.id === current.id ? old : [...old.slice(-1), current]));
        const next = frames[index + 1];
        if (next) {
          const preload = new Image();
          preload.src = url(next);
        }
      })
      .catch(() => {
        if (live) {
          failed(true);
          play(false);
        }
      });
    return () => {
      live = false;
    };
  }, [opened, current, index]);
  useEffect(() => {
    if (!opened || !ready || !running || error) return;
    const t = window.setTimeout(() => {
      if (last) play(false);
      else select(index + 1);
    }, duration);
    return () => window.clearTimeout(t);
  }, [opened, ready, running, index, last, error]);
  function go(n: number) {
    if (n >= 0 && n < frames.length) {
      select(n);
      wake();
    }
  }
  function toggle() {
    if (last && !running) select(0);
    play(!running);
    wake();
  }
  if (frames.length < 2) return null;
  const active = visible.at(-1);
  const hidden = running && !show && !error;
  return (
    <>
      <button className="at-cta at-film-launch" onClick={start}>
        <Play size={14} fill="currentColor" />
        {label}
      </button>
      <dialog
        ref={dialog}
        className={'at-dialog at-film' + (hidden ? ' is-quiet' : '') + (fill ? ' is-filled' : '')}
        aria-label={title}
        onClose={close}
        onMouseMove={wake}
        onKeyDown={(e) => {
          wake();
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            go(index - 1);
          }
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            go(index + 1);
          }
          if (e.key === ' ') {
            e.preventDefault();
            toggle();
          }
          if (e.key === 'Escape') {
            e.preventDefault();
            dialog.current?.close();
          }
        }}
      >
        {opened && (
          <>
            <div
              className="at-film-art"
              onClick={wake}
              onTouchStart={(e) => {
                const p = e.touches[0];
                touch.current = [p.clientX, p.clientY];
              }}
              onTouchEnd={(e) => {
                if (!touch.current) return;
                const p = e.changedTouches[0],
                  dx = p.clientX - touch.current[0],
                  dy = p.clientY - touch.current[1];
                if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) go(index + (dx < 0 ? 1 : -1));
                else wake();
                touch.current = undefined;
              }}
            >
              {visible.map((f) => (
                <div className="at-exposure" key={f.id} aria-hidden={f !== active}>
                  <div style={{ backgroundImage: `url("${url(f)}")` }} />
                  <img
                    style={{ objectPosition: fill ? focus[f.id] : undefined }}
                    src={url(f)}
                    alt={f[l]}
                    draggable={false}
                  />
                </div>
              ))}
            </div>
            {(!active || error) && (
              <p className="at-film-load" role="status">
                {error
                  ? tr
                    ? 'Fotoğraf yüklenemedi. Diğer kareye geçebilirsin.'
                    : 'Could not load this image. Try another frame.'
                  : tr
                    ? 'Fotoğraf yükleniyor…'
                    : 'Loading…'}
              </p>
            )}
            <div className="at-film-top" onFocus={wake}>
              <span>
                {title} <i /> {String(index + 1).padStart(2, '0')} / {frames.length}
              </span>
              <button
                aria-label={
                  fill ? (tr ? 'Tüm kadrajı göster' : 'Show full frame') : tr ? 'Ekranı doldur' : 'Fill screen'
                }
                title={
                  fill ? (tr ? 'Tüm kadrajı göster' : 'Show full frame') : tr ? 'Ekranı doldur' : 'Fill screen'
                }
                onClick={() => {
                  crop(!fill);
                  wake();
                }}
              >
                {fill ? <Shrink /> : <Expand />}
              </button>
              {document.fullscreenEnabled && (
                <button
                  aria-label={
                    full ? (tr ? 'Tam ekrandan çık' : 'Exit fullscreen') : tr ? 'Tam ekran' : 'Fullscreen'
                  }
                  onClick={() => {
                    if (full) leave();
                    else enter();
                    wake();
                  }}
                >
                  {full ? <Minimize /> : <Maximize />}
                </button>
              )}
              <button aria-label={tr ? 'Kapat' : 'Close'} onClick={() => dialog.current?.close()}>
                <X />
              </button>
            </div>
            <div className="at-filmbar" onFocus={wake}>
              <div>
                {active && (
                  <>
                    <h3>{active[l]}</h3>
                    <small>{[active.date, active.camera, active.settings].filter(Boolean).join('  ·  ')}</small>
                  </>
                )}
              </div>
              <div>
                <button disabled={!index} aria-label={tr ? 'Önceki' : 'Previous'} onClick={() => go(index - 1)}>
                  <ChevronLeft />
                </button>
                <button
                  aria-label={
                    running
                      ? tr
                        ? 'Duraklat'
                        : 'Pause'
                      : last
                        ? tr
                          ? 'Baştan oynat'
                          : 'Replay'
                        : tr
                          ? 'Oynat'
                          : 'Play'
                  }
                  onClick={toggle}
                >
                  {running ? <Pause /> : last ? <RotateCcw /> : <Play />}
                </button>
                <button disabled={last} aria-label={tr ? 'Sonraki' : 'Next'} onClick={() => go(index + 1)}>
                  <ChevronRight />
                </button>
              </div>
              <progress
                max={frames.length}
                value={index + 1}
                aria-label={tr ? 'Gösteri ilerlemesi' : 'Progress'}
              />
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
