-- İletişim formu mesajları (/contact). Supabase → SQL Editor'da bir kez çalıştırılır.
-- Aynı metin supabase-schema.sql dosyasında "17. İLETİŞİM MESAJLARI" bölümündedir; ikisinden biri yeter.
-- Tekrar çalıştırmak güvenlidir: var olan mesajlara dokunmaz, tabloyu silmez.
--
--  • Ziyaretçi tabloya doğrudan yazamaz ve hiçbir mesajı okuyamaz. Mesaj yalnızca
--    public.contact_message_send() ile eklenir; fonksiyon alanları ve gönderim sıklığını denetler
--    (aynı kaynaktan saatte en çok 5, toplamda saatte en çok 60 mesaj).
--  • Mesajları yalnızca yönetici (public.is_admin()) okur, okundu işaretler ve siler.
--  • "sender", gönderenin IP adresinin günlük tuzla alınmış özetidir (SHA-256). IP adresinin kendisi saklanmaz.
--  • Bu adım yapılmadan da site çalışır: form, eskisi gibi e-posta taslağı açar.
begin;

create table if not exists public.contact_messages (
    id         uuid primary key default gen_random_uuid(),
    created_at timestamptz not null default now(),
    name       text not null check (char_length(name) between 1 and 120),
    email      text not null check (char_length(email) between 3 and 200 and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
    subject    text not null check (subject in ('photography', 'travel', 'permission', 'collaboration', 'other')),
    message    text not null check (char_length(message) between 1 and 5000),
    lang       text not null default 'tr' check (lang in ('tr', 'en')),
    sender     text not null check (sender ~ '^[0-9a-f]{64}$'),
    read_at    timestamptz
);

create index if not exists contact_messages_created_idx on public.contact_messages (created_at desc);
create index if not exists contact_messages_sender_idx on public.contact_messages (sender, created_at desc);

alter table public.contact_messages enable row level security;
revoke all on table public.contact_messages from public, anon, authenticated;
grant select, delete on table public.contact_messages to authenticated;
grant update (read_at) on table public.contact_messages to authenticated;

drop policy if exists "contact_messages admin read" on public.contact_messages;
drop policy if exists "contact_messages admin mark read" on public.contact_messages;
drop policy if exists "contact_messages admin delete" on public.contact_messages;

create policy "contact_messages admin read" on public.contact_messages
    for select to authenticated
    using ((select public.is_admin()));

create policy "contact_messages admin mark read" on public.contact_messages
    for update to authenticated
    using ((select public.is_admin()))
    with check ((select public.is_admin()));

create policy "contact_messages admin delete" on public.contact_messages
    for delete to authenticated
    using ((select public.is_admin()));

-- Mesajı ekler. Döner: 'ok' ya da sınır aşıldıysa 'limit'. Geçersiz alanlar hata verir (22023).
create schema if not exists contact_private;
revoke all on schema contact_private from public, anon, authenticated;
grant usage on schema contact_private to anon, authenticated;

create or replace function contact_private.submit_message(
    p_name text, p_email text, p_subject text, p_message text, p_lang text, p_sender text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
    if p_sender is null or p_sender !~ '^[0-9a-f]{64}$' then
        raise exception 'Gönderen bilgisi geçersiz.' using errcode = '22023';
    end if;

    -- Aynı anda gelen mesajlar sırayla sayılır.
    perform pg_advisory_xact_lock(hashtext('public.contact_messages'));

    if (select count(*) from public.contact_messages m
        where m.sender = p_sender and m.created_at > now() - interval '1 hour') >= 5
       or (select count(*) from public.contact_messages m
        where m.created_at > now() - interval '1 hour') >= 60 then
        return 'limit';
    end if;

    insert into public.contact_messages (name, email, subject, message, lang, sender)
    values (btrim(p_name), btrim(p_email), p_subject, btrim(p_message), coalesce(p_lang, 'tr'), p_sender);
    return 'ok';
end;
$$;

revoke all on function contact_private.submit_message(text, text, text, text, text, text) from public;
grant execute on function contact_private.submit_message(text, text, text, text, text, text) to anon, authenticated;

-- The Data API exposes only the restricted submission operation, never a privileged function.
create or replace function public.contact_message_send(
    p_name text, p_email text, p_subject text, p_message text, p_lang text, p_sender text
)
returns text
language sql
security invoker
set search_path = ''
as $$
    select contact_private.submit_message(p_name, p_email, p_subject, p_message, p_lang, p_sender);
$$;

revoke all on function public.contact_message_send(text, text, text, text, text, text) from public;
grant execute on function public.contact_message_send(text, text, text, text, text, text) to anon, authenticated;

-- API (PostgREST) yeni tabloyu ve fonksiyonu hemen görsün
notify pgrst, 'reload schema';

commit;
