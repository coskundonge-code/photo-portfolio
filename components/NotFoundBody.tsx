'use client';

import Link from 'next/link';
import { useLanguage } from '@/lib/language';

// "Sayfa bulunamadı" ekranının metni. Dil, sitenin TR/EN seçimini izler.
export default function NotFoundBody() {
  const { t } = useLanguage();
  return (
    <section className="flex-1 flex items-center justify-center px-6 pt-32 pb-20">
      <div className="max-w-xl text-center">
        <p className="text-xs tracking-[0.35em] text-neutral-400 mb-6">404</p>
        <h1 className="text-4xl lg:text-5xl font-light tracking-wide mb-6">{t('notFound.title')}</h1>
        <p className="text-neutral-600 leading-relaxed mb-10">{t('notFound.text')}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="px-6 py-3 bg-neutral-900 text-white text-sm tracking-wide hover:bg-neutral-700 transition-colors"
          >
            {t('notFound.map')}
          </Link>
          <Link
            href="/gallery"
            className="px-6 py-3 border border-neutral-300 text-sm tracking-wide hover:border-neutral-900 transition-colors"
          >
            {t('notFound.gallery')}
          </Link>
        </div>
      </div>
    </section>
  );
}
