-- =====================================================================
--  COŞKUN DÖNGE PHOTO PORTFOLIO — SUPABASE VERİTABANI ŞEMASI
-- =====================================================================
--  Bu dosya TEKRAR TEKRAR ÇALIŞTIRILABİLİR (idempotent):
--    • Boş bir Supabase projesinde tüm tabloları sıfırdan kurar.
--    • Nisan 2026'da eski şemayla geri yüklenen veritabanını (uiwnhmhxqkhlhmnrmroq)
--      uygulamanın beklediği hale getirir; mevcut verilere dokunmaz.
--
--  Nasıl çalıştırılır:
--    Supabase Dashboard → SQL Editor → New query → bu dosyanın tamamını yapıştır → Run
--
--  Uygulamanın (lib/supabase.ts) beklediği tablolar:
--    settings, projects, photos, products, product_sizes, frame_options,
--    customers, orders, order_items, cart_items, members, admin_users,
--    travel_log (Seyir Defteri)
--
--  GÜVENLİK: Yazma işlemleri yalnızca yöneticiye açıktır (bölüm 13–16). Dosyayı
--  çalıştırdıktan sonra yönetici hesabını bir kez tanımlamak gerekir:
--      select public.grant_admin('yonetici@ornek.com');
--  Ayrıntı: KURULUM-REHBERI.md → "Yönetici Hesabı".
-- =====================================================================

begin;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 0. Ortak updated_at tetikleyici fonksiyonu
-- ---------------------------------------------------------------------
create or replace function public.update_updated_at_column()
returns trigger
language plpgsql
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 1. SETTINGS (site ayarları, tek satır: id = 'main')
-- ---------------------------------------------------------------------
create table if not exists public.settings (
    id          varchar(50) primary key default 'main',
    site_name   varchar(255) default 'Coşkun Dönge',
    created_at  timestamptz default now(),
    updated_at  timestamptz default now()
);

alter table public.settings
    add column if not exists site_description text,
    add column if not exists contact_email    varchar(255),
    add column if not exists instagram_url    varchar(255),
    add column if not exists about_text       text,
    add column if not exists about_image      text,
    add column if not exists email            varchar(255),
    add column if not exists instagram        varchar(255),
    add column if not exists linkedin         varchar(255),
    add column if not exists footer_text      text,
    add column if not exists menu_overview    varchar(100) default 'Overview',
    add column if not exists menu_work        varchar(100) default 'Work',
    add column if not exists menu_shop        varchar(100) default 'Shop',
    add column if not exists menu_about       varchar(100) default 'About',
    add column if not exists menu_contact     varchar(100) default 'Contact';

insert into public.settings (id, site_name)
values ('main', 'Coşkun Dönge')
on conflict (id) do nothing;

-- Eski sütunlardaki değerleri yeni sütunlara taşı (yalnızca boşsa)
update public.settings
set    email     = coalesce(email, nullif(contact_email, 'hello@example.com')),
       instagram = coalesce(instagram, instagram_url)
where  id = 'main';

-- ---------------------------------------------------------------------
-- 2. PROJECTS (koleksiyonlar)
-- ---------------------------------------------------------------------
create table if not exists public.projects (
    id          uuid primary key default gen_random_uuid(),
    title       varchar(255) not null,
    slug        varchar(255) not null unique,
    description text,
    cover_image text,
    order_index integer default 0,
    is_visible  boolean default true,
    created_at  timestamptz default now(),
    updated_at  timestamptz default now()
);

alter table public.projects
    add column if not exists description text,
    add column if not exists cover_image text,
    add column if not exists order_index integer default 0,
    add column if not exists is_visible  boolean default true;

create index if not exists idx_projects_slug    on public.projects(slug);
create index if not exists idx_projects_visible on public.projects(is_visible);

