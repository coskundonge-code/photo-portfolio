'use client';

import { AuthProvider } from '@/lib/auth';
import { useLanguage } from '@/lib/language';
import { ReactNode, useEffect } from 'react';

export default function Providers({ children }: { children: ReactNode }) {
  // Kaydedilmiş dili (localStorage 'language-storage') ilk render'dan sonra uygula.
  useEffect(() => {
    useLanguage.persist.rehydrate();
  }, []);

  return (
    <AuthProvider>
      {children}
    </AuthProvider>
  );
}
