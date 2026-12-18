import { createHash } from 'crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { anonClient, isMissingTable, sameOrigin } from '@/lib/travelLog';
import { contactMessage } from '@/lib/contact';

// İletişim formu: mesajı veritabanına yazar (yalnızca yönetici okur; bkz. docs/contact-messages.sql).
//   200 { ok: true }      mesaj alındı
//   429 { error: 'limit'} kısa sürede çok fazla mesaj
//   503 { off: true }     mesaj tablosu henüz kurulmadı → form eskisi gibi e-posta taslağı açar
// Botlara karşı: gizli "website" alanı dolu gelirse ya da form 3 saniyeden kısa sürede gönderilirse
// mesaj kaydedilmez ama başarılı görünür (bot tekrar denemesin).
export const dynamic = 'force-dynamic';

const MAX_BODY = 20_000;
const NO_STORE = { 'Cache-Control': 'no-store' };
const reply = (body: object, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

const body = contactMessage.extend({
  website: z.string().max(200).optional(),
  elapsed: z.number().nonnegative().optional(),
});

// IP adresi saklanmaz: yalnızca gün içinde değişmeyen, geri çevrilemez bir özeti sıklık sınırı için kullanılır.
function senderOf(request: Request) {
  const ip =
    request.headers.get('x-real-ip') ||
    (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
    'bilinmiyor';
  const day = new Date().toISOString().slice(0, 10);
  const salt = process.env.CONTACT_SALT || process.env.NEXT_PUBLIC_SUPABASE_URL || 'coskundonge';
  return createHash('sha256').update(`${salt}|${day}|${ip}`).digest('hex');
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: 'kaynak' }, 403);
  if (!(request.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) {
    return reply({ error: 'bicim' }, 415);
  }
  if (Number(request.headers.get('content-length') || 0) > MAX_BODY) return reply({ error: 'buyuk' }, 413);
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY) return reply({ error: 'buyuk' }, 413);

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return reply({ error: 'bicim' }, 400);
  }
  const parsed = body.safeParse(raw);
  if (!parsed.success) return reply({ error: 'bicim' }, 400);
  const m = parsed.data;
  if (m.website || (m.elapsed !== undefined && m.elapsed < 3000)) return reply({ ok: true });

  const db = anonClient();
  if (!db) return reply({ off: true }, 503);
  const { data, error } = await db.rpc('contact_message_send', {
    p_name: m.name,
    p_email: m.email,
    p_subject: m.subject,
    p_message: m.message,
    p_lang: m.lang,
    p_sender: senderOf(request),
  });
  if (error) return isMissingTable(error.code) ? reply({ off: true }, 503) : reply({ error: 'kayit' }, 502);
  if (data === 'limit') return reply({ error: 'limit' }, 429);
  return reply({ ok: true });
}
