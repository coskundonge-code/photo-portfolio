'use client';

import { useState, useEffect, type FormEvent } from 'react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { getSettings } from '@/lib/supabase';
import { emailDraft, instagramHandle } from '@/lib/contact';
import { useLanguage } from '@/lib/language';
import type { Settings } from '@/lib/types';
import { Loader2 } from 'lucide-react';

const subjects = ['photography', 'travel', 'permission', 'collaboration', 'other'];

export default function ContactPage() {
  const { t, language } = useLanguage();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      setSettings(await getSettings());
      setLoading(false);
    };
    loadData();
  }, []);

  const email = settings?.email?.trim();
  const instagram = instagramHandle(settings?.instagram);

  function openDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email) return;
    const fields = new FormData(event.currentTarget);
    const field = (name: string) => String(fields.get(name) || '').trim();
    const subject = t('contact.' + field('subject'));
    window.location.href = emailDraft(email, subject, field('message'), field('name'), field('email'));
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-neutral-400" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-white" lang={language}>
      <Navigation settings={settings} />

      <section className="pt-28 pb-20">
        <div className="max-w-3xl mx-auto px-4 lg:px-8">

          <h1 className="text-4xl lg:text-5xl font-light mb-6 tracking-wide text-center">
            {t('contact.title')}
          </h1>

          <p className="text-neutral-500 text-center mb-16 max-w-xl mx-auto">
            {t('contact.subtitle')}
          </p>

          <div className="grid md:grid-cols-2 gap-12">

            {/* Sol: İletişim Bilgileri */}
            <div>
              <h2 className="text-lg font-medium mb-6">{t('contact.contactInfo')}</h2>

              <div className="space-y-6">
                {email && (
                  <div>
                    <p className="text-sm text-neutral-500 mb-1">{t('contact.email')}</p>
                    <a
                      href={`mailto:${email}`}
                      className="text-black hover:underline break-words"
                    >
                      {email}
                    </a>
                  </div>
                )}

                {instagram && (
                  <div>
                    <p className="text-sm text-neutral-500 mb-1">Instagram</p>
                    <a
                      href={`https://instagram.com/${instagram}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-black hover:underline"
                    >
                      @{instagram}
                    </a>
                  </div>
                )}

                {settings?.linkedin && (
                  <div>
                    <p className="text-sm text-neutral-500 mb-1">LinkedIn</p>
                    <a
                      href={settings.linkedin.startsWith('http') ? settings.linkedin : `https://linkedin.com/in/${settings.linkedin}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-black hover:underline"
                    >
                      {t('about.linkedinProfile')}
                    </a>
                  </div>
                )}
              </div>

              <div className="mt-10 pt-8 border-t border-neutral-200">
                <h3 className="font-medium mb-4">{t('contact.photoInfo')}</h3>
                <p className="text-sm text-neutral-500 leading-relaxed">
                  {t('contact.photoInfoText')}
                </p>
              </div>
            </div>

            {/* Sağ: İletişim Formu */}
            <div>
              <h2 className="text-lg font-medium mb-6">{t('contact.sendMessage')}</h2>

              <form className="space-y-5" onSubmit={openDraft}>
                <div>
                  <label htmlFor="contact-name" className="block text-sm text-neutral-600 mb-2">
                    {t('contact.yourName')}
                  </label>
                  <input
                    id="contact-name"
                    name="name"
                    autoComplete="name"
                    type="text"
                    required
                    className="w-full px-4 py-3 border border-neutral-200 focus:border-black outline-none transition-colors"
                    placeholder={t('contact.namePlaceholder')}
                  />
                </div>

                <div>
                  <label htmlFor="contact-email" className="block text-sm text-neutral-600 mb-2">
                    {t('contact.email')}
                  </label>
                  <input
                    id="contact-email"
                    name="email"
                    autoComplete="email"
                    type="email"
                    required
                    className="w-full px-4 py-3 border border-neutral-200 focus:border-black outline-none transition-colors"
                    placeholder={t('contact.emailPlaceholder')}
                  />
                </div>

                <div>
                  <label htmlFor="contact-subject" className="block text-sm text-neutral-600 mb-2">
                    {t('contact.subject')}
                  </label>
                  <select
                    id="contact-subject"
                    name="subject"
                    required
                    defaultValue=""
                    className="w-full px-4 py-3 border border-neutral-200 focus:border-black outline-none transition-colors bg-white"
                  >
                    <option value="" disabled>{t('contact.selectSubject')}</option>
                    {subjects.map((subject) => (
                      <option key={subject} value={subject}>{t('contact.' + subject)}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-sm text-neutral-600 mb-2">
                    {t('contact.yourMessage')}
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    required
                    rows={5}
                    className="w-full px-4 py-3 border border-neutral-200 focus:border-black outline-none transition-colors resize-none"
                    placeholder={t('contact.messagePlaceholder')}
                  />
                </div>

                <button
                  type="submit"
                  disabled={!email}
                  aria-describedby="contact-hint"
                  className="w-full py-4 bg-black text-white text-sm tracking-wide hover:bg-neutral-800 transition-colors disabled:opacity-50"
                >
                  {t('contact.openDraft')}
                </button>
                <p id="contact-hint" className="text-sm text-neutral-500 leading-relaxed">
                  {t(email ? 'contact.draftHint' : 'contact.unavailable')}
                </p>
              </form>
            </div>
          </div>
        </div>
      </section>

      <Footer settings={settings} />
    </main>
  );
}
