'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { List, Globe2 } from 'lucide-react';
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
  const Icon = report || list ? Globe2 : List;
  const text = report
    ? tr
      ? 'Gezdiğim Ülkeler’e dön'
      : 'Back to my countries'
    : list
      ? tr
        ? 'Dünya haritası'
        : 'World map'
      : tr
        ? 'Ülke listesi'
        : 'Country list';
  // Klasik harita sahibinin düzenleme ekranıdır; ziyaretçi buraya yalnız eski bağlantılarla ya da bir ülkenin bölge
  // haritasından gelir. Sekme çubuğu yine dört sekmeyi gösterir.
  const active = report
    ? 'countries'
    : section === '#album'
      ? 'album'
      : section === '#planlar'
        ? 'plan'
        : owner
          ? 'edit'
          : undefined;
  return (
    <div className="sd-classic">
      <TravelNav l={l} owner={owner} active={active}>
        <a href={report ? atlas : list ? '#harita' : '#ulkeler'} aria-label={text} title={text}>
          <Icon size={17} />
          <span>{text}</span>
        </a>
      </TravelNav>
      <TravelLogFrame journeys={journeys} onSection={select} local={local} />
    </div>
  );
}
