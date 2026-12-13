-- =============================================================================
-- ADIM 11: KAPSAMLI SALT OKUNUR RLS & GÜVENLİK DENETİM SORGULARI (TÜM 11 TABLO)
-- Veritabanında hiçbir değişiklik YAPMAZ; yalnızca güvenlik durumunu raporlar.
-- =============================================================================

-- 1) Public şemasındaki TÜM tablolarda RLS açık mı? (rls_enabled = false olan 0 satır olmalı!)
select
  schemaname,
  tablename,
  rowsecurity as rls_enabled
from pg_tables
where schemaname = 'public'
order by rowsecurity asc, tablename asc;

-- 2) Anon rolüne yanlışlıkla verilmiş tablo yetkisi var mı? (0 satır dönmeli!)
select
  grantee,
  table_name,
  privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee = 'anon'
order by table_name, privilege_type;

-- 3) Tüm public tabloları ve storage.objects üzerindeki aktif RLS politikaları
select
  schemaname,
  tablename,
  policyname,
  cmd as operation,
  roles,
  qual as using_expr,
  with_check as check_expr
from pg_policies
where schemaname = 'public'
   or (
     schemaname = 'storage'
     and tablename = 'objects'
     and (
       policyname like 'avatars%'
       or policyname like 'post_images%'
       or policyname like 'story_images%'
     )
   )
order by schemaname, tablename, cmd, policyname;

-- 4) Storage bucket güvenlik ayarları:
--    avatars: public = true, 5 MB, jpeg/png/webp
--    post-images: public = false (ÖZEL), 5 MB, jpeg/png/webp
--    story-images: public = false (ÖZEL), 5 MB, jpeg/png/webp
select
  id,
  public as is_public,
  file_size_limit,
  allowed_mime_types
from storage.buckets
where id in ('avatars', 'post-images', 'story-images')
order by id;

-- 5) Tüm SECURITY DEFINER fonksiyonlarında sabit search_path ve PUBLIC execute kontrolü
--    (has_fixed_search_path = true ve public_can_execute = false olmalı!)
select
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as args,
  p.prosecdef as is_security_definer,
  coalesce(p.proconfig::text, '') like '%search_path=public%' as has_fixed_search_path,
  has_function_privilege('public', p.oid, 'EXECUTE') as public_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prosecdef = true
order by p.proname;
