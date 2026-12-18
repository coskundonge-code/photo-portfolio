'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2, Mail, RefreshCw, Reply, Trash2, Check } from 'lucide-react';
import { supabase } from '@/lib/supabase';

// İletişim formundan gelen mesajlar. Yalnızca yönetici görür (veritabanı kuralı: is_admin()).
// Oturum kontrolü app/admin/layout.tsx ve middleware.ts tarafından yapılır.
type Message = {
  id: string;
  created_at: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  lang: string;
  read_at: string | null;
};

// Tablo ya da fonksiyon yoksa (veritabanı adımı yapılmadıysa) Supabase bu kodlardan birini döner.
const isMissingTable = (code?: string) => ['42P01', 'PGRST205', 'PGRST202', '42883'].includes(code || '');

const SUBJECTS: Record<string, string> = {
  photography: 'Fotoğraflar ve galeri',
  travel: 'Seyir Defteri ve rotalar',
  permission: 'Fotoğraf kullanım izni',
  collaboration: 'Sergi ve iş birliği',
  other: 'Diğer',
};

const when = (iso: string) =>
  new Date(iso).toLocaleString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function AdminMessagesPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'setup' | 'error'>('loading');
  const [open, setOpen] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState('loading');
    const { data, error } = await supabase
      .from('contact_messages')
      .select('id, created_at, name, email, subject, message, lang, read_at')
      .order('created_at', { ascending: false })
      .limit(300);
    if (error) {
      setState(isMissingTable(error.code) ? 'setup' : 'error');
      return;
    }
    setMessages(data as Message[]);
    setState('ready');
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function markRead(m: Message) {
    if (m.read_at) return;
    const read_at = new Date().toISOString();
    const { error } = await supabase.from('contact_messages').update({ read_at }).eq('id', m.id);
    if (!error) {
      setMessages((list) => list.map((x) => (x.id === m.id ? { ...x, read_at } : x)));
      window.dispatchEvent(new Event('contact-messages-changed'));
    }
  }

  async function remove(m: Message) {
    if (confirmDelete !== m.id) {
      setConfirmDelete(m.id);
      return;
    }
    setBusy(m.id);
    const { error } = await supabase.from('contact_messages').delete().eq('id', m.id);
    setBusy(null);
    setConfirmDelete(null);
    if (!error) {
      setMessages((list) => list.filter((x) => x.id !== m.id));
      window.dispatchEvent(new Event('contact-messages-changed'));
    }
  }

  const unread = messages.filter((m) => !m.read_at).length;

  return (
    <div className="min-h-screen bg-neutral-950">
      <div className="bg-neutral-900 border-b border-neutral-800">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/admin" className="text-neutral-400 hover:text-white" aria-label="Panele dön">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-xl font-semibold text-white">Mesajlar</h1>
            {state === 'ready' && (
              <span className="text-sm text-neutral-400">
                {messages.length} mesaj{unread ? ` · ${unread} okunmamış` : ''}
              </span>
            )}
          </div>
          <button
            onClick={load}
            className="flex items-center gap-2 px-4 py-2 bg-neutral-800 text-white rounded-lg hover:bg-neutral-700 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${state === 'loading' ? 'animate-spin' : ''}`} />
            Yenile
          </button>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 py-8">
        {state === 'loading' && (
          <div className="flex justify-center py-20">
            <Loader2 className="w-8 h-8 animate-spin text-neutral-500" />
          </div>
        )}

        {state === 'setup' && (
          <div className="bg-neutral-900 border border-amber-700/50 rounded-xl p-6 text-neutral-300 leading-relaxed">
            <p className="text-white font-medium mb-2">Mesaj kaydı henüz kurulmadı.</p>
            <p>
              Supabase’de bir kez <code className="text-amber-300">docs/contact-messages.sql</code> dosyası çalıştırılınca
              iletişim formundan gelen mesajlar burada listelenir. O zamana kadar form, ziyaretçinin e-posta
              uygulamasında size yazılmış bir taslak açar.
            </p>
          </div>
        )}

        {state === 'error' && (
          <div className="bg-neutral-900 border border-red-800/60 rounded-xl p-6 text-neutral-300">
            Mesajlar yüklenemedi. Bağlantınızı kontrol edip “Yenile”ye basın.
          </div>
        )}

        {state === 'ready' && !messages.length && (
          <div className="text-center py-20 text-neutral-400">
            <Mail className="w-10 h-10 mx-auto mb-4 text-neutral-600" />
            Henüz mesaj yok.
          </div>
        )}

        {state === 'ready' && messages.length > 0 && (
          <ul className="space-y-3">
            {messages.map((m) => {
              const expanded = open === m.id;
              const reply =
                'mailto:' +
                encodeURIComponent(m.email) +
                '?subject=' +
                encodeURIComponent('Re: ' + (SUBJECTS[m.subject] || m.subject));
              return (
                <li
                  key={m.id}
                  className={`bg-neutral-900 border rounded-xl ${m.read_at ? 'border-neutral-800' : 'border-blue-700/60'}`}
                >
                  <button
                    className="w-full text-left p-4 flex items-start gap-4"
                    aria-expanded={expanded}
                    onClick={() => {
                      setOpen(expanded ? null : m.id);
                      setConfirmDelete(null);
                      markRead(m);
                    }}
                  >
                    <span
                      className={`mt-2 w-2 h-2 rounded-full shrink-0 ${m.read_at ? 'bg-transparent' : 'bg-blue-500'}`}
                      aria-label={m.read_at ? undefined : 'Okunmamış'}
                    />
                    <span className="flex-1 min-w-0">
                      <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                        <span className={`text-white ${m.read_at ? '' : 'font-semibold'}`}>{m.name}</span>
                        <span className="text-xs text-neutral-500">{when(m.created_at)}</span>
                      </span>
                      <span className="block text-sm text-neutral-400">
                        {SUBJECTS[m.subject] || m.subject}
                        {m.lang === 'en' ? ' · İngilizce' : ''}
                      </span>
                      {!expanded && <span className="block text-sm text-neutral-500 truncate mt-1">{m.message}</span>}
                    </span>
                  </button>
                  {expanded && (
                    <div className="px-4 pb-4 pl-10">
                      <p className="text-neutral-200 whitespace-pre-wrap leading-relaxed break-words">{m.message}</p>
                      <p className="text-sm text-neutral-400 mt-4 break-all">{m.email}</p>
                      <div className="flex flex-wrap gap-2 mt-4">
                        <a
                          href={reply}
                          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg"
                        >
                          <Reply className="w-4 h-4" /> Yanıtla
                        </a>
                        <button
                          onClick={() => remove(m)}
                          disabled={busy === m.id}
                          className={`flex items-center gap-2 px-4 py-2 text-sm rounded-lg ${
                            confirmDelete === m.id
                              ? 'bg-red-600 hover:bg-red-700 text-white'
                              : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-300'
                          }`}
                        >
                          {confirmDelete === m.id ? <Check className="w-4 h-4" /> : <Trash2 className="w-4 h-4" />}
                          {confirmDelete === m.id ? 'Silmek için tekrar bas' : 'Sil'}
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
