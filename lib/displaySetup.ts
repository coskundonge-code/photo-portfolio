/**
 * "Ana Sayfa & Work" düzeninin veritabanı kurulumu.
 *
 * Yönetim paneli bu SQL'i, sütunlar veritabanında yoksa ya da kayıt RLS yüzünden
 * reddedilirse kopyalanabilir biçimde gösterir. Aynı adımlar supabase-schema.sql
 * içinde de vardır; bu, yalnızca bu özellik için gereken küçük parçadır.
 */
export const DISPLAY_SETUP_SQL = `-- Ana Sayfa & Work düzeni. Bir kez çalıştırmanız yeterli; tekrar çalıştırmak zararsızdır.
alter table public.photos
  add column if not exists home_order   integer,
  add column if not exists show_on_work boolean not null default true,
  add column if not exists theme        varchar(50);

-- Bugünkü ana sayfa sırasını koru
update public.photos
set    home_order = order_index
where  is_featured and home_order is null;

create index if not exists idx_photos_home_order on public.photos(home_order);

-- Yönetim panelinin fotoğrafları kaydedebilmesi için yazma izni
alter table public.photos enable row level security;
drop policy if exists "photos app access" on public.photos;
create policy "photos app access" on public.photos
  for all to anon, authenticated using (true) with check (true);

notify pgrst, 'reload schema';
`;

/** Supabase panelinde bu projenin SQL Editor'ü (proje kimliği NEXT_PUBLIC_SUPABASE_URL'den okunur). */
export const supabaseSqlEditorUrl = (): string => {
  const ref = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1];
  return ref ? `https://supabase.com/dashboard/project/${ref}/sql/new` : 'https://supabase.com/dashboard';
};
