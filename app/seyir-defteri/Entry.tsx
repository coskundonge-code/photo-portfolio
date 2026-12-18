'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { List, Globe2, BarChart3 } from 'lucide-react';
import { TravelNav, useOwnerMenu } from '@/components/atlas/TravelNav';
import { world, href, atlas } from '@/lib/atlas/model';
import { useLanguage } from '@/lib/language';
import TravelLogFrame from './TravelLogFrame';

const journeys = JSON.stringify(Object.fromEntries(world.map((m) => [m.c, href(m.c)])));
// Retain the original iframe and its URL/history bridge throughout map, region, plan and classic report navigation.
export default function Entry({ local = false }: { local?: boolean }) {
  const [section, select] = useState<string>();
  const owner = useOwnerMenu();
  const router = useRouter();
  const l = useLanguage((s) => s.language),
    tr = l === 'tr';
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const preference = q.get('dil');
    if (preference === 'tr' || preference === 'en') useLanguage.getState().setLanguage(preference);
    if (location.hash || ['gorunum', 'harita', 'klasik'].some((k) => q.has(k))) select(location.hash);
    else router.replace(atlas + location.search);
  }, [router]);
  if (section === undefined)
    return (
      <a className="sr-only" href={atlas}>
        {tr ? 'Seyir Defteri' : 'Travel Log'}
      </a>
    );
  const report = section === '#karne',
    list = section === '#ulkeler';
  const Icon = report ? BarChart3 : list ? Globe2 : List;
  const text = report
    ? tr
      ? 'Seyahatname’ye dön'
      : 'Back to Travelogue'
    : list
      ? tr
        ? 'Dünya haritası'
        : 'World map'
      : tr
        ? 'Ülke listesi'
        : 'Country list';
  return (
    <div className="sd-classic">
      <TravelNav
        l={l}
        owner={owner}
        active={
          report ? 'stats' : section === '#planlar' && owner ? 'plans' : section === '#album' ? 'album' : 'map'
        }
      >
        <a href={report ? atlas + '#stats' : list ? '#harita' : '#ulkeler'} aria-label={text} title={text}>
          <Icon size={17} />
          <span>{text}</span>
        </a>
      </TravelNav>
      <TravelLogFrame journeys={journeys} onSection={select} local={local} />
    </div>
  );
}
