'use client';
import { useState, useEffect, useMemo } from 'react';
import { LayoutGrid, Frame as FrameIcon } from 'lucide-react';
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
    [framed, frame] = useState(false);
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
      pick(options.find((o) => o.id === value)?.id || '');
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
  return (
    <>
      <Navigation settings={settings} />
      <main className="gl-wall" lang={l}>
        <header>
          <h1>
            {t('nav.work', l)} <sup>{selection.length}</sup>
          </h1>
          <PhotoFilm
            key={filter}
            frames={frames}
            title={t('nav.work', l)}
            label={tr ? 'Slayt gösterisi' : 'Slideshow'}
            l={l}
          />
        </header>
        <div className="gl-filters">
          <div>
            {options.map((o) => (
              <button key={o.id} onClick={() => select(o.id)} aria-pressed={o.id === filter}>
                {o.title}
              </button>
            ))}
          </div>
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
