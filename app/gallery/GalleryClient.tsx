'use client';
import { useState, useEffect, useMemo } from 'react';
import { LayoutGrid, Frame as FrameIcon, SlidersHorizontal } from 'lucide-react';
import Navigation from '@/components/Navigation';
import Footer from '@/components/Footer';
import GalleryGrid from '@/components/GalleryGrid';
import PhotoFilm from '@/components/atlas/PhotoFilm';
import { useLanguage } from '@/lib/language';
import type { Photo, Settings, Project } from '@/lib/types';
import archive from '@/lib/atlas/portfolio.json';
import { tags, type Frame } from '@/lib/atlas/model';
import './gallery.css';

const records = new Map(archive.map((a) => [a.src, a]));
const match = (p: Photo) => records.get(p.url.split('/image/upload/')[1]);
const flagged = (p: Photo) => {
  const entry = match(p);
  return !!(entry?.repeat || entry?.reject);
};
export default function GalleryClient({
  settings,
  projects,
  photos,
}: {
  settings: Settings | null;
  projects: Project[];
  photos: Photo[];
}) {
  const [ready, mount] = useState(false),
    [filter, pick] = useState(''),
    [framed, frame] = useState(true),
    [showTools, setShowTools] = useState(false);
  const { language, t } = useLanguage(),
    l = ready ? language : 'tr',
    tr = l === 'tr';
  const options = useMemo(() => {
    const choices = [{ id: '', title: tr ? 'Tümü' : 'All' }];
    if (photos.some((p) => p.is_featured))
      choices.push({ id: 'featured', title: tr ? 'Öne çıkanlar' : 'Featured' });
    if (photos.some(flagged)) choices.push({ id: 'clean', title: tr ? 'Ayıklanmış' : 'Reviewed' });
    for (const project of projects) {
      const key = 'projects.' + project.title,
        title = t(key, l);
      choices.push({ id: 'project:' + project.id, title: title === key ? project.title : title });
    }
    const available = new Set(photos.map((p) => match(p)?.tag));
    for (const [key, name] of Object.entries(tags))
      if (available.has(key)) choices.push({ id: 'tag:' + key, title: name[l] });
    return choices;
  }, [tr, l, t, projects, photos]);
  useEffect(() => {
    mount(true);
    const sync = () => {
      const q = new URLSearchParams(location.search);
      const value = q.has('project') ? 'project:' + q.get('project') : q.get('filter');
      const id = options.find((o) => o.id === value)?.id || '';
      pick(id);
      if (id) setShowTools(true);
    };
    sync();
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [options]);
  function select(id: string) {
    if (id === filter) return;
    pick(id);
    const q = new URLSearchParams();
    if (id.startsWith('project:')) q.set('project', id.slice(8));
    else if (id) q.set('filter', id);
    history.pushState(null, '', '/gallery' + (q.size ? '?' + q.toString() : ''));
  }
  const selection = useMemo(
    () =>
      photos.filter(
        (p) =>
          !filter ||
          (filter === 'featured'
            ? p.is_featured
            : filter === 'clean'
              ? !flagged(p)
              : filter.startsWith('project:')
                ? p.project_id === filter.slice(8)
                : match(p)?.tag === filter.slice(4)),
      ),
    [filter, photos],
  );
  const frames = useMemo<Frame[]>(
    () =>
      selection.map((p) => {
        const info = match(p);
        return {
          id: info ? 'web-' + info.id : p.id,
          url: p.url,
          tr: info?.tr || p.title || '',
          en: info?.en || p.title || '',
          tag: info?.tag || '',
        };
      }),
    [selection],
  );
  const toolsLabel = tr ? 'Galeri seçenekleri' : 'Gallery options';
  return (
    <>
      <Navigation
        settings={settings}
        actions={
          <button
            type="button"
            aria-label={toolsLabel}
            title={toolsLabel}
            aria-controls="gallery-tools"
            aria-expanded={showTools}
            className="relative p-2 hover:opacity-60"
            onClick={() => setShowTools(!showTools)}
          >
            <SlidersHorizontal size={20} strokeWidth={1.5} />
            {filter && <span className="absolute top-1 right-0 w-1.5 h-1.5 rounded-full bg-amber-700" />}
          </button>
        }
      />
      <main className="gl-wall min-h-screen pt-20 lg:pt-24" lang={l}>
        <h1 className="sr-only">{t('nav.work', l)}</h1>
        <div
          id="gallery-tools"
          className="gl-filters sticky top-16 lg:top-20 z-30"
          hidden={!showTools}
          role="group"
          aria-label={toolsLabel}
        >
          <label>
            <select
              aria-label={tr ? 'Fotoğrafları filtrele' : 'Filter photographs'}
              value={filter}
              onChange={(e) => select(e.target.value)}
            >
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.title}
                </option>
              ))}
            </select>
            <output aria-live="polite">{selection.length}</output>
          </label>
          <PhotoFilm
            key={filter}
            frames={frames}
            title={t('nav.work', l)}
            label={tr ? 'Slayt gösterisi' : 'Slideshow'}
            l={l}
          />
          <button
            aria-label={tr ? 'Izgara' : 'Grid'}
            title={tr ? 'Izgara' : 'Grid'}
            aria-pressed={!framed}
            onClick={() => frame(false)}
          >
            <LayoutGrid size={18} />
          </button>
          <button
            aria-label={tr ? 'Çerçeveli' : 'Framed'}
            title={tr ? 'Çerçeveli' : 'Framed'}
            aria-pressed={framed}
            onClick={() => frame(true)}
          >
            <FrameIcon size={18} />
          </button>
        </div>
        <GalleryGrid key={filter} photos={selection} framed={framed} tr={tr} />
      </main>
      <Footer settings={settings} />
    </>
  );
}
