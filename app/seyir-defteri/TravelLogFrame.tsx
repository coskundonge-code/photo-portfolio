'use client';

import { Suspense, useEffect, useReducer, useRef, type MutableRefObject, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { useSearchParams } from 'next/navigation';
import { countryStops } from '@/lib/atlas/countryStops';
import { saveMapStop } from '@/lib/atlas/stopPlan';

// public/seyir-defteri/app.html — elle düzenlenmez; seyir-defteri/ klasöründen üretilir.
const APP_SRC = '/seyir-defteri/app.html';
const routeData = JSON.stringify(countryStops);

// Adresteki bölüm (#karne, #ulke-tr …). Boş ile yalnız "#" aynıdır: bölüm yok, yani harita.
const sectionOf = (hash: string) => (hash.length > 1 ? hash : '');

// Uygulama adres çubuğundaki bölümü göstermiyorsa onu oraya götürür; gösteriyorsa hiçbir şey yapmaz.
function syncFrame(frame: HTMLIFrameElement | null) {
  const child = frame?.contentWindow;
  if (!child) return;
  try {
    if (child.location.pathname !== APP_SRC) return; // henüz yüklenmedi; uygulama açılırken adresi kendisi okur
    const want = sectionOf(window.location.hash);
    if (want === sectionOf(child.location.hash)) return;
    // Tam adres uygulamanın kendi adresinden kurulur (göreli adres bu sayfaya göre çözülürdü).
    // Sonda en az "#" kalmalı: bölümsüz adres uygulamayı baştan yükletir.
    child.location.replace(
      child.location.origin + child.location.pathname + child.location.search + (want || '#'),
    );
  } catch {
    // çerçeveye erişilemiyorsa dokunma
  }
}

// Sitenin (Next.js) bu sayfa için tarayıcı geçmişine yazdığı kayıt bilgisinin son kopyası.
// Yalnızca aynı adres (yol + sorgu) için geçerlidir; bölüm (#…) bu bilgiyi değiştirmez.
type Seen = { key: string; state: unknown } | null;
const pageKey = () => window.location.pathname + window.location.search;

function remember(seenRef: MutableRefObject<Seen>) {
  const state: unknown = window.history.state;
  if (state && typeof state === 'object' && Object.keys(state).length > 0) {
    seenRef.current = { key: pageKey(), state };
  }
}

// Görünmez yardımcı: sitenin adresi her değiştiğinde (yalnız # kısmı değişse bile) yeniden çizilir ve
// uygulamayı adrese eşitler. Asıl gereken yer: bu sayfadayken menüden yeniden "Seyir Defteri"ne
// basılması. O zaman adres bölümsüz hâle döner ama tarayıcı bunu uygulamaya haber vermez.
// (Geri/ileri tuşlarını ve uygulamanın kendi sekmelerini uygulama kendisi de izler.)
function AddressWatch({
  frameRef,
  seenRef,
}: {
  frameRef: RefObject<HTMLIFrameElement>;
  seenRef: MutableRefObject<Seen>;
}) {
  useSearchParams(); // değeri kullanılmıyor; adres değişimine abone olmak için çağrılıyor
  useEffect(() => {
    remember(seenRef); // site bu anda geçerli kaydı kendi bilgisiyle işaretlemiştir
    syncFrame(frameRef.current);
  });
  return null;
}

// Görünmez yardımcı: "öncelikli iş" bildirimi. Menüden başka bir sayfa seçilince site o sayfayı önce
// arka planda hazırlar, sonra gösterir. Tam o hazırlık sürerken uygulamanın içine tıklanırsa (ya da
// adrese bir bölüm yazılırsa) site hazırladığı sayfayı yine de bir an gösterir, sonra bu sayfayı
// baştan kurardı: uygulama yeniden yüklenir, geçmişe aynı adres iki kez yazılırdı. Öncelikli iş
// bildirimi yarım kalmış hazırlığı keser; böylece son yapılan iş geçerli olur. Ekranda bir şey değiştirmez.
type Urgent = MutableRefObject<(() => void) | null>;

function UrgentWork({ frameRef, urgentRef }: { frameRef: RefObject<HTMLIFrameElement>; urgentRef: Urgent }) {
  const [, beat] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const frame = frameRef.current;
    const urgent = () => flushSync(beat);
    urgentRef.current = urgent;
    // Tıklamalar uygulamanın kendi belgesinde olur; belge yeniden yüklenirse dinleyici yeniden takılır.
    const listen = () => {
      try {
        frame?.contentWindow?.addEventListener('click', urgent, true);
      } catch {
        // çerçeveye erişilemiyorsa dokunma
      }
    };
    listen();
    frame?.addEventListener('load', listen);
    return () => {
      urgentRef.current = null;
      frame?.removeEventListener('load', listen);
      try {
        frame?.contentWindow?.removeEventListener('click', urgent, true);
      } catch {
        // çerçeve çoktan gitmiş
      }
    };
  }, [frameRef, urgentRef]);
  return null;
}