-- ---------------------------------------------------------------------
-- 3. PHOTOS (fotoğraflar; dosyalar Cloudinary'de, metadata burada)
-- ---------------------------------------------------------------------
create table if not exists public.photos (
    id            uuid primary key default gen_random_uuid(),
    title         varchar(255),
    description   text,
    url           text not null,
    thumbnail_url text,
    project_id    uuid references public.projects(id) on delete set null,
    order_index   integer default 0,
    created_at    timestamptz default now(),
    updated_at    timestamptz default now()
);

alter table public.photos
    add column if not exists description   text,
    add column if not exists thumbnail_url text,
    add column if not exists order_index   integer default 0,
    add column if not exists is_featured   boolean default false,
    add column if not exists width         integer,
    add column if not exists height        integer,
    add column if not exists orientation   varchar(20),
    add column if not exists theme         varchar(50);

update public.photos
set    orientation = case when height > width then 'portrait' else 'landscape' end
where  orientation is null and width is not null and height is not null;

create index if not exists idx_photos_project  on public.photos(project_id);
create index if not exists idx_photos_order    on public.photos(order_index);
create index if not exists idx_photos_featured on public.photos(is_featured);

-- ---------------------------------------------------------------------
-- 4. PRODUCTS (mağaza ürünleri)
-- ---------------------------------------------------------------------
create table if not exists public.products (
    id           uuid primary key default gen_random_uuid(),
    photo_id     uuid references public.photos(id) on delete cascade,
    title        varchar(255) not null,
    description  text,
    story        text,
    base_price   numeric(10,2) not null default 0,
    edition_type varchar(50) default 'open',
    edition_total integer,
    edition_sold  integer default 0,
    is_active    boolean default true,
    is_available boolean default true,
    paper_type   varchar(100),
    print_method varchar(100),
    order_index  integer default 0,
    created_at   timestamptz default now(),
    updated_at   timestamptz default now()
);

alter table public.products
    add column if not exists photo_id      uuid references public.photos(id) on delete cascade,
    add column if not exists description   text,
    add column if not exists story         text,
    add column if not exists edition_type  varchar(50) default 'open',
    add column if not exists edition_total integer,
    add column if not exists edition_sold  integer default 0,
    add column if not exists is_active     boolean,
    add column if not exists is_available  boolean default true,
    add column if not exists paper_type    varchar(100),
    add column if not exists print_method  varchar(100),
    add column if not exists order_index   integer default 0;

-- Eski şemadaki is_available değerini yeni is_active sütununa taşı
update public.products
set    is_active = coalesce(is_active, is_available, true)
where  is_active is null;

alter table public.products alter column is_active set default true;
alter table public.products alter column is_active set not null;

-- Eski şemadaki 'collector' edisyonu uygulamada 'limited' olarak adlandırılıyor
do $$
declare
    c record;
begin
    for c in
        select conname
        from   pg_constraint
        where  conrelid = 'public.products'::regclass
        and    contype  = 'c'
        and    pg_get_constraintdef(oid) ilike '%edition_type%'
    loop
        execute format('alter table public.products drop constraint %I', c.conname);
    end loop;
end $$;

update public.products set edition_type = 'limited' where edition_type = 'collector';
update public.products set edition_type = 'open'    where edition_type is null;

alter table public.products
    add constraint products_edition_type_check
    check (edition_type in ('open', 'limited'));

-- is_active ve is_available her zaman aynı değeri taşısın (eski/yeni istemci uyumu)
create or replace function public.products_sync_availability()
returns trigger
language plpgsql
as $$
begin
    if tg_op = 'INSERT' then
        new.is_active    := coalesce(new.is_active, new.is_available, true);
        new.is_available := new.is_active;
    else
        if new.is_active is distinct from old.is_active then
            new.is_available := new.is_active;
        elsif new.is_available is distinct from old.is_available then
            new.is_active := coalesce(new.is_available, true);
        end if;
    end if;
    return new;
end;
$$;

drop trigger if exists products_sync_availability on public.products;
create trigger products_sync_availability
    before insert or update on public.products
    for each row execute function public.products_sync_availability();

create index if not exists idx_products_active    on public.products(is_active);
create index if not exists idx_products_available on public.products(is_available);
create index if not exists idx_products_photo     on public.products(photo_id);
create index if not exists idx_products_edition   on public.products(edition_type);

-- ---------------------------------------------------------------------
-- 5. PRODUCT_SIZES (ürün başına baskı boyutları ve fiyatları)
-- ---------------------------------------------------------------------
create table if not exists public.product_sizes (
    id          uuid primary key default gen_random_uuid(),
    product_id  uuid not null references public.products(id) on delete cascade,
    name        varchar(100) not null,
    dimensions  varchar(100),
    price       numeric(10,2) not null default 0,
    order_index integer default 0,
    created_at  timestamptz default now()
);

create index if not exists idx_product_sizes_product on public.product_sizes(product_id);

-- ---------------------------------------------------------------------
-- 6. FRAME_OPTIONS (çerçeve seçenekleri)
-- ---------------------------------------------------------------------
create table if not exists public.frame_options (
    id          uuid primary key default gen_random_uuid(),
    name        varchar(100) not null,
    color       varchar(50),
    price       numeric(10,2) not null default 0,
    order_index integer default 0,
    is_active   boolean default true,
    created_at  timestamptz default now()
);

insert into public.frame_options (name, color, price, order_index, is_active)
select * from (values
    ('Black',  '#1a1a1a',   0, 0, true),
    ('White',  '#f8f8f8',   0, 1, true),
    ('Oak',    '#c9a66b', 200, 2, true),
    ('Walnut', '#5d4037', 200, 3, true)
) as v(name, color, price, order_index, is_active)
where not exists (select 1 from public.frame_options);

-- ---------------------------------------------------------------------
-- 7. CUSTOMERS (sipariş veren müşteriler)
-- ---------------------------------------------------------------------
create table if not exists public.customers (
    id          uuid primary key default gen_random_uuid(),
    email       varchar(255) not null unique,
    name        varchar(255),
    phone       varchar(50),
    address     text,
    city        varchar(100),
    postal_code varchar(20),
    country     varchar(100),
    is_guest    boolean default true,
    created_at  timestamptz default now(),
    updated_at  timestamptz default now()
);

-- ---------------------------------------------------------------------
-- 8. ORDERS (siparişler)
-- ---------------------------------------------------------------------
create table if not exists public.orders (
    id               uuid primary key default gen_random_uuid(),
    customer_id      uuid references public.customers(id) on delete set null,
    customer_name    varchar(255) not null,
    customer_email   varchar(255) not null,
    customer_phone   varchar(50),
    customer_address text,
    shipping_address text,
    total_amount     numeric(10,2) not null default 0,
    status           varchar(50) default 'pending',
    payment_method   varchar(50),
    payment_status   varchar(50) default 'pending',
    tracking_number  varchar(100),
    notes            text,
    created_at       timestamptz default now(),
    updated_at       timestamptz default now()
);

alter table public.orders
    add column if not exists customer_id      uuid references public.customers(id) on delete set null,
    add column if not exists customer_phone   varchar(50),
    add column if not exists customer_address text,
    add column if not exists shipping_address text,
    add column if not exists payment_method   varchar(50),
    add column if not exists payment_status   varchar(50) default 'pending',
    add column if not exists tracking_number  varchar(100),
    add column if not exists notes            text;

-- Uygulama shipping_address kullanır; eski zorunlu customer_address serbest bırakılır
alter table public.orders alter column customer_address drop not null;

create index if not exists idx_orders_status   on public.orders(status);
create index if not exists idx_orders_email    on public.orders(customer_email);
create index if not exists idx_orders_customer on public.orders(customer_id);

-- ---------------------------------------------------------------------
-- 9. ORDER_ITEMS (sipariş kalemleri)
-- ---------------------------------------------------------------------
create table if not exists public.order_items (
    id            uuid primary key default gen_random_uuid(),
    order_id      uuid references public.orders(id) on delete cascade,
    product_id    uuid references public.products(id) on delete set null,
    product_title varchar(255),
    quantity      integer default 1,
    size          varchar(100),
    size_name     varchar(100),
    frame         varchar(100),
    frame_option  varchar(100),
    frame_name    varchar(100),
    style         varchar(50),
    paper         varchar(100),
    paper_type    varchar(100),
    unit_price    numeric(10,2) not null default 0,
    created_at    timestamptz default now()
);

alter table public.order_items
    add column if not exists product_title varchar(255),
    add column if not exists quantity      integer default 1,
    add column if not exists size          varchar(100),
    add column if not exists size_name     varchar(100),
    add column if not exists frame         varchar(100),
    add column if not exists frame_option  varchar(100),
    add column if not exists frame_name    varchar(100),
    add column if not exists style         varchar(50),
    add column if not exists paper         varchar(100),
    add column if not exists paper_type    varchar(100),
    add column if not exists unit_price    numeric(10,2) not null default 0;

alter table public.order_items alter column product_title drop not null;

create index if not exists idx_order_items_order on public.order_items(order_id);

-- ---------------------------------------------------------------------
-- 10. CART_ITEMS (sunucu tarafı sepet)
-- ---------------------------------------------------------------------
create table if not exists public.cart_items (
    id          uuid primary key default gen_random_uuid(),
    session_id  varchar(255) not null,
    customer_id uuid references public.customers(id) on delete set null,
    product_id  uuid not null references public.products(id) on delete cascade,
    size_id     uuid references public.product_sizes(id) on delete set null,
    frame_id    uuid references public.frame_options(id) on delete set null,
    style       varchar(50) default 'mat',
    quantity    integer default 1,
    created_at  timestamptz default now(),
    updated_at  timestamptz default now()
);

create index if not exists idx_cart_items_session on public.cart_items(session_id);

-- ---------------------------------------------------------------------
-- 11. MEMBERS (üyelik; auth.users ile 1:1)
-- ---------------------------------------------------------------------
create table if not exists public.members (
    id              uuid primary key references auth.users(id) on delete cascade,
    email           varchar(255) not null,
    name            varchar(255),
    phone           varchar(50),
    is_active       boolean default true,
    role            varchar(20) default 'member' check (role in ('member', 'admin')),
    membership_type varchar(50),
    notes           text,
    last_login      timestamptz,
    created_at      timestamptz default now(),
    updated_at      timestamptz default now()
);

alter table public.members
    add column if not exists phone           varchar(50),
    add column if not exists is_active       boolean default true,
    add column if not exists role            varchar(20) default 'member',
    add column if not exists membership_type varchar(50),
    add column if not exists notes           text,
    add column if not exists last_login      timestamptz;

create index if not exists idx_members_email on public.members(email);

-- Yeni auth kullanıcısı için otomatik üye kaydı
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.members (id, email, name, is_active, role)
    values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'name', ''), true, 'member')
    on conflict (id) do update set email = excluded.email;
    return new;
