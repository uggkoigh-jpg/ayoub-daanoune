export const SUPABASE_SETUP_SQL = `-- ============================================================
-- خزانة الملاحف — إعداد قاعدة البيانات والتخزين والتحديث الفوري
-- انسخي هذا الكود كاملاً وشغّليه في Supabase SQL Editor
-- ============================================================

-- 1. جدول الملاحف (Catalog Malahfas)
create table if not exists public.malahfas (
  id text primary key,
  title text not null,
  category text not null default 'gaz',
  subtype text not null default 'كاز طبيعي ناصع',
  price numeric not null check (price > 0),
  info text not null default '',
  length_meters text not null default '4.5',
  tags jsonb not null default '[]'::jsonb,
  closet_url text,
  unfolded_url text,
  folded_url text,
  wrapped_url text,
  crop_zoom numeric not null default 1,
  crop_y numeric not null default 0,
  crop_focus_x numeric not null default 50,
  crop_tolerance integer not null default 24,
  crop_area jsonb,
  swatch_color text not null default '#EAE6DF',
  featured boolean not null default false,
  sort_order integer not null default 0,
  created_at bigint not null,
  updated_at bigint not null
);

-- 2. جدول إعدادات الموقع والواجهة (Site UI/UX Configuration)
create table if not exists public.site_config (
  id text primary key,
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 3. منح صلاحيات القراءة والكتابة وتفعيل الحماية على مستوى الصفوف (Grants + RLS)
grant usage on schema public to anon, authenticated;
grant select on public.malahfas, public.site_config to anon, authenticated;
grant insert, update, delete on public.malahfas, public.site_config to authenticated;

alter table public.malahfas enable row level security;
alter table public.site_config enable row level security;

-- قراءة عامة لجميع الزوار (Read-only public access)
drop policy if exists "Public read malahfas" on public.malahfas;
create policy "Public read malahfas"
  on public.malahfas for select to anon, authenticated using (true);

drop policy if exists "Public read site_config" on public.site_config;
create policy "Public read site_config"
  on public.site_config for select to anon, authenticated using (true);

-- إزالة أي سياسات متفرقة قديمة واستبدالها بسياسة كتابة موحدة للإدارة (daanon77@gmail.com)
drop policy if exists "Admin insert malahfas" on public.malahfas;
drop policy if exists "Admin update malahfas" on public.malahfas;
drop policy if exists "Admin delete malahfas" on public.malahfas;
drop policy if exists "Admin write malahfas" on public.malahfas;
create policy "Admin write malahfas"
  on public.malahfas for all to authenticated
  using ((auth.jwt() ->> 'email') = 'daanon77@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'daanon77@gmail.com');

drop policy if exists "Admin insert site_config" on public.site_config;
drop policy if exists "Admin update site_config" on public.site_config;
drop policy if exists "Admin delete site_config" on public.site_config;
drop policy if exists "Admin write site_config" on public.site_config;
create policy "Admin write site_config"
  on public.site_config for all to authenticated
  using ((auth.jwt() ->> 'email') = 'daanon77@gmail.com')
  with check ((auth.jwt() ->> 'email') = 'daanon77@gmail.com');

-- 4. إنشاء حاوية تخزين الوسائط العامة (malahfa-media)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'malahfa-media',
  'malahfa-media',
  true,
  15728640,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/webm']
)
on conflict (id) do update
set public = true;

-- سياسات التخزين: قراءة للجميع، رفع وتعديل وحذف للإدارة فقط
drop policy if exists "Public read malahfa-media" on storage.objects;
create policy "Public read malahfa-media"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'malahfa-media');

drop policy if exists "Admin upload malahfa-media" on storage.objects;
create policy "Admin upload malahfa-media"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'malahfa-media'
    and auth.jwt() ->> 'email' = 'daanon77@gmail.com'
  );

drop policy if exists "Admin update malahfa-media" on storage.objects;
create policy "Admin update malahfa-media"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'malahfa-media'
    and auth.jwt() ->> 'email' = 'daanon77@gmail.com'
  )
  with check (
    bucket_id = 'malahfa-media'
    and auth.jwt() ->> 'email' = 'daanon77@gmail.com'
  );

drop policy if exists "Admin delete malahfa-media" on storage.objects;
create policy "Admin delete malahfa-media"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'malahfa-media'
    and auth.jwt() ->> 'email' = 'daanon77@gmail.com'
  );

-- 5. تفعيل البث المباشر الفوري (Supabase Realtime)
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'malahfas'
  ) then
    alter publication supabase_realtime add table public.malahfas;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'site_config'
  ) then
    alter publication supabase_realtime add table public.site_config;
  end if;
end $$;
`;
