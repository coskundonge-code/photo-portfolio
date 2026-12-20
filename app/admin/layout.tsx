'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { ATLAS_ENABLED } from '@/lib/features';
import { useAdminStore } from '@/lib/store';
import { supabase } from '@/lib/supabase';
import {
  LayoutDashboard,
  ImageIcon,
  FolderOpen,
  ShoppingBag,
  Settings,
  LogOut,
  ChevronRight,
  Globe,
  CalendarDays,
  Package,
  Users,
  Mail,
  MapPin,
  Landmark,
  Loader2,
  ImagePlus,
  PenLine,
} from 'lucide-react';

const LOGIN_PATH = '/admin/login';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { checkAuth, logout } = useAdminStore();
  const pathname = usePathname();
  const isLoginPage = pathname === LOGIN_PATH;
  const [guard, setGuard] = useState<'checking' | 'ok' | 'error'>('checking');
  // Okunmamış iletişim mesajı sayısı (mesaj tablosu kurulmadıysa 0 kalır).
  const [unread, setUnread] = useState(0);

  // Asıl kapı sunucudadır (middleware.ts). Buradaki kontrol, sayfa açıkken oturumun
  // bitmesi ya da tarayıcının sayfayı ara bellekten geri getirmesi durumları içindir.
  const verify = useCallback(async () => {
    const status = await checkAuth();
    if (status === 'admin') {
      setGuard('ok');
    } else if (status === 'none') {
      setGuard('checking');
      // Yönetici olmayan bir oturum panelde kalmaz; sunucu da aynı kararı verir.
      await logout();
      window.location.replace(LOGIN_PATH);
    } else {
      setGuard('error');
    }
  }, [checkAuth, logout]);

  useEffect(() => {
    if (isLoginPage) {
      setGuard('checking');
      return;
    }

    verify();

    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) verify();
    };
    window.addEventListener('pageshow', onPageShow);

    // Oturum başka bir sekmede kapatıldıysa ya da iptal edildiyse panel hemen kapanır.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && !useAdminStore.getState().loggingOut) {
        setGuard('checking');
        window.location.replace(LOGIN_PATH);
      }
    });

    return () => {
      window.removeEventListener('pageshow', onPageShow);
      subscription.unsubscribe();
    };
  }, [isLoginPage, verify]);

  useEffect(() => {
    if (guard !== 'ok') return;
    const count = async () => {
      const { count: n, error } = await supabase
        .from('contact_messages')
        .select('id', { count: 'exact', head: true })
        .is('read_at', null);
      setUnread(error ? 0 : n || 0);
    };
    count();
    window.addEventListener('contact-messages-changed', count);
    return () => window.removeEventListener('contact-messages-changed', count);
  }, [guard]);

  // Login sayfası için layout yok
  if (isLoginPage) {
    return <>{children}</>;
  }

  if (guard === 'error') {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center px-6">
        <div className="text-center">
          <p className="text-neutral-300 mb-4">
            Oturum doğrulanamadı: sunucuya ulaşılamıyor. İnternet bağlantınızı kontrol edin.
          </p>
          <button
            onClick={() => { setGuard('checking'); verify(); }}
            className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
          >
            Tekrar dene
          </button>
        </div>
      </div>
    );
  }

  // Oturum doğrulanana kadar panel gösterilmez
  if (guard !== 'ok') {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-white" />
      </div>
    );
  }

  const navItems = [
    { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
    ...(ATLAS_ENABLED ? [
      { href: '/admin/seyir-defteri', label: 'Ülkeler ve şehirler', icon: Globe },
      { href: '/admin/seyir-defteri/fotograflar', label: 'Fotoğrafların ülkeleri', icon: MapPin },
      { href: '/admin/seyir-defteri/plan', label: 'Seyahat Planım', icon: CalendarDays },
      { href: '/admin/seyir-defteri/miras', label: 'Dünya Mirasları', icon: Landmark },
      { href: '/admin/seyir-defteri/kapaklar', label: 'Ülke ve şehir fotoğrafları', icon: ImagePlus },
      // Herkese açık sayfada düzenleme sekmesi yok; bölgeler ve ülke notları klasik haritada, yalnız girişliyken düzenlenir.
      { href: '/seyir-defteri#harita', label: 'Bölgeler ve notlar', icon: PenLine },
    ] : []),
    { href: '/admin/messages', label: unread ? `Mesajlar (${unread})` : 'Mesajlar', icon: Mail },
    { href: '/admin/photos', label: 'Fotoğraflar', icon: ImageIcon },
    { href: '/admin/projects', label: 'Projeler', icon: FolderOpen },
    { href: '/admin/products', label: 'Ürünler', icon: ShoppingBag },
    { href: '/admin/orders', label: 'Siparişler', icon: Package },
    { href: '/admin/members', label: 'Üyeler', icon: Users },
    { href: '/admin/settings', label: 'Ayarlar', icon: Settings },
  ];

  const handleLogout = async () => {
    await logout();
    // Tam sayfa geçişi: tarayıcıda yönetim sayfalarına ait hiçbir şey açık kalmaz.
    window.location.assign(LOGIN_PATH);
  };

  return (
    <div className="min-h-screen bg-neutral-950 flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-neutral-900 border-r border-neutral-800 flex flex-col lg:fixed lg:h-full">
        <div className="hidden lg:block p-6 border-b border-neutral-800">
          <h1 className="font-display text-xl text-white">Admin Panel</h1>
          <p className="text-xs text-neutral-500 mt-1">Site Yönetimi</p>
        </div>

        <nav className="flex-1 p-2 lg:p-4 overflow-auto">
          <ul className="flex lg:block lg:space-y-1 whitespace-nowrap">
            {navItems.map((item) => {
              const isActive = pathname === item.href ||
                (item.href !== '/admin' && item.href !== '/admin/seyir-defteri' && pathname.startsWith(item.href + '/'));
              const Icon = item.icon;

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={false}
                    className={`flex items-center space-x-2 px-3 py-3 text-sm rounded-lg transition-colors ${
                      isActive
                        ? 'bg-white/10 text-white'
                        : 'text-neutral-400 hover:text-white hover:bg-neutral-800'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.label}</span>
                    {isActive && <ChevronRight className="w-4 h-4 ml-auto" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex justify-between text-sm lg:block p-1 lg:p-4 border-t border-neutral-800 lg:space-y-1">
          <Link
            href="/"
            target="_blank"
            className="flex items-center space-x-3 px-4 py-3 text-neutral-400 hover:text-white hover:bg-neutral-800 rounded-lg transition-colors"
          >
            <Globe className="w-5 h-5" />
            <span>Siteyi Görüntüle</span>
          </Link>
          <button
            onClick={handleLogout}
            className="lg:w-full flex items-center space-x-3 px-4 py-3 text-neutral-400 hover:text-red-400 hover:bg-neutral-800 rounded-lg transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span>Çıkış Yap</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 lg:ml-64 overflow-auto min-h-screen">
        <div className={pathname.startsWith('/admin/seyir-defteri') ? 'lg:p-8' : 'p-8'}>
          {children}
        </div>
      </main>
    </div>
  );
}
