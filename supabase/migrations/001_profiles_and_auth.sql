-- =============================================================================
-- ADIM 10a: PROFILES TABLOSU, KULLANICI ADI DOĞRULAMA, TETİKLEYİCİ VE RLS
-- Bu dosya tekrar çalıştırılabilir (idempotent) şekilde yazılmıştır.
-- Supabase Panel > SQL Editor içine yapıştırıp "Run" ile çalıştır.
-- =============================================================================

-- 1) Profiles tablosu (auth.users ile 1-1 bağlı; kullanıcı silinince cascade)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  display_name text not null,
  bio text,
  avatar_path text,
  is_private boolean not null default false,
  joined_at timestamptz not null default now(),

  constraint profiles_username_format_chk
    check (username ~ '^[a-z0-9._]{3,20}$'),
  constraint profiles_display_name_len_chk
    check (char_length(btrim(display_name)) between 1 and 40),
  constraint profiles_bio_len_chk
    check (bio is null or char_length(bio) <= 150)
);

-- Büyük/küçük harf duyarsız benzersiz kullanıcı adı indeksi
create unique index if not exists profiles_username_lower_uidx
  on public.profiles (lower(username));

-- 2) Row Level Security (RLS) ve rol izinlerini etkinleştir
grant usage on schema public to anon, authenticated;
grant select, update on public.profiles to authenticated;
alter table public.profiles enable row level security;

-- Giriş yapmış kullanıcılar profilleri okuyabilir (avatar, ad, @kullanıcıadı, gizli etiketi).
-- Not: Gönderi ve takip listesi gizliliği Adım 10b/10c'de can_view_user_content() ile zorlanacak.
drop policy if exists "profiles_select_authenticated" on public.profiles;
create policy "profiles_select_authenticated"
  on public.profiles
  for select
  to authenticated
  using (true);

-- Kullanıcı yalnızca kendi profilini güncelleyebilir.
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 3) Kayıtta profili otomatik oluşturan ve kullanıcı adını sunucuda doğrulayan tetikleyici
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_username text;
  v_display_name text;
begin
  v_username := lower(btrim(coalesce(new.raw_user_meta_data->>'username', '')));

  if v_username !~ '^[a-z0-9._]{3,20}$' then
    raise exception 'INVALID_USERNAME: Kullanici adi 3-20 karakter olmali; yalnizca kucuk harf, rakam, nokta ve alt cizgi kullanilabilir.'
      using errcode = '22023';
  end if;

  v_display_name := coalesce(
    nullif(btrim(new.raw_user_meta_data->>'display_name'), ''),
    v_username
  );
  if char_length(v_display_name) < 1 or char_length(v_display_name) > 40 then
    v_display_name := v_username;
  end if;

  insert into public.profiles (id, username, display_name, is_private)
  values (new.id, v_username, v_display_name, false)
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- 4) Kayıt formunda kullanıcı adı müsaitliğini kontrol eden güvenli RPC
-- Yalnızca boolean döner; hiçbir e-posta veya kişisel veri açıklamaz.
create or replace function public.is_username_available(candidate text)
returns boolean
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_clean text;
begin
  v_clean := lower(btrim(coalesce(candidate, '')));
  if v_clean !~ '^[a-z0-9._]{3,20}$' then
    return false;
  end if;

  return not exists (
    select 1
    from public.profiles p
    where lower(p.username) = v_clean
  );
end;
$$;

revoke all on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;
