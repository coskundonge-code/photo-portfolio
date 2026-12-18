'use client';

import { AuthProvider } from '@/lib/auth';
import { openingLanguage, useLanguage } from '@/lib/language';
import { usePathname } from 'next/navigation';
import { ReactNode, useEffect } from 'react';

export default function Providers({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const language = useLanguage((s) => s.language);
  useEffect(() => {
    useLanguage.getState().setLanguage(openingLanguage());
  }, []);
  useEffect(() => {
    const admin = pathname.startsWith('/admin') || pathname === '/seyir-defteri/atolye';
    document.documentElement.lang = admin ? 'tr' : language;
  }, [language, pathname]);

  return (
    <AuthProvider>
      {children}
    </AuthProvider>
  );
}
