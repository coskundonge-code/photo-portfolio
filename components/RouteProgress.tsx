'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

// Sayfalar arası geçişte üstte ince bir çizgi: tıklanınca ilerler, yeni sayfa gelince tamamlanıp kaybolur.
// Yalnız başka bir sayfaya giden bağlantılarda çalışır; aynı sayfadaki # geçişleri ve yeni sekmeler sayılmaz.
type State = 'idle' | 'run' | 'done';
export default function RouteProgress() {
  const path = usePathname();
  const [state, set] = useState<State>('idle');
  const stuck = useRef<number>();
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || !a.href || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      set('run');
      // Geçiş bir sebeple gerçekleşmezse çizgi asılı kalmasın.
      window.clearTimeout(stuck.current);
      stuck.current = window.setTimeout(() => set('done'), 10000);
    };
    document.addEventListener('click', click, true);
    return () => {
      document.removeEventListener('click', click, true);
      window.clearTimeout(stuck.current);
    };
  }, []);
  useEffect(() => {
    window.clearTimeout(stuck.current);
    set((s) => (s === 'run' ? 'done' : s));
  }, [path]);
  useEffect(() => {
    if (state !== 'done') return;
    const t = window.setTimeout(() => set('idle'), 500);
    return () => window.clearTimeout(t);
  }, [state]);
  return <div className="cd-progress" data-state={state} aria-hidden="true" />;
}