end;
$$;

do $$
begin
    drop trigger if exists on_auth_user_created on auth.users;
    create trigger on_auth_user_created
        after insert on auth.users
        for each row execute function public.handle_new_auth_user();
exception
    when insufficient_privilege then
        raise notice 'auth.users tetikleyicisi kurulamadı (yetki yok); üye kaydı uygulama tarafından oluşturulur.';
end $$;

-- ---------------------------------------------------------------------
-- 12. updated_at tetikleyicileri
-- ---------------------------------------------------------------------
do $$
declare
    t text;
begin
    foreach t in array array['settings', 'projects', 'photos', 'products', 'customers', 'orders', 'cart_items', 'members']
    loop
        execute format('drop trigger if exists update_%s_updated_at on public.%I', t, t);
        execute format(
            'create trigger update_%s_updated_at before update on public.%I for each row execute function public.update_updated_at_column()',
            t, t
        );
    end loop;
end $$;

-- ---------------------------------------------------------------------
-- 13. YÖNETİCİ (ADMIN) YETKİSİ
-- ---------------------------------------------------------------------
--  Yönetim paneline Supabase Auth ile (e-posta + şifre) girilir. Kimin yönetici
--  olduğu yalnızca bu tabloda tutulur. Tabloya API üzerinden (anon / authenticated
--  anahtarlarıyla) yazılamaz ve tablo okunamaz; kayıt yalnızca SQL Editor'dan
--  eklenir:
--
--      select public.grant_admin('yonetici@ornek.com');
--
--  Adımlar: KURULUM-REHBERI.md → "Yönetici Hesabı".
create table if not exists public.admin_users (
    user_id    uuid primary key references auth.users(id) on delete cascade,
    created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
revoke all on table public.admin_users from public, anon, authenticated;

-- Oturum açmış kullanıcı yönetici mi? RLS politikaları, middleware ve yönetim
-- paneli (rpc) bunu kullanır. security definer: admin_users tablosunu yalnızca bu
-- fonksiyon okuyabilir.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from   public.admin_users a
        where  a.user_id = (select auth.uid())
    );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

