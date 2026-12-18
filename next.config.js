// Seyir Defteri uygulamasının belgesi (public/seyir-defteri/app.html) için içerik güvenliği:
// yalnızca bu sitenin kendi dosyaları yüklenir, başka siteler bu belgeyi çerçeveleyemez.
// Uygulama tek dosyadır (betiği ve biçemi gömülü), bu yüzden 'unsafe-inline' gerekir.
const SEYIR_CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'self'",
].join('; ');

// Next'in resim küçültme servisi (/_next/image) yalnızca bu sitenin kendi resimlerini işler.
// Eskiden her adrese açıktı ("**"): başka biri, herhangi bir sitenin resmini bu sitenin
// Vercel kotasıyla küçültebiliyordu. Yeni bir resim kaynağı eklenirse buraya yazılmalı.
const SUPABASE_HOST = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || '').hostname;
  } catch {
    return '';
  }
})();
const IMAGE_SOURCES = [
  // Galeri ve ürün fotoğrafları (sitenin Cloudinary hesabı)
  { protocol: 'https', hostname: 'res.cloudinary.com', pathname: '/dgiak1uhc/**' },
  // Yönetim panelinden Supabase deposuna yüklenen herkese açık görseller
  ...(SUPABASE_HOST.endsWith('.supabase.co')
    ? [{ protocol: 'https', hostname: SUPABASE_HOST, pathname: '/storage/v1/object/public/**' }]
    : []),
  // Giriş penceresinin süs görseli (tek bir dosya)
  { protocol: 'https', hostname: 'images.unsplash.com', pathname: '/photo-1506905925346-21bda4d32df4' },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: IMAGE_SOURCES,
  },

  async redirects() {
    return [
      {
        // Seyir Defteri belgesi site menüsünün altındaki çerçevede açılır. Adresi doğrudan açan
        // ziyaretçi menülü sayfaya gönderilir (bölüm, örn. #karne, tarayıcıda korunur).
        // Çerçeve isteği "iframe" olarak gelir ve yönlendirilmez. ?yalniz=1 hata ayıklama içindir.
        source: '/seyir-defteri/app.html',
        has: [{ type: 'header', key: 'sec-fetch-dest', value: 'document' }],
        missing: [{ type: 'query', key: 'yalniz' }],
        destination: '/seyir-defteri',
        permanent: false,
      },
    ];
  },

  async headers() {
    return [
      {
        source: '/seyir-defteri/app.html',
        headers: [
          { key: 'Content-Security-Policy', value: SEYIR_CSP },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
        ],
      },
      {
        // Yazı tipi dosyaları neredeyse hiç değişmez; her ziyarette yeniden sorulmasın (30 gün)
        source: '/seyir-defteri/fonts/:file*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }],
      },
    ];
  },
};

module.exports = nextConfig;
