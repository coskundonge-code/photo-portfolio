'use client';

import { useState, useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X, User, ShoppingBag, Globe, LogOut } from 'lucide-react';
import { Settings as SettingsType, Project } from '@/lib/types';
import { useLanguage } from '@/lib/language';
import { useAuth } from '@/lib/auth';
import { ATLAS_ENABLED, SHOP_ENABLED, TRAVEL_LOG_ENABLED, TRAVEL_LOG_URL } from '@/lib/features';
import CartDrawer from './CartDrawer';
import AuthModal from './AuthModal';

interface NavigationProps {
  projects?: Project[];
  settings?: SettingsType | null;
  actions?: ReactNode;
}

export default function Navigation({ settings, actions }: NavigationProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { language: saved, setLanguage, t: translate } = useLanguage();
  // Keep the first client render in sync with the server, then use the saved preference.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const language = ready ? saved : 'tr';
  const t = (key: string) => translate(key, language);
  const { user, member, signOut } = useAuth();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const updateCartCount = () => {
      const cart = JSON.parse(localStorage.getItem('cart') || '[]');
      setCartCount(cart.length);
    };
    
    updateCartCount();
    window.addEventListener('storage', updateCartCount);
    window.addEventListener('cartUpdated', updateCartCount);
    
    return () => {
      window.removeEventListener('storage', updateCartCount);
      window.removeEventListener('cartUpdated', updateCartCount);
    };
  }, []);

  const isAdminPage = pathname?.startsWith('/admin');
  if (isAdminPage) return null;

  const siteName = settings?.site_name || 'Coşkun Dönge';

  return (
    <>
      <nav className={`site-nav ${pathname === '/' ? 'site-night' : ''} fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${
        isScrolled ? 'bg-white/95 backdrop-blur-sm shadow-sm' : 'bg-white'
      }`}>
        <div className="max-w-[1800px] mx-auto px-4 lg:px-8">
          <div className="flex items-center justify-between h-16 lg:h-20">
            
            {/* Sol: Logo/İsim */}
            <Link href="/" className="site-wordmark flex-shrink-0">
              <strong>{siteName}</strong>
              <span>PHOTOGRAPHY</span>
            </Link>

            <div className="site-links hidden lg:flex items-center gap-10">
              <Link
                href="/"
                aria-current={pathname === '/' ? 'page' : undefined}
                className={`relative text-[15px] tracking-wide transition-colors pb-1 ${
                  pathname === '/'
                    ? 'text-black after:absolute after:bottom-0 after:left-0 after:w-full after:h-[1px] after:bg-black'
                    : 'text-neutral-700 hover:text-black'
                }`}
              >
                {t('nav.home')}
              </Link>

              <Link href="/gallery"
                aria-current={pathname === '/gallery' ? 'page' : undefined}
                className="relative text-[15px] tracking-wide transition-colors pb-1 text-neutral-700 hover:text-black">
                {t('nav.work')}
              </Link>

              {SHOP_ENABLED && (
                <Link
                  href="/shop"
                  className={`relative text-[15px] tracking-wide transition-colors pb-1 ${
                    pathname?.startsWith('/shop')
                      ? 'text-black after:absolute after:bottom-0 after:left-0 after:w-full after:h-[1px] after:bg-black'
                      : 'text-neutral-700 hover:text-black'
                  }`}
                >
                  {t('nav.shop')}
                </Link>
              )}
              {TRAVEL_LOG_ENABLED && !ATLAS_ENABLED && (
                <Link
                  href={TRAVEL_LOG_URL}
                  className={`relative text-[15px] tracking-wide whitespace-nowrap transition-colors pb-1 ${
                    pathname?.startsWith('/seyir-defteri')
                      ? 'text-black after:absolute after:bottom-0 after:left-0 after:w-full after:h-[1px] after:bg-black'
                      : 'text-neutral-700 hover:text-black'
                  }`}
                >
                  {t('nav.travelLog')}
                </Link>
              )}
              <Link
                href="/about"
                className={`relative text-[15px] tracking-wide transition-colors pb-1 ${
                  pathname === '/about'
                    ? 'text-black after:absolute after:bottom-0 after:left-0 after:w-full after:h-[1px] after:bg-black'
                    : 'text-neutral-700 hover:text-black'
                }`}
              >
                {t('nav.about')}
              </Link>
              <Link
                href="/contact"
                className={`relative text-[15px] tracking-wide transition-colors pb-1 ${
                  pathname === '/contact'
                    ? 'text-black after:absolute after:bottom-0 after:left-0 after:w-full after:h-[1px] after:bg-black'
                    : 'text-neutral-700 hover:text-black'
                }`}
              >
                {t('nav.contact')}
              </Link>
            </div>

            {/* Sağ: User, Cart, Language & Mobile Menu */}
            <div className={actions ? 'flex items-center gap-0 sm:gap-3' : 'flex items-center gap-3'}>
              {actions}
              {/* User Account */}
              {user ? (
                <div
                  className="relative"
                  onMouseEnter={() => setIsUserDropdownOpen(true)}
                  onMouseLeave={() => setIsUserDropdownOpen(false)}
                >
                  <button
                    className="p-2 hover:opacity-60 transition-opacity flex items-center gap-1"
                    title={t('auth.myAccount')}
                  >
                    <User className="w-5 h-5" strokeWidth={1.5} />
                  </button>
                  {isUserDropdownOpen && (
                    <div className="absolute right-0 top-full mt-2 w-48 bg-white text-neutral-900 border border-neutral-200 shadow-lg py-2">
                      <div className="px-4 py-2 border-b border-neutral-100">
                        <p className="text-sm font-medium truncate">{member?.name || user.email}</p>
                        <p className="text-xs text-neutral-500 truncate">{user.email}</p>
                      </div>
                      <Link
                        href="/account"
                        className="block px-4 py-2 text-sm hover:bg-neutral-50 transition-colors"
                        onClick={() => setIsUserDropdownOpen(false)}
                      >
                        {t('auth.myAccount')}
                      </Link>
                      {SHOP_ENABLED && (
                        <Link
                          href="/account"
                          className="block px-4 py-2 text-sm hover:bg-neutral-50 transition-colors"
                          onClick={() => setIsUserDropdownOpen(false)}
                        >
                          {t('auth.myOrders')}
                        </Link>
                      )}
                      <button
                        onClick={async () => {
                          await signOut();
                          setIsUserDropdownOpen(false);
                          router.push('/');
                        }}
                        className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-neutral-50 transition-colors flex items-center gap-2"
                      >
                        <LogOut className="w-4 h-4" />
                        {t('auth.logout')}
                      </button>
                    </div>
                  )}
                </div>
              ) : SHOP_ENABLED ? (
                // Üyelik yalnızca mağaza için var: mağaza kapalıyken ziyaretçiye giriş/üye ol simgesi gösterilmez.
                // Sahibinin girişi /admin üzerinden aynen çalışır.
                <button
                  onClick={() => setIsAuthOpen(true)}
                  className="p-2 hover:opacity-60 transition-opacity"
                  title={t('auth.login')}
                >
                  <User className="w-5 h-5" strokeWidth={1.5} />
                </button>
              ) : null}

              {SHOP_ENABLED && (
                <button
                  onClick={() => setIsCartOpen(true)}
                  className="p-2 hover:opacity-60 transition-opacity relative"
                  title={t('nav.myCart')}
                >
                  <ShoppingBag className="w-5 h-5" strokeWidth={1.5} />
                  {cartCount > 0 && (
                    <span className="absolute -top-1 -right-1 w-5 h-5 bg-black text-white text-xs rounded-full flex items-center justify-center">
                      {cartCount}
                    </span>
                  )}
                </button>
              )}

              {/* Language Switcher - Single Click Toggle */}
              <button
                onClick={() => setLanguage(language === 'en' ? 'tr' : 'en')}
                className="p-2 hover:opacity-60 transition-opacity flex items-center gap-1"
                title={language === 'en' ? 'Türkçe' : 'English'}
              >
                <Globe className="w-5 h-5" strokeWidth={1.5} />
                <span className="text-xs font-medium hidden sm:inline">
                  {language === 'en' ? 'TR' : 'EN'}
                </span>
              </button>

              <button
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                aria-label={language === 'tr' ? 'Menü' : 'Menu'} aria-expanded={isMenuOpen} className="lg:hidden p-2"
              >
                {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMenuOpen && (
          <div className="lg:hidden bg-white text-neutral-900 border-t">
            <div className="px-4 py-6 space-y-4">
              <Link href="/" className="block text-lg" onClick={() => setIsMenuOpen(false)}>{t('nav.home')}</Link>
              <Link href="/gallery" className="block text-lg" onClick={() => setIsMenuOpen(false)}>{t('nav.work')}</Link>
              {SHOP_ENABLED && (
                <Link href="/shop" className="block text-lg" onClick={() => setIsMenuOpen(false)}>{t('nav.shop')}</Link>
              )}
              {TRAVEL_LOG_ENABLED && !ATLAS_ENABLED && (
                <Link href={TRAVEL_LOG_URL} className="block text-lg" onClick={() => setIsMenuOpen(false)}>{t('nav.travelLog')}</Link>
              )}
              <Link href="/about" className="block text-lg" onClick={() => setIsMenuOpen(false)}>{t('nav.about')}</Link>
              <Link href="/contact" className="block text-lg" onClick={() => setIsMenuOpen(false)}>{t('nav.contact')}</Link>

              {/* Mobile Language Switcher - Single Click Toggle */}
              <div className="pt-4 border-t border-neutral-200">
                <button
                  onClick={() => { setLanguage(language === 'en' ? 'tr' : 'en'); setIsMenuOpen(false); }}
                  className="text-lg font-medium flex items-center gap-2"
                >
                  <Globe className="w-5 h-5" />
                  {language === 'en' ? 'Türkçe' : 'English'}
                </button>
              </div>
            </div>
          </div>
        )}
      </nav>

      {SHOP_ENABLED && <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} />}
      {SHOP_ENABLED && <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />}
    </>
  );
}
