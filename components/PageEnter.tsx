'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

// Site içinde bir sayfadan ötekine geçince yeni sayfa yumuşakça belirir.
// İlk açılışta (sunucudan gelen sayfa) ve galeride (kendi giriş hareketi var) uygulanmaz.
let hydrated = false;
export default function PageEnter({ children }: { children: ReactNode }) {
  const [enter] = useState(() => hydrated);
  const gallery = usePathname().startsWith('/gallery');
  useEffect(() => {
    hydrated = true;
  }, []);
  return <div className={enter && !gallery ? 'cd-enter' : undefined}>{children}</div>;
}
