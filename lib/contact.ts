import { z } from 'zod';

// The settings field accepts a profile URL or a handle.
export function instagramHandle(value?: string) {
  const handle = value
    ?.trim()
    .replace(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i, '')
    .replace(/^@/, '')
    .split(/[/?#]/)[0];
  return handle && /^[a-z0-9._]+$/i.test(handle) ? handle : undefined;
}

export function emailDraft(recipient: string, subject: string, message: string, name: string, reply: string) {
  const body = [message, '', name, reply].join('\r\n');
  return (
    'mailto:' + recipient + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body)
  );
}

// İletişim formunun alanları (tarayıcı ve sunucu aynı kuralları kullanır; veritabanı da aynısını denetler).
export const contactSubjects = ['photography', 'travel', 'permission', 'collaboration', 'other'] as const;
export const contactMessage = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(200),
  subject: z.enum(contactSubjects),
  message: z.string().trim().min(1).max(5000),
  lang: z.enum(['tr', 'en']),
});
