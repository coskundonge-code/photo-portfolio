'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import TravelLogFrame from './TravelLogFrame';
import { TRAVEL_LOG_URL } from '@/lib/features';

// Preserve legacy shared hashes and map themes. A plain visit opens the photographic atlas.
export default function Entry() {
  const [classic, setClassic] = useState(false);
  const router = useRouter();
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (location.hash || ['gorunum', 'harita', 'klasik'].some((k) => q.has(k))) setClassic(true);
    else router.replace(TRAVEL_LOG_URL + location.search);
  }, [router]);
  return classic ? (
    <TravelLogFrame />
  ) : (
    <a className="sr-only" href={TRAVEL_LOG_URL}>
      Seyir Defteri
    </a>
  );
}
