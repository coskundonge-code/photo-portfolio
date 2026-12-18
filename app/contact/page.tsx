'use client';

import { useState, useEffect, useRef, type FormEvent } from 'react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import { getSettings } from '@/lib/supabase';
import { contactSubjects, emailDraft, instagramHandle } from '@/lib/contact';
import { useLanguage } from '@/lib/language';
import type { Settings } from '@/lib/types';
import { Loader2 } from 'lucide-react';

const subjects = contactSubjects;
// idle: form · sending: gönderiliyor · sent: ulaştı · limit: çok sık · failed: gönderilemedi (e-posta taslağı önerilir)
type Status = 'idle' | 'sending' | 'sent' | 'limit' | 'failed';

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

  const [status, setStatus] = useState<Status>('idle');
  const [draft, setDraft] = useState('');
  const shownAt = useRef(Date.now());

  // Mesaj sunucuya gider ve yönetim panelindeki "Mesajlar" bölümüne düşer. Mesaj kaydı henüz
  // kurulmadıysa (veritabanı adımı yapılmadıysa) form eskisi gibi e-posta taslağı açar.
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status === 'sending') return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const field = (name: string) => String(fields.get(name) || '').trim();
    const mailto = email
      ? emailDraft(email, t('contact.' + field('subject')), field('message'), field('name'), field('email'))
      : '';
    setDraft(mailto);
    setStatus('sending');
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: field('name'),
          email: field('email'),
          subject: field('subject'),
          message: field('message'),
          lang: language === 'en' ? 'en' : 'tr',
          website: field('website'),
          elapsed: Date.now() - shownAt.current,
        }),
      });
      if (response.ok) {
        form.reset();
        setStatus('sent');
        return;
      }
      if (response.status === 503 && mailto) {
        setStatus('idle');
        window.location.href = mailto;
        return;
      }
      setStatus(response.status === 429 ? 'limit' : 'failed');
    } catch {
      setStatus('failed');
    }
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

              <form className="space-y-5" onSubmit={send} hidden={status === 'sent'}>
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

                {/* Botlar için tuzak alan: insanlar görmez, doldurulursa mesaj kaydedilmez. */}
                <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
                  <label htmlFor="contact-website">Website</label>
                  <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
                </div>

                <button
                  type="submit"
                  disabled={status === 'sending'}
                  aria-describedby="contact-hint"
                  className="w-full py-4 bg-black text-white text-sm tracking-wide hover:bg-neutral-800 transition-colors disabled:opacity-50"
                >
                  {t(status === 'sending' ? 'contact.sending' : 'contact.send')}
                </button>
                <div role="status" aria-live="polite">
                  {status === 'limit' && <p className="text-sm text-red-700 leading-relaxed">{t('contact.limit')}</p>}
                  {status === 'failed' && (
                    <p className="text-sm text-red-700 leading-relaxed">
                      {t('contact.failed')}{' '}
                      {draft && (
                        <a href={draft} className="underline text-black">
                          {t('contact.failedDraft')}
                        </a>
                      )}
                    </p>
                  )}
                </div>
                <p id="contact-hint" className="text-sm text-neutral-500 leading-relaxed">
                  {t('contact.hint')}
                </p>
              </form>
              {status === 'sent' && (
                <div role="status" className="border border-neutral-200 p-6">
                  <p className="text-neutral-700 leading-relaxed mb-4">{t('contact.sent')}</p>
                  <button
                    type="button"
                    onClick={() => {
                      shownAt.current = Date.now();
                      setStatus('idle');
                    }}
                    className="text-sm underline"
                  >
                    {t('contact.sendAnother')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <Footer settings={settings} />
    </main>
  );
}
