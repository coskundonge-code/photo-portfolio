import { NextResponse, type NextRequest } from 'next/server';
import { hasAdminSession } from '@/lib/adminSession';
import { adminReturn } from '@/lib/adminReturn';

const LOGIN_PATH = '/admin/login';
const ADMIN_HOME = '/admin';

/**
 * /admin/* sayfaları yalnızca geçerli bir Supabase yönetici oturumuyla açılır.
 * Tarayıcıdaki localStorage bayrağına bakılmaz; karar sunucuda verilir.
 */
export async function middleware(request: NextRequest) {
  const isLoginPage = request.nextUrl.pathname === LOGIN_PATH;
  const secure =
    request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';

  let response = NextResponse.next({ request });

  const isAdmin = await hasAdminSession(
    {
      getAll: () => request.cookies.getAll(),
      // Oturum yenilendiyse yeni çerezler hem bu isteğe hem tarayıcıya yazılır.
      setAll: (cookiesToSet) => {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
    { secure }
  );

  // Yönetici değilse giriş sayfasına, zaten yöneticiyse giriş sayfasından panele gönder.
  let redirectPath: string | null = null;
  if (!isAdmin && !isLoginPage) redirectPath = LOGIN_PATH;
  if (isAdmin && isLoginPage) redirectPath = ADMIN_HOME;

  if (redirectPath) {
    const target = request.nextUrl.clone();
    const asked = request.nextUrl.pathname + request.nextUrl.search;
    const back = adminReturn(isLoginPage ? request.nextUrl.searchParams.get('sonra') : asked);
    target.pathname = redirectPath;
    target.search = '';
    // Bir yönetim bağlantısıyla gelen (ör. plan ekleme bağlantısı) girişten sonra aynı sayfaya döner.
    if (redirectPath === LOGIN_PATH && back !== ADMIN_HOME) target.searchParams.set('sonra', back);
    if (redirectPath === ADMIN_HOME && back !== ADMIN_HOME) {
      const [path, query = ''] = back.split('?');
      target.pathname = path;
      target.search = query ? '?' + query : '';
    }
    const redirect = NextResponse.redirect(target);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    response = redirect;
  }

  // Yönetim sayfaları ve yönlendirmeleri ara belleklerde tutulmasın.
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export const config = {
  matcher: ['/admin', '/admin/:path*'],
};
