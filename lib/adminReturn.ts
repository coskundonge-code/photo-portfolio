// Girişten sonra dönülecek yönetim sayfası. Yalnız bu sitenin /admin/ altındaki adresleri kabul edilir;
// başka bir siteye ya da giriş sayfasının kendisine yönlendirme yapılmaz.
const BASE = 'https://site.invalid';

export function adminReturn(value: string | null | undefined): string {
  if (!value || value.length > 2000 || !value.startsWith('/admin/')) return '/admin';
  try {
    const url = new URL(value, BASE);
    const path = url.pathname;
    if (url.origin !== BASE || !path.startsWith('/admin/') || path.startsWith('/admin/login') || path.includes('//'))
      return '/admin';
    return url.pathname + url.search;
  } catch {
    return '/admin';
  }
}
