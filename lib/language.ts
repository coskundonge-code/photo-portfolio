'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import en from './translations/en.json';
import tr from './translations/tr.json';

type Language = 'en' | 'tr';

const translations = { en, tr };

interface LanguageState {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

function translate(lang: Language, key: string): string {
  const keys = key.split('.');
  let value: any = translations[lang];

  for (const k of keys) {
    if (value && typeof value === 'object' && k in value) {
      value = value[k];
    } else {
      // Fallback to English if key not found
      value = translations['en'];
      for (const fallbackKey of keys) {
        if (value && typeof value === 'object' && fallbackKey in value) {
          value = value[fallbackKey];
        } else {
          return key; // Return key if not found
        }
      }
      break;
    }
  }

  return typeof value === 'string' ? value : key;
}

// Her dilin sabit bir t'si var ve t, store'un anlık dilini değil kendi dilini kullanır.
// Hidrasyon sırasında React bileşenlere sunucu anlık görüntüsünü (language: 'en') verir;
// t get() ile anlık dili okusaydı Suspense içinde sonradan hidrate olan bir bileşen
// kaydedilmiş Türkçeyi çizer ve sunucu HTML'iyle uyuşmazdı.
const translators: Record<Language, (key: string) => string> = {
  en: (key) => translate('en', key),
  tr: (key) => translate('tr', key),
};

export const useLanguage = create<LanguageState>()(
  persist(
    (set) => ({
      language: 'en',
      t: translators.en,
      setLanguage: (lang: Language) => set({ language: lang, t: translators[lang] }),
    }),
    {
      name: 'language-storage',
      partialize: (state) => ({ language: state.language }),
      merge: (persisted, current) => {
        const saved = (persisted as { language?: unknown } | undefined)?.language;
        const language: Language = saved === 'tr' || saved === 'en' ? saved : current.language;
        return { ...current, language, t: translators[language] };
      },
      // Kaydedilmiş dil store oluşturulurken değil, sayfa hidrate olduktan sonra
      // Providers içinde rehydrate() ile okunur: sunucu her zaman İngilizce çizer,
      // istemcinin ilk render'ı da İngilizce olmalı ki React sunucu HTML'ini atmasın.
      skipHydration: true,
    }
  )
);