-- Yönetici ekleme / çıkarma. YALNIZCA SQL Editor'dan çalışır: API rollerinin
-- (anon, authenticated) bu fonksiyonları çalıştırma izni yoktur; fonksiyonlar
-- çağıranın yetkisiyle çalıştığı için izin verilse bile admin_users'a yazamazlar.
create or replace function public.grant_admin(admin_email text)
returns text
language plpgsql
set search_path = ''
as $$
declare
    target_id    uuid;
    target_email text;
begin
    select u.id, u.email
    into   target_id, target_email
    from   auth.users u
    where  lower(u.email) = lower(trim(admin_email))
    order  by u.created_at
    limit  1;

    if target_id is null then
        raise exception 'Bu e-posta ile kayıtlı kullanıcı yok: %. Önce Supabase → Authentication → Users → Add user ile oluşturun.', admin_email;
    end if;

    insert into public.admin_users (user_id)
    values (target_id)
    on conflict (user_id) do nothing;

    -- Üye listesinde "Yönetici" etiketiyle görünsün (yetki bu etiketten gelmez)
    insert into public.members (id, email, role, is_active)
    values (target_id, target_email, 'admin', true)
    on conflict (id) do update set role = 'admin';

    return format('Tamam: %s artık yönetici.', target_email);
end;
$$;

