-- =============================================================================
-- ADIM 10d: SALT OKUNUR RLS & GÜVENLİK DENETİM SORGULARI
-- Bu dosya veritabanında hiçbir değişiklik YAPMAZ; yalnızca mevcut RLS,
-- politika, GRANT, Storage bucket ve SECURITY DEFINER güvenlik durumunu raporlar.
-- Supabase Panel > SQL Editor içinde çalıştırarak doğrulayabilirsin.
-- =============================================================================

-- 1) Tüm public tablolarında RLS açık mı? (Hepsi true olmalı)
select
  schemaname,
  tablename,
  rowsecurity as rls_enabled
from pg_tables
where schemaname = 'public'
  and tablename in ('profiles', 'follows', 'posts', 'post_images', 'post_likes', 'comments')
order by tablename;

-- 2) Public tablolarında anon rolüne yanlışlıkla verilmiş bir yetki var mı? (0 satır dönmeli!)
select
  grantee,
  table_name,
  privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee = 'anon'
  and table_name in ('profiles', 'follows', 'posts', 'post_images', 'post_likes', 'comments')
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
where (schemaname = 'public' and tablename in ('profiles', 'follows', 'posts', 'post_images', 'post_likes', 'comments'))
   or (schemaname = 'storage' and tablename = 'objects' and (policyname like 'avatars%' or policyname like 'post_images%'))
order by schemaname, tablename, cmd, policyname;

-- 4) Storage bucket güvenlik ayarları:
--    avatars: public = true, 5 MB, jpeg/png/webp
--    post-images: public = false (ÖZEL), 5 MB, jpeg/png/webp
select
  id,
  public as is_public,
  file_size_limit,
  allowed_mime_types
from storage.buckets
where id in ('avatars', 'post-images')
order by id;

-- 5) SECURITY DEFINER fonksiyonlarında search_path sabitlenmiş mi?
--    (proconfig içinde search_path=public bulunmalı)
select
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as args,
  p.prosecdef as is_security_definer,
  p.proconfig as config
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.prosecdef = true
order by p.proname;
