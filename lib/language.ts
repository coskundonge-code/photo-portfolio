'use client';

import { create } from 'zustand';
import en from './translations/en.json';
import tr from './translations/tr.json';

type Language = 'en' | 'tr';

const translations = { en, tr };

interface LanguageState {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, locale?: Language) => string;
}

// A new visit or refresh opens in English. Keep a manual selection across
// same-tab links, including the classic map which loads a separate document.
export function openingLanguage(): Language {
  const explicit = new URLSearchParams(location.search).get('dil');
  if (explicit === 'en' || explicit === 'tr') return explicit;
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (navigation?.type === 'reload') return 'en';
  if (navigation?.type === 'back_forward' || document.referrer.startsWith(location.origin + '/')) {
    try {
      const saved = JSON.parse(sessionStorage.getItem('language-storage') || 'null');
      if (saved?.state?.language === 'tr') return 'tr';
    } catch { /* Storage may be disabled. */ }
  }
  return 'en';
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

// Each state carries a `t` bound to its own language. While hydrating, the hook returns the initial
// (English) state, the same one the server rendered. A `t` that read the live store would return Turkish
// there once the opening language switched, e.g. in a menu inside a later-hydrating Suspense boundary.
const translators: Record<Language, LanguageState['t']> = {
  en: (key, locale) => translate(locale || 'en', key),
  tr: (key, locale) => translate(locale || 'tr', key),
};

export const useLanguage = create<LanguageState>((set) => ({
  language: 'en',
  setLanguage: (language) => {
    try {
      sessionStorage.setItem('language-storage', JSON.stringify({ state: { language }, version: 0 }));
    } catch { /* The in-memory switch still works. */ }
    set({ language, t: translators[language] });
  },
  t: translators.en,
}));
