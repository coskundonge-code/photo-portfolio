'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { Compass, Map, Route, Camera, BarChart3, LockKeyhole } from 'lucide-react';
import { atlas, root, Lang } from '@/lib/atlas/model';
import './travel-nav.css';

export const groups = ['trips', 'countries', 'album', 'stats'] as const;
type Page = (typeof groups)[number] | 'map' | 'plans';
type Item = [Page, string, string, string, typeof Compass];
const links: Item[] = [
  ['trips', 'Keşfet', 'Explore', atlas, Compass],
  ['map', 'Haritam', 'My map', root + '#harita', Map],
  ['countries', 'Yolculuklar', 'Journeys', atlas + '#countries', Route],
  ['album', 'Fotoğraflar', 'Photographs', atlas + '#album', Camera],
  ['stats', 'Seyahatname', 'Travelogue', atlas + '#stats', BarChart3],
  ['plans', 'Planlarım', 'My plans', root + '#planlar', LockKeyhole],
];
export function useOwnerMenu() {
  const [owner, set] = useState(false);
  useEffect(() => {
    const read = () => {
      try {
        set(localStorage.getItem('adminAuth') === 'true');
      } catch {
        set(false);
      }
    };
    read();
    window.addEventListener('storage', read);
    window.addEventListener('pageshow', read);
    return () => {
      window.removeEventListener('storage', read);
      window.removeEventListener('pageshow', read);
    };
  }, []);
  return owner;
}

export function TravelNav({
  active,
  owner,
  l,
  children,
  jump,
}: {
  active: Page;
  owner: boolean;
  l: Lang;
  children?: ReactNode;
  jump?: (i: number) => void;
}) {
  const tr = l === 'tr';
  return (
    <nav aria-label={tr ? 'Seyir Defteri' : 'Travel Log'} className="sd-rail" lang={l}>
      <div className="sd-inner">
        {links
          .filter(([page]) => page !== 'plans' || owner)
          .map(([page, t, en, url, Icon]) => {
            const index = groups.findIndex((k) => k === page);
            return (
              <a
                key={page}
                data-page={page}
                href={url}
                aria-current={active === page ? 'page' : undefined}
                onClick={(e) => {
                  if (
                    jump &&
                    index !== -1 &&
                    !e.metaKey &&
                    !e.ctrlKey &&
                    !e.altKey &&
                    !e.shiftKey &&
                    e.button === 0
                  ) {
                    e.preventDefault();
                    jump(index);
                  }
                }}
              >
                <Icon aria-hidden size={17} strokeWidth={1.65} />
                <span>{tr ? t : en}</span>
              </a>
            );
          })}
        {children && <div className="sd-extra">{children}</div>}
      </div>
    </nav>
  );
}
