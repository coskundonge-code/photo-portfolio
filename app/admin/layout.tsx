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
  Loader2
} from 'lucide-react';

const LOGIN_PATH = '/admin/login';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { checkAuth, logout } = useAdminStore();
  const pathname = usePathname();
  const isLoginPage = pathname === LOGIN_PATH;
  const [guard, setGuard] = useState<'checking' | 'ok' | 'error'>('checking');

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
    { href: '/admin/photos', label: 'Fotoğraflar', icon: ImageIcon },
    ...(ATLAS_ENABLED ? [
      { href: '/admin/seyir-defteri', label: 'Seyir Defteri', icon: Globe },
      { href: '/admin/seyir-defteri/plan', label: 'Seyahat Planım', icon: CalendarDays },
    ] : []),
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
    <div className="min-h-screen bg-neutral-950 flex">
      {/* Sidebar */}
      <aside className="w-64 bg-neutral-900 border-r border-neutral-800 flex flex-col fixed h-full">
        <div className="p-6 border-b border-neutral-800">
          <h1 className="font-display text-xl text-white">Admin Panel</h1>
          <p className="text-xs text-neutral-500 mt-1">Site Yönetimi</p>
        </div>

        <nav className="flex-1 p-4 overflow-y-auto">
          <ul className="space-y-1">
            {navItems.map((item) => {
              const isActive = pathname === item.href ||
                (item.href !== '/admin' && pathname.startsWith(item.href));
              const Icon = item.icon;

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={false}
                    className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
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

        <div className="p-4 border-t border-neutral-800 space-y-1">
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
            className="w-full flex items-center space-x-3 px-4 py-3 text-neutral-400 hover:text-red-400 hover:bg-neutral-800 rounded-lg transition-colors"
          >
            <LogOut className="w-5 h-5" />
            <span>Çıkış Yap</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 ml-64 overflow-auto min-h-screen">
        <div className="p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