create or replace function public.revoke_admin(admin_email text)
returns text
language plpgsql
set search_path = ''
as $$
declare
    target_id uuid;
begin
    select u.id
    into   target_id
    from   auth.users u
    where  lower(u.email) = lower(trim(admin_email))
    order  by u.created_at
    limit  1;

    if target_id is null then
        raise exception 'Bu e-posta ile kayıtlı kullanıcı yok: %', admin_email;
    end if;

    delete from public.admin_users where user_id = target_id;
    update public.members set role = 'member' where id = target_id;

    return format('Tamam: %s artık yönetici değil.', admin_email);
end;
$$;

revoke all on function public.grant_admin(text)  from public, anon, authenticated;
revoke all on function public.revoke_admin(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 14. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
--  Kural:
--    • İçerik tabloları (settings, projects, photos, products, product_sizes,
--      frame_options): herkes OKUR; yalnızca yönetici ekler / değiştirir / siler.
--    • Kişisel veri tabloları (customers, orders, order_items, cart_items,
--      members): anon anahtarla ne okunur ne yazılır. Üye yalnızca kendi kaydını
--      ve kendi siparişlerini görür; gerisi yalnızca yöneticinindir.
--
--  Politikalar "izin verici"dir (biri izin verirse erişim açılır). Bu yüzden bu
--  tablolardaki TÜM eski politikalar, adları ne olursa olsun, önce kaldırılır;
--  dosya çalıştıktan sonra geriye yalnızca aşağıda tanımlananlar kalır.
do $$
declare
    content_tables text[] := array[
        'settings', 'projects', 'photos', 'products', 'product_sizes', 'frame_options'
    ];
    private_tables text[] := array[
        'customers', 'orders', 'order_items', 'cart_items', 'members'
    ];
    t text;
    p record;
begin
    for p in
        select policyname, tablename
        from   pg_policies
        where  schemaname = 'public'
        and    tablename  = any (content_tables || private_tables || array['admin_users'])
    loop
        execute format('drop policy %I on public.%I', p.policyname, p.tablename);
    end loop;

    foreach t in array content_tables || private_tables
    loop
        execute format('alter table public.%I enable row level security', t);

        -- Tablo izinleri de daraltılır: yanlışlıkla izin verici bir politika
        -- eklense bile anon anahtar bu tablolara yazamaz.
        execute format('revoke all on table public.%I from public, anon, authenticated', t);
        execute format('grant select, insert, update, delete on table public.%I to authenticated', t);

        execute format(
            'create policy %I on public.%I for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',
            t || ' admin full access', t
        );
    end loop;

    foreach t in array content_tables
    loop
        execute format('grant select on table public.%I to anon', t);
        execute format(
            'create policy %I on public.%I for select to anon, authenticated using (true)',
            t || ' public read', t
        );
    end loop;
end $$;

-- Üye kendi kaydını görür, oluşturur ve günceller (korunan sütunlar: aşağıdaki tetikleyici)
create policy "members read own" on public.members
    for select to authenticated
    using (id = (select auth.uid()));

create policy "members insert own" on public.members
    for insert to authenticated
    with check (id = (select auth.uid()));

create policy "members update own" on public.members
    for update to authenticated
    using (id = (select auth.uid()))
    with check (id = (select auth.uid()));

-- Üye yalnızca kendi e-postasına kesilmiş siparişleri görür
create policy "orders read own" on public.orders
    for select to authenticated
    using (lower(customer_email) = lower((select auth.jwt()) ->> 'email'));

-- Alt sorgu orders tablosunun politikalarından geçer: yalnızca görebildiği siparişin kalemleri
create policy "order_items read own" on public.order_items
    for select to authenticated
    using (exists (select 1 from public.orders o where o.id = order_items.order_id));

-- Üyeler kendi kayıtlarında yönetime ait alanları değiştiremez.
--   • role: API üzerinden hiç değişmez (yalnızca grant_admin / revoke_admin yazar)
--   • is_active, membership_type, notes, email: yalnızca yönetici değiştirir
-- SQL Editor (postgres), service_role ve auth tetikleyicisi bu kısıttan etkilenmez.
create or replace function public.members_guard_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if current_user not in ('anon', 'authenticated') then
        return new;
    end if;

    if tg_op = 'INSERT' then
        new.role := 'member';
    else
        new.role := old.role;
    end if;

    if not public.is_admin() then
        if tg_op = 'INSERT' then
            new.email           := coalesce((select auth.jwt()) ->> 'email', new.email);
            new.is_active       := true;
            new.membership_type := null;
            new.notes           := null;
        else
            new.email           := old.email;
            new.is_active       := old.is_active;
            new.membership_type := old.membership_type;
            new.notes           := old.notes;
        end if;
    end if;

    return new;
end;
$$;

drop trigger if exists members_guard_columns on public.members;
create trigger members_guard_columns
    before insert or update on public.members
    for each row execute function public.members_guard_columns();

-- Tetikleyici kurulmadan önce kaydolmuş kullanıcıların eksik üye kayıtlarını tamamla
do $$
begin
    insert into public.members (id, email, name)
    select u.id, u.email, coalesce(u.raw_user_meta_data ->> 'name', '')
    from   auth.users u
    where  u.email is not null
    on conflict (id) do nothing;
exception
    when insufficient_privilege then
        raise notice 'auth.users okunamadı (yetki yok); eksik üye kayıtları tamamlanmadı.';
end $$;

-- ---------------------------------------------------------------------
-- 15. STORAGE ("photos" kovası: RAW dosyalar ve Hakkımda görseli)
-- ---------------------------------------------------------------------
--  Kova herkese açık (public) ise dosyalar bağlantıyla okunmaya devam eder; yükleme,
--  değiştirme ve silme yalnızca yöneticiye açıktır.
--
--  Eskiden yönetim paneli anon anahtarla yüklediği için "photos" kovasına herkese
--  yazma izni veren politikalar eklenmiş olabilir; bunlar burada kaldırılır.
--  Kapsam bilerek dardır: yalnızca YAZMA politikaları ve yalnızca "photos" kovasını
--  (veya kova ayırt etmeden tüm kovaları) kapsayanlar. Okuma (SELECT) politikalarına
--  ve başka kovalara özel politikalara dokunulmaz.
do $$
declare
    p record;
begin
    for p in
        select policyname
        from   pg_policies
        where  schemaname = 'storage'
        and    tablename  = 'objects'
        and    cmd <> 'SELECT'
        and    (
                   (coalesce(qual, '') || ' ' || coalesce(with_check, '')) ilike '%''photos''%'
                or (coalesce(qual, '') || ' ' || coalesce(with_check, '')) not ilike '%bucket_id%'
               )
    loop
        execute format('drop policy %I on storage.objects', p.policyname);
    end loop;

    create policy "photos bucket admin write" on storage.objects
        for all to authenticated
        using (bucket_id = 'photos' and (select public.is_admin()))
        with check (bucket_id = 'photos' and (select public.is_admin()));
exception
    when insufficient_privilege or undefined_table or invalid_schema_name then
        raise notice 'Storage politikaları güncellenemedi (%). Dashboard → Storage → Policies üzerinden kontrol edin.', sqlerrm;
end $$;

-- ---------------------------------------------------------------------
-- 16. SEYİR DEFTERİ (gezi haritası, /seyir-defteri)
-- ---------------------------------------------------------------------
--  İki satır tutulur:
--    • 'private': sahibinin tam defteri (planlar dahil). Yalnızca yönetici okur.
--    • 'public' : ziyaretçilerin gördüğü kopya (planlar çıkarılmış). Herkes okur.
--  Satırlar yalnızca public.travel_log_save() ile, ikisi birlikte yazılır; tabloya
--  doğrudan yazma izni yoktur. Fonksiyon sürüm denetimi yapar: kayıt, sahibinin en son
--  gördüğü sürümün (base_rev) üzerine kurulmuyorsa (arada başka bir cihaz kaydetmişse)
--  hiçbir şey yazılmaz ve güncel sürüm döner. Sürüm (rev) milisaniye cinsinden bir
--  zaman damgasıdır ve her kayıtta büyür.
create table if not exists public.travel_log (
    id         text primary key check (id in ('public', 'private')),
    data       jsonb  not null check (jsonb_typeof(data) = 'object'),
    rev        bigint not null check (rev > 0),
    updated_at timestamptz not null default now()
);

alter table public.travel_log enable row level security;
revoke all on table public.travel_log from public, anon, authenticated;
grant select on table public.travel_log to anon, authenticated;

do $$
declare
    p record;
begin
    for p in
        select policyname from pg_policies
        where  schemaname = 'public' and tablename = 'travel_log'
    loop
        execute format('drop policy %I on public.travel_log', p.policyname);
    end loop;
end $$;

create policy "travel_log public read" on public.travel_log
    for select to anon, authenticated
    using (id = 'public');

create policy "travel_log admin read" on public.travel_log
    for select to authenticated
    using ((select public.is_admin()));

-- Kaydet. Döner: {"ok": true, "rev": yeni sürüm} ya da çakışmada {"ok": false, "rev": güncel sürüm}.
-- security definer: tabloya yazma izni yalnızca bu fonksiyondadır; yönetici denetimi içeride.
create or replace function public.travel_log_save(base_rev bigint, private_data jsonb, public_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
    current_rev bigint;
    next_rev    bigint;
begin
    if not public.is_admin() then
        raise exception 'Seyir Defteri''ni yalnızca yönetici kaydedebilir.' using errcode = '42501';
    end if;
    if jsonb_typeof(private_data) is distinct from 'object' or jsonb_typeof(public_data) is distinct from 'object' then
        raise exception 'Seyir Defteri verisi geçersiz.' using errcode = '22023';
    end if;
    if octet_length(private_data::text) > 2000000 or octet_length(public_data::text) > 2000000 then
        raise exception 'Seyir Defteri verisi çok büyük.' using errcode = '54000';
    end if;

    -- Aynı anda gelen iki kayıt sırayla işlenir; ikincisi birincinin sürümünü görür.
    perform pg_advisory_xact_lock(hashtext('public.travel_log'));

    select t.rev into current_rev from public.travel_log t where t.id = 'private';
    current_rev := coalesce(current_rev, 0);
    if base_rev is distinct from current_rev then
        return jsonb_build_object('ok', false, 'rev', current_rev);
    end if;

    next_rev := greatest((extract(epoch from clock_timestamp()) * 1000)::bigint, current_rev + 1);

    insert into public.travel_log (id, data, rev, updated_at)
    values ('private', private_data || jsonb_build_object('rev', next_rev, 't', next_rev), next_rev, now()),
           ('public',  public_data  || jsonb_build_object('rev', next_rev, 't', next_rev), next_rev, now())
    on conflict (id) do update
        set data = excluded.data, rev = excluded.rev, updated_at = excluded.updated_at;

    return jsonb_build_object('ok', true, 'rev', next_rev);
end;
$$;

revoke all on function public.travel_log_save(bigint, jsonb, jsonb) from public, anon;
grant execute on function public.travel_log_save(bigint, jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------------
-- 17. İLETİŞİM MESAJLARI (/contact formu)
-- ---------------------------------------------------------------------
--  Ziyaretçi mesajı yalnızca public.contact_message_send() ile ekler (saatte aynı kaynaktan
--  en çok 5, toplam 60). Okuma, okundu işaretleme ve silme yalnızca yöneticidedir.
--  "sender": IP adresinin günlük tuzla alınmış SHA-256 özeti; IP'nin kendisi saklanmaz.
--  Ayrı çalıştırmak için: docs/contact-messages.sql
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

-- API (PostgREST) yeni fonksiyon ve izinleri hemen görsün
notify pgrst, 'reload schema';

commit;

-- =====================================================================
--  İSTEĞE BAĞLI VERİ TEMİZLİĞİ (çalıştırmadan önce okuyun; varsayılan olarak kapalı)
-- =====================================================================
--  Nisan 2026 geri yüklemesinde "001_DSC_0275" başlıklı fotoğraf üç kez kayıtlıdır ve
--  bunlardan biri (beac9975-...) gerçekte 200×133 piksellik bir küçük resimdir; galeride
--  büyütüldüğünde bulanık görünür. Gereksiz olduğuna karar verirseniz:
--
--  delete from public.photos where id in (
--      'beac9975-005c-47dc-a7eb-0be4559e8e81',   -- 200×133 px küçük resim
--      '99025f3f-209c-4202-99cb-f32d7c1dd64e'    -- 001_DSC_0275 kopyası
--  );
-- =====================================================================
