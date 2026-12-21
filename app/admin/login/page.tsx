'use client';

import { useState } from 'react';
import { useAdminStore, type AdminLoginError } from '@/lib/store';
import { adminReturn } from '@/lib/adminReturn';
import { Lock, Eye, EyeOff, Loader2 } from 'lucide-react';

const ERROR_MESSAGES: Record<AdminLoginError, string> = {
  invalid: 'E-posta veya şifre hatalı.',
  unconfirmed:
    'Bu e-posta adresi henüz doğrulanmamış. Supabase → Authentication → Users bölümünden kullanıcıyı onaylayın.',
  'not-admin':
    'Bu hesabın yönetici yetkisi yok. Yetki, Supabase SQL Editor\'deki grant_admin komutuyla verilir (KURULUM-REHBERI.md → "Yönetici Hesabı").',
  setup:
    'Yönetici girişi henüz kurulmamış: Supabase → SQL Editor\'de supabase-schema.sql çalıştırılmalı (KURULUM-REHBERI.md → "Yönetici Hesabı").',
  storage: 'Oturum bu tarayıcıda saklanamadı. Tarayıcınızın bu site için çerezleri engellemediğinden emin olun.',
  network: 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edip tekrar deneyin.',
  unknown: 'Giriş yapılamadı. Biraz bekleyip tekrar deneyin.',
};

// Bu sayfaya yalnızca yönetici oturumu OLMAYANLAR ulaşır; oturumu olan yöneticiyi
// middleware.ts doğrudan /admin'e yönlendirir.
export default function AdminLoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAdminStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    const result = await login(email, password);

    if (result.ok) {
      // Tam sayfa geçişi: sunucu (middleware) yeni oturum çereziyle yeniden karar verir.
      // Bir yönetim bağlantısıyla gelindiyse ("sonra") girişten sonra o sayfa açılır.
      window.location.replace(adminReturn(new URLSearchParams(window.location.search).get('sonra')));
      return;
    }

    setError(ERROR_MESSAGES[result.error]);
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-neutral-950 flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-12">
          <h1 className="text-3xl font-semibold text-white mb-2">Admin Panel</h1>
          <p className="text-neutral-500">Devam etmek için yönetici hesabınızla giriş yapın</p>
        </div>

        {/* Login Form */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-8">
          <div className="flex items-center justify-center w-16 h-16 mx-auto mb-6 rounded-full bg-neutral-800">
            <Lock className="w-8 h-8 text-neutral-400" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <input
              type="email"
              name="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="E-posta"
              autoComplete="username"
              className="w-full px-4 py-3 bg-neutral-800 border border-neutral-700 rounded-lg text-white placeholder:text-neutral-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              required
              autoFocus
            />

            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Şifre"
                autoComplete="current-password"
                className="w-full px-4 py-3 bg-neutral-800 border border-neutral-700 rounded-lg text-white placeholder:text-neutral-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none pr-12"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-white transition-colors"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            {error && (
              <p role="alert" className="text-red-500 text-sm text-center">{error}</p>
            )}

            <button
              type="submit"
              disabled={isLoading || !email || !password}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors disabled:bg-neutral-700 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isLoading && <Loader2 className="w-5 h-5 animate-spin" />}
              {isLoading ? 'Giriş yapılıyor...' : 'Giriş Yap'}
            </button>
          </form>

        </div>

        {/* Back to site */}
        <p className="text-center mt-8">
          <a href="/" className="text-neutral-500 hover:text-white transition-colors text-sm">
            ← Siteye Dön
          </a>
        </p>
      </div>
    </div>
  );
}
