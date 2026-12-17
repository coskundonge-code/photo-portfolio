// Mağaza (shop, sepet, ödeme) şimdilik gizli.
// Tekrar açmak için true yapmak yeterli; kod ve veritabanı olduğu gibi duruyor.
export const SHOP_ENABLED = false;

// Seyir Defteri (gezi haritası) bölümü. false yapılırsa menüden, alt menüden ve
// site haritasından kalkar, /seyir-defteri sayfası da "bulunamadı" verir.
// Uygulamanın dosyaları (public/seyir-defteri/) yine sunulur; bölümü tümüyle
// kaldırmak için o klasör de silinmeli.
export const TRAVEL_LOG_ENABLED = true;
export const ATLAS_ENABLED = process.env.NEXT_PUBLIC_ATLAS_ENABLED === '1';
export const TRAVEL_LOG_URL = ATLAS_ENABLED ? '/seyir-defteri/atlas' : '/seyir-defteri';
