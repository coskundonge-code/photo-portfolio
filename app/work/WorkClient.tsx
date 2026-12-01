'use client';

import { useState, useEffect, useMemo, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import Lightbox from '@/components/Lightbox';
import MasonryGrid from '@/components/MasonryGrid';
import cloudinaryLoader from '@/lib/cloudinaryLoader';
import { Settings, Project, Photo } from '@/lib/types';
import { useLanguage } from '@/lib/language';

const photoKey = (photo: Photo) => photo.id;
const photoAspect = (photo: Photo) =>
  photo.width && photo.height ? photo.height / photo.width : undefined;

/**
 * URL'deki ?project= değerini izler. useSearchParams yalnızca bu küçük bileşende
 * kullanılır; böylece Suspense'e düşen kısım sadece burasıdır ve galeri
 * sunucu HTML'inde hazır gelir.
 */
function ProjectParamSync({ onChange }: { onChange: (projectId: string | null) => void }) {
  const projectParam = useSearchParams().get('project');
  const lastParam = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (lastParam.current === projectParam) return;
    const isFirstRun = lastParam.current === undefined;
    lastParam.current = projectParam;
    // İlk açılışta parametre yoksa varsayılan (ilk proje) seçili kalır
    if (isFirstRun && projectParam === null) return;
    onChange(projectParam);
  }, [projectParam, onChange]);

  return null;
}

interface WorkClientProps {
  settings: Settings | null;
  projects: Project[];
  photos: Photo[];
}

export default function WorkClient({ settings, projects, photos }: WorkClientProps) {
  const { t } = useLanguage();

  // Proje parametresi yoksa ilk proje seçili başlar
  const [selectedProject, setSelectedProject] = useState<string | null>(projects[0]?.id ?? null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  // Proje başlığını çevir
  const getProjectTitle = (title: string) => {
    const translatedTitle = t(`projects.${title}`);
    // Eğer çeviri bulunamazsa orijinal başlığı döndür
    return translatedTitle === `projects.${title}` ? title : translatedTitle;
  };

  const filteredPhotos = useMemo(
    () => (selectedProject ? photos.filter(p => p.project_id === selectedProject) : photos),
    [photos, selectedProject]
  );

  const handleProjectClick = (projectId: string | null) => {
    setSelectedProject(projectId);
    // URL'i güncelle
    if (projectId) {
      window.history.pushState({}, '', `/work?project=${projectId}`);
    } else {
      window.history.pushState({}, '', '/work');
    }
  };

  const openLightbox = (index: number) => {
    setLightboxIndex(index);
    setLightboxOpen(true);
  };

  return (
    <main className="min-h-screen bg-white">
      <Suspense fallback={null}>
        <ProjectParamSync onChange={setSelectedProject} />
      </Suspense>

      <Navigation projects={projects} settings={settings} />

      <section className="pt-24 pb-16 animate-fade-in">
        <div className="max-w-[1800px] mx-auto px-4 lg:px-8">

          {/* Proje Tabs */}
          <div className="mb-8 border-b border-neutral-200">
            <div className="flex items-center gap-8 overflow-x-auto pb-4">
              {projects.map((project) => (
                <button
                  key={project.id}
                  onClick={() => handleProjectClick(project.id)}
                  className={`text-sm font-medium whitespace-nowrap pb-2 border-b-2 transition-colors ${
                    selectedProject === project.id
                      ? 'text-black border-black'
                      : 'text-neutral-500 border-transparent hover:text-black'
                  }`}
                >
                  {getProjectTitle(project.title)}
                </button>
              ))}
              <button
                onClick={() => handleProjectClick(null)}
                className={`text-sm font-medium whitespace-nowrap pb-2 border-b-2 transition-colors ${
                  !selectedProject
                    ? 'text-black border-black'
                    : 'text-neutral-500 border-transparent hover:text-black'
                }`}
              >
                {t('work.all')}
              </button>
            </div>
          </div>

          {/* Fotoğraf Grid with 3D Frames */}
          {filteredPhotos.length === 0 ? (
            <div className="text-center py-20">
              <p className="text-neutral-500">{t('work.noPhotos')}</p>
            </div>
          ) : (
            <MasonryGrid
              items={filteredPhotos}
              getKey={photoKey}
              getAspect={photoAspect}
              className="gap-8 md:gap-10 lg:gap-12 bg-[#f5f5f5] p-6 -mx-4 lg:-mx-8"
              renderItem={(photo, index) => (
                <div
                  data-photo-id={photo.id}
                  onClick={() => openLightbox(index)}
                  className="block mb-12 md:mb-14 lg:mb-16 cursor-pointer group"
                >
                  {/* Realistic frame - same as home page, scaled down 15% */}
                  <div
                    className="relative transition-transform duration-300 group-hover:-translate-y-1"
                    style={{ transform: 'scale(0.85)', transformOrigin: 'top center' }}
                  >
                    {/* Frame border - black */}
                    <div
                      className="border-[8px] border-black"
                      style={{
                        boxShadow: '4px 4px 12px rgba(0,0,0,0.35), 2px 2px 6px rgba(0,0,0,0.2)'
                      }}
                    >
                      {/* White mat with inner shadow from top-left light */}
                      <div
                        className="bg-white p-5 md:p-6 lg:p-8"
                        style={{
                          boxShadow: 'inset 15px 15px 35px rgba(0,0,0,0.18), inset 5px 5px 15px rgba(0,0,0,0.12)'
                        }}
                      >
                        {/* V-groove - realistic bevel with depth */}
                        <div
                          style={{
                            padding: '3px',
                            background: 'linear-gradient(145deg, #909090 0%, #b0b0b0 30%, #d0d0d0 70%, #e8e8e8 100%)',
                            boxShadow: 'inset 1px 1px 2px rgba(0,0,0,0.4), inset -1px -1px 1px rgba(255,255,255,0.6)'
                          }}
                        >
                          {/* Inner recessed area */}
                          <div
                            style={{
                              padding: '8px',
                              background: '#e8e8e8',
                              boxShadow: 'inset 2px 2px 6px rgba(0,0,0,0.15), inset 1px 1px 3px rgba(0,0,0,0.1)'
                            }}
                          >
                            <Image
                              loader={cloudinaryLoader}
                              src={photo.url}
                              alt={photo.title || 'Photo'}
                              width={800}
                              height={600}
                              quality={80}
                              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                              className="w-full h-auto block"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            />
          )}
        </div>
      </section>

      <Footer settings={settings} />

      {/* Lightbox */}
      {lightboxOpen && filteredPhotos.length > 0 && (
        <Lightbox
          photos={filteredPhotos}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </main>
  );
}
