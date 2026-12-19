'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Globe2, Camera, Landmark, CalendarDays, Pencil } from 'lucide-react';
import { atlas, root, Lang } from '@/lib/atlas/model';
import './travel-nav.css';

// Seyahatler dört sekmedir. Sıra ve adres parçası (#) burada tanımlanır; Atlas sekme numarasını buradan okur.
export const groups = ['countries', 'album', 'heritage', 'plan'] as const;
export const hashes = ['', '#album', '#miras', '#plan'] as const;
type Page = (typeof groups)[number] | 'edit';
type Item = [Page, string, string, string, typeof Globe2];
const links: Item[] = [
  ['countries', 'Gezdiğim Ülkeler', 'Countries', atlas, Globe2],
  ['album', 'Fotoğraflar', 'Photographs', atlas + '#album', Camera],
  ['heritage', 'Dünya Mirasları', 'World Heritage', atlas + '#miras', Landmark],
  ['plan', 'Seyahat Planı', 'Travel plan', atlas + '#plan', CalendarDays],
  // Yalnız sahibi görür: ülkeleri işaretlediği klasik harita.
  ['edit', 'Düzenle', 'Edit', root + '#harita', Pencil],
];

/** Eski adresler (#stats, #countries, #gidilmedik …) yeni sekmelere gider. */
export function tabOf(hash: string) {
  const i = hashes.findIndex((h, k) => k > 0 && h === hash);
  if (i > 0) return i;
  if (hash === '#gidilmedik') return 3;
  return 0;
}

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
  active?: Page;
  owner: boolean;
  l: Lang;
  children?: ReactNode;
  jump?: (i: number) => void;
}) {
  const tr = l === 'tr';
  const here = usePathname();
  return (
    <nav aria-label={tr ? 'Seyahatler' : 'Travels'} className="sd-rail" lang={l}>
      <div className="sd-inner">
        {links
          .filter(([page]) => page !== 'edit' || owner)
          .map(([page, t, en, url, Icon]) => {
            const index = groups.findIndex((k) => k === page);
            // Başka sayfaya giden sekme yerinde geçer (sayfa baştan yüklenmez). Aynı sayfadaki # geçişleri
            // düz bağlantı kalır: klasik harita bölümünü tarayıcının hashchange olayıyla değiştirir.
            const A = url.split('#')[0] === here ? 'a' : Link;
            return (
              <A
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
              </A>
            );
          })}
        {children && <div className="sd-extra">{children}</div>}
      </div>
    </nav>
  );
}
