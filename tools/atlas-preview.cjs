// Local read-only fixtures only. This process never proxies requests or accepts credentials.
const http = require('node:http');
const { spawn } = require('node:child_process');
const portfolio = require('../lib/atlas/portfolio.json');
// Keep every public record in "All". Review flags affect the optional clean selection only.
const photos = portfolio.map((f) => ({
  id: 'web-' + f.id,
  title: f.tr,
  is_featured: !!f.pick,
  order_index: f.id,
  url: 'https://res.cloudinary.com/dgiak1uhc/image/upload/' + f.src,
}));
const fixtures = {
  settings: {
    id: 'main',
    site_name: 'Coşkun Dönge',
    email: 'coskun.donge@gmail.com',
    instagram: 'https://instagram.com/coskundonge',
  },
  projects: [],
  photos,
  travel_log: null,
  atlas_chapters: [],
};
const api = http.createServer((req, res) => {
  const origin = req.headers.origin || '';
  if (/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader(
      'Access-Control-Allow-Headers',
      'authorization, apikey, x-client-info, content-type, accept-profile',
    );
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  const { pathname, searchParams } = new URL(req.url, 'http://localhost');
  const key = pathname.split('/').at(-1);
  const get = req.method === 'GET' && pathname.startsWith('/rest/v1/') && Object.hasOwn(fixtures, key);
  res.writeHead(get ? 200 : 403, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  const result = key === 'photos' && searchParams.get('is_featured') ? 'featured' : key;
  res.end(
    JSON.stringify(
      get
        ? result === 'featured'
          ? photos.filter((f) => f.is_featured)
          : fixtures[key]
        : { message: 'Local preview is read-only' },
    ),
  );
});
api.listen(48631, '127.0.0.1', () => {
  if (process.argv.includes('--data-only')) return;
  const env = {
    ...process.env,
    ATLAS_LOCAL_PREVIEW: '1',
    NEXT_PUBLIC_ATLAS_ENABLED: '1',
    NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:48631',
    NEXT_PUBLIC_SUPABASE_ANON_KEY: 'offline-preview',
    NEXT_TELEMETRY_DISABLED: '1',
  };
  const child = spawn(
    process.execPath,
    [
      require.resolve('next/dist/bin/next'),
      process.argv.includes('--dev') ? 'dev' : 'start',
      '-H',
      '127.0.0.1',
      '-p',
      '3417',
    ],
    { env, stdio: 'inherit', windowsHide: true },
  );
  child.on('exit', (code) => api.close(() => process.exit(code || 0)));
  process.on('SIGTERM', () => child.kill());
});
