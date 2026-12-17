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

/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
    // Alternatif olarak spesifik domainler:
    // domains: [
    //   'res.cloudinary.com',
    //   'images.unsplash.com',
    //   // Supabase storage domain'iniz varsa ekleyin
    // ],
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