type FrameProps = { journeys?: string; onSection?: (hash: string) => void; local?: boolean };

export default function TravelLogFrame({ journeys, onSection, local }: FrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const frame = frameRef.current as
      | (HTMLIFrameElement & {
          saveStop?: (cc: string, index: number) => Promise<string>;
        })
      | null;
    if (!frame || !journeys) return;
    frame.saveStop = (cc, index) => saveMapStop(!!local, cc, index);
    return () => {
      delete frame.saveStop;
    };
  }, [local, journeys]);

  // The embedded map pushes history entries itself. A parent hashchange alone misses these.
  useEffect(() => {
    if (!onSection) return;
    const frame = frameRef.current;
    const update = () => onSection(window.location.hash);
    const listen = () => {
      update();
      frame?.contentWindow?.addEventListener('hashchange', update);
    };
    listen();
    frame?.addEventListener('load', listen);
    return () => {
      frame?.removeEventListener('load', listen);
      frame?.contentWindow?.removeEventListener('hashchange', update);
    };
  }, [onSection]);

  const seenRef = useRef<Seen>(null);
  const urgentRef: Urgent = useRef(null);

  // Site (Next.js) yalnızca kendi açtığı geçmiş kayıtlarını tanır. Adres çubuğuna elle "#karne"
  // yazmak gibi onun dışında açılmış bir kayda gelindiğinde (kendi kayıtlarında history.state
  // doludur; boşsa kayıt ona yabancıdır) iki şey yapılır; sırası önemlidir:
  //  1) kayıt, sitenin bu sayfa için yazdığı bilginin kopyasıyla işaretlenir — yoksa bu kayda
  //     sonradan Geri/İleri ile dönüldüğünde site onu tanımaz (sayfayı çizmez ya da baştan yükler);
  //  2) adres siteye bildirilir — yoksa sonraki bir yenilemede eski adresi geri yazar. Site o anda
  //     hangi sayfanın gösterileceğini kayıttaki işaretten okur: işaret önce konmazsa ve tam o
  //     sırada menüden başka bir sayfaya geçiliyorsa adres bu sayfayı, ekran öteki sayfayı gösterir.
  // Başka bir sayfaya ait kayıtlara dokunulmaz.
  useEffect(() => {
    const here = window.location.pathname;
    const adopt = () => {
      if (window.location.pathname !== here) return;
      if (window.history.state != null) {
        remember(seenRef);
        return;
      }
      urgentRef.current?.(); // adrese elle bölüm yazılması da öncelikli iştir
      const href = window.location.href;
      const seen = seenRef.current;
      if (seen && seen.key === pageKey()) window.history.replaceState(seen.state, '', href);
      window.history.replaceState(null, '', href);
    };
    window.addEventListener('popstate', adopt);
    window.addEventListener('hashchange', adopt);
    return () => {
      window.removeEventListener('popstate', adopt);
      window.removeEventListener('hashchange', adopt);
    };
  }, []);

  return (
    <div className={journeys ? 'sd-classic-frame' : 'fixed inset-x-0 bottom-0 top-16 lg:top-20 z-0 bg-white'}>
      <iframe
        ref={frameRef}
        src={APP_SRC}
        title="Seyir Defteri"
        data-sd-host=""
        data-sd-atlas={journeys}
        data-sd-routes={journeys ? routeData : undefined}
        data-sd-studio={local ? 'local' : undefined}
        className="block w-full h-full border-0"
      />
      {/* Suspense: bu küçük parça yalnızca tarayıcıda çalışır; çerçeve sunucudan gelen sayfada kalır */}
      <Suspense fallback={null}>
        <AddressWatch frameRef={frameRef} seenRef={seenRef} />
      </Suspense>
      <UrgentWork frameRef={frameRef} urgentRef={urgentRef} />
    </div>
  );
}
