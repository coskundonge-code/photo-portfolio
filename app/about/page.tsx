'use client';

import { useState, useEffect } from 'react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import Image from 'next/image';
import { getSettings, getProjects } from '@/lib/supabase';
import cloudinaryLoader from '@/lib/cloudinaryLoader';
import { useLanguage } from '@/lib/language';
import { instagramHandle } from '@/lib/contact';
import { Settings, Project } from '@/lib/types';

// Yönetim panelinden fotoğraf yüklenmediyse depodaki portre gösterilir.
// Dosya yatay (1334×750), çerçeve dikey (4:5): yüz ve omuzlar kadrajda kalsın diye sağa kaydırılır.
// Küçük bir dosya olduğu için optimizer'dan geçirilmez (dikey kadrajda büyütüldüğünden küçültülmüş hali bulanık kalıyordu).
const BUNDLED_PORTRAIT = '/portrait.webp';
const BUNDLED_PORTRAIT_POSITION = '62% center';

export default function AboutPage() {
  const { t, language } = useLanguage();
  const [settings, setSettings] = useState<Settings | null>(null);
  const instagram = instagramHandle(settings?.instagram);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      const [settingsData, projectsData] = await Promise.all([
        getSettings(),
        getProjects()
      ]);
      setSettings(settingsData);
      setProjects(projectsData);
      setLoading(false);
    };
    loadData();
  }, []);

  // Veriler gelene kadar menü ve sayfanın iskeleti görünür (boş beyaz ekran ve dönen çark yok).
  return (
    <main className="min-h-screen cd-page" aria-busy={loading || undefined}>
      <Navigation projects={projects} settings={settings} />

      <section className="pt-28 pb-20">
        <div className="max-w-6xl mx-auto px-4 lg:px-8">

          <div className="grid lg:grid-cols-2 gap-16 items-start">

            {/* Sol: Fotoğraf, galerideki çerçeveyle */}
            <div className="cd-frame">
              <div className="cd-groove">
                <div className="cd-recess">
                  <div className="aspect-[4/5] relative">
                    {loading ? (
                      <div className="absolute inset-0 cd-skel" />
                    ) : (
                      <Image
                        loader={settings?.about_image ? cloudinaryLoader : undefined}
                        unoptimized={!settings?.about_image}
                        src={settings?.about_image || BUNDLED_PORTRAIT}
                        alt={settings?.site_name || 'Photographer'}
                        fill
                        quality={85}
                        sizes="(max-width: 1024px) 100vw, 50vw"
                        className="object-cover grayscale"
                        style={settings?.about_image ? undefined : { objectPosition: BUNDLED_PORTRAIT_POSITION }}
                        priority
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Sağ: İçerik */}
            <div className="lg:pt-8">
              <h1 className="cd-title mb-8">
                {t('about.title')}
              </h1>

              <div className="prose prose-neutral max-w-none text-neutral-600 leading-relaxed space-y-6">
                {loading
                  ? [92, 100, 84, 96, 70].map((w, i) => (
                      <div key={i} className="h-4 cd-skel" style={{ width: w + '%' }} />
                    ))
                  : (language === 'en'
                      ? t('about.bioText')
                      : settings?.about_text?.trim() ||
                        [t('about.defaultText1'), t('about.defaultText2'), t('about.defaultText3')].join('\n')
                    )
                      .split(/\r?\n/)
                      .filter((p) => p.trim())
                      .map((paragraph, i) => <p key={i}>{paragraph}</p>)}
              </div>

              {/* İletişim Bilgileri */}
              <div className="mt-12 pt-8 border-t border-neutral-200">
                <h2 className="text-lg font-medium mb-6">{t('about.contact')}</h2>

                <div className="space-y-4 text-sm">
                  {settings?.email && (
                    <div className="flex items-center gap-4">
                      <span className="text-neutral-500 w-20">{t('about.email')}</span>
                      <a
                        href={`mailto:${settings.email}`}
                        className="text-black hover:underline"
                      >
                        {settings.email}
                      </a>
                    </div>
                  )}

                  {instagram && (
                    <div className="flex items-center gap-4">
                      <span className="text-neutral-500 w-20">Instagram</span>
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
                    <div className="flex items-center gap-4">
                      <span className="text-neutral-500 w-20">LinkedIn</span>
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
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer settings={settings} />
    </main>
  );
}
