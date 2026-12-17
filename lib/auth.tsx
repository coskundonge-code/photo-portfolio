'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, getMemberProfile, Member } from './supabase';
import { clearAdminFlag } from './store';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  member: Member | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, name: string) => Promise<{ error: string | null; needsConfirmation: boolean }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        getMemberProfile(session.user.id).then(setMember);
      }
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Çıkış (bu sekmede, başka sekmede ya da üye menüsünden) görünüm bayrağını da kaldırır.
      // Bayrak yalnızca çıkışta silinir; oturumu olmayan bir ziyarette ona dokunulmaz
      // (Seyir Defteri düzenleme düğmelerini bu bayrağa göre gösterir).
      if (event === 'SIGNED_OUT') clearAdminFlag();

      setSession(session);
      setUser(session?.user ?? null);

      if (session?.user) {
        // Bu geri çağırmanın içinde başka bir Supabase çağrısı BEKLENMEZ: auth kütüphanesi
        // o sırada kendi kilidini tutar ve sonraki bütün Supabase istekleri askıda kalır
        // (ör. sekmeye geri dönünce). Profil bu yüzden geri çağırma bittikten sonra okunur.
        const userId = session.user.id;
        setTimeout(() => {
          getMemberProfile(userId).then(setMember);
        }, 0);
      } else {
        setMember(null);
      }

      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      return { error: error.message };
    }

    return { error: null };
  };

  const signUp = async (email: string, password: string, name: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      return { error: error.message, needsConfirmation: false };
    }

    // Üye kaydını veritabanındaki tetikleyici oluşturur. Oturum hemen açıldıysa
    // (e-posta doğrulaması kapalıysa) kayıt burada da tamamlanır; rol ve durum
    // alanlarını istemci belirleyemez, veritabanı belirler.
    if (data.user && data.session) {
      await supabase.from('members').upsert([{
        id: data.user.id,
        email: data.user.email,
        name,
      }], { onConflict: 'id' });
    }

    // Check if email confirmation is required
    const needsConfirmation = !!(data.user?.identities?.length === 0 ||
      (data.user && !data.session));

    return { error: null, needsConfirmation };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setMember(null);
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });

    if (error) {
      return { error: error.message };
    }

    return { error: null };
  };

  return (
    <AuthContext.Provider value={{
      user,
      session,
      member,
      loading,
      signIn,
      signUp,
      signOut,
      resetPassword,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
