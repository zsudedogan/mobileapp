-- =============================================================================
-- ADIM 10b: FOLLOWS TABLOSU, GİZLİLİK KURALI (can_view_user_content),
-- SUNUCU TETİKLEYİCİLERİ, ARAMA / ÖNERİ / SAYAÇ RPC'LERİ VE AVATARS BUCKET
-- Tekrar çalıştırılabilir (idempotent) şekilde yazılmıştır.
-- Supabase Panel > SQL Editor içine yapıştırıp "Run" ile çalıştır.
-- =============================================================================

-- 0) Kayıt tetikleyicisini (handle_new_user) kesin non-null display_name ile güncelle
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

-- 1) Türkçe karakter ve büyük/küçük harf duyarsız arama fonksiyonu
-- Not: unaccent eklentisi şemasına bağlı kalmamak ve kopyalama sırasında karakter
-- bozulmasını önlemek için Postgres'in yerleşik Unicode kaçışlı translate() kullanılır.
create or replace function public.fold_turkish(input text)
returns text
language sql
immutable
as $$
  select translate(
    lower(
      translate(
        coalesce(input, ''),
        U&'\0130I\0131\011E\011F\00DC\00FC\015E\015F\00D6\00F6\00C7\00E7',
        'iiigguussoocc'
      )
    ),
    U&'\0131\011F\00FC\015F\00F6\00E7',
    'iguso' || 'c'
  );
$$;

-- Arama için ifade indeksleri (hızlı kullanıcı adı ve görünen ad araması)
create index if not exists profiles_username_folded_idx
  on public.profiles (public.fold_turkish(username));

create index if not exists profiles_display_name_folded_idx
  on public.profiles (public.fold_turkish(display_name));

create index if not exists profiles_joined_at_desc_idx
  on public.profiles (joined_at desc);

-- 2) Follows tablosu (status istemciden gelmez; sunucu tetikleyicisi belirler)
create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),

  primary key (follower_id, following_id),
  constraint follows_no_self_chk check (follower_id <> following_id)
);

create index if not exists follows_following_status_idx
  on public.follows (following_id, status);

create index if not exists follows_follower_status_idx
  on public.follows (follower_id, status);

-- 3) Tek kaynaklı gizlilik/görünürlük kuralı: can_view_user_content(owner uuid)
-- Tüm RLS politikaları (follows, ileride posts/comments/likes ve storage) bunu kullanır.
create or replace function public.can_view_user_content(owner uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select
    case
      when auth.uid() is null then false
      when auth.uid() = owner then true
      else exists (
        select 1
        from public.profiles p
        where p.id = owner
          and (
            p.is_private = false
            or exists (
              select 1
              from public.follows f
              where f.follower_id = auth.uid()
                and f.following_id = owner
                and f.status = 'accepted'
            )
          )
      )
    end;
$$;

revoke all on function public.can_view_user_content(uuid) from public;
grant execute on function public.can_view_user_content(uuid) to authenticated;

-- 4) KRİTİK TETİKLEYİCİLER: status istemciye asla bırakılmaz
create or replace function public.set_follow_status_on_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_target_private boolean;
begin
  if new.follower_id = new.following_id then
    raise exception 'Kendini takip edemezsin.' using errcode = '22023';
  end if;

  select p.is_private
  into v_target_private
  from public.profiles p
  where p.id = new.following_id;

  if v_target_private is null then
    raise exception 'Hedef kullanici bulunamadi.' using errcode = '23503';
  end if;

  -- İstemciden gelen status her zaman ezilir.
  new.status := case when v_target_private then 'pending' else 'accepted' end;
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists trg_follows_set_status_on_insert on public.follows;
create trigger trg_follows_set_status_on_insert
  before insert on public.follows
  for each row
  execute function public.set_follow_status_on_insert();

create or replace function public.guard_follow_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.follower_id <> old.follower_id or new.following_id <> old.following_id then
    raise exception 'Takip taraflari degistirilemez.' using errcode = '42501';
  end if;

  -- Kullanıcı üzerinden yapılan güncellemede yalnızca pending -> accepted geçişine izin ver.
  if auth.uid() is not null then
    if auth.uid() <> old.following_id then
      raise exception 'Yalnizca hedef kullanici takip istegini onaylayabilir.' using errcode = '42501';
    end if;
    if old.status <> 'pending' or new.status <> 'accepted' then
      raise exception 'Gecersiz takip durumu gecisi.' using errcode = '22023';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_follows_guard_update on public.follows;
create trigger trg_follows_guard_update
  before update on public.follows
  for each row
  execute function public.guard_follow_update();

-- Hesap gizliden herkese açığa geçince bekleyen tüm takip isteklerini sunucuda onayla.
create or replace function public.auto_approve_pending_follows_on_public()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.is_private = true and new.is_private = false then
    update public.follows
    set status = 'accepted'
    where following_id = new.id
      and status = 'pending';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_auto_approve_on_public on public.profiles;
create trigger trg_profiles_auto_approve_on_public
  after update of is_private on public.profiles
  for each row
  execute function public.auto_approve_pending_follows_on_public();

-- 5) Follows RLS politikaları ve tablo izinleri
grant usage on schema public to anon, authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.follows to authenticated;
alter table public.follows enable row level security;

-- Kendi gönderdiğin veya sana gelen kayıtları her zaman görürsün.
-- Başkasının onaylı takipçi/takip listesini yalnızca profili görüntüleyebiliyorsan görürsün.
drop policy if exists "follows_select_policy" on public.follows;
create policy "follows_select_policy"
  on public.follows
  for select
  to authenticated
  using (
    auth.uid() = follower_id
    or auth.uid() = following_id
    or (
      status = 'accepted'
      and (
        public.can_view_user_content(following_id)
        or public.can_view_user_content(follower_id)
      )
    )
  );

-- Kullanıcı yalnızca kendi adına takip / takip isteği ekleyebilir.
drop policy if exists "follows_insert_own" on public.follows;
create policy "follows_insert_own"
  on public.follows
  for insert
  to authenticated
  with check (auth.uid() = follower_id and follower_id <> following_id);

-- Yalnızca hedef kullanıcı bekleyen isteği onaylayabilir (pending -> accepted).
drop policy if exists "follows_update_accept_by_target" on public.follows;
create policy "follows_update_accept_by_target"
  on public.follows
  for update
  to authenticated
  using (auth.uid() = following_id and status = 'pending')
  with check (auth.uid() = following_id and status = 'accepted');

-- Takip eden takipten çıkabilir / isteği geri çekebilir; hedef kullanıcı bekleyen isteği reddedebilir.
drop policy if exists "follows_delete_policy" on public.follows;
create policy "follows_delete_policy"
  on public.follows
  for delete
  to authenticated
  using (
    auth.uid() = follower_id
    or (auth.uid() = following_id and status = 'pending')
  );

-- 6) Profil sayaçları RPC'si (N+1 sorgu yok; sunucuda hesaplanır)
-- Not: posts tablosu Adım 10c'de oluşturulduğunda post_count gerçek gönderileri sayacak şekilde güncellenecek.
create or replace function public.get_profile_stats(target_user_id uuid)
returns table (
  post_count bigint,
  follower_count bigint,
  following_count bigint
)
language sql
security definer
stable
set search_path = public
as $$
  select
    0::bigint as post_count,
    (
      select count(*)
      from public.follows f
      where f.following_id = target_user_id
        and f.status = 'accepted'
    ) as follower_count,
    (
      select count(*)
      from public.follows f
      where f.follower_id = target_user_id
        and f.status = 'accepted'
    ) as following_count;
$$;

revoke all on function public.get_profile_stats(uuid) from public;
grant execute on function public.get_profile_stats(uuid) to authenticated;

-- 7) Sunucu taraflı kullanıcı arama RPC'si (% ve _ joker karakterleri kaçırılır)
create or replace function public.search_profiles(search_term text, result_limit int default 30)
returns setof public.profiles
language plpgsql
stable
set search_path = public
as $$
declare
  v_clean text;
  v_escaped text;
  v_limit int;
begin
  v_clean := btrim(public.fold_turkish(search_term));
  if v_clean = '' then
    return;
  end if;

  -- LIKE joker karakterlerini (\, %, _) güvenle kaçır.
  v_escaped := replace(replace(replace(v_clean, '\', '\\'), '%', '\%'), '_', '\_');
  v_limit := greatest(1, least(coalesce(result_limit, 30), 50));

  return query
  select p.*
  from public.profiles p
  where public.fold_turkish(p.username) like '%' || v_escaped || '%' escape '\'
     or public.fold_turkish(p.display_name) like '%' || v_escaped || '%' escape '\'
  order by
    case when p.id = auth.uid() then 0 else 1 end,
    case
      when public.fold_turkish(p.username) like v_escaped || '%' escape '\'
        or public.fold_turkish(p.display_name) like v_escaped || '%' escape '\'
      then 0 else 1
    end,
    p.username asc
  limit v_limit;
end;
$$;

revoke all on function public.search_profiles(text, int) from public;
grant execute on function public.search_profiles(text, int) to authenticated;

-- 8) Önerilen kullanıcılar RPC'si (henüz 'accepted' takip edilmeyenler, yeni katılanlar önce)
create or replace function public.get_suggested_profiles(result_limit int default 15)
returns setof public.profiles
language sql
stable
set search_path = public
as $$
  select p.*
  from public.profiles p
  where auth.uid() is not null
    and p.id <> auth.uid()
    and not exists (
      select 1
      from public.follows f
      where f.follower_id = auth.uid()
        and f.following_id = p.id
        and f.status = 'accepted'
    )
  order by p.joined_at desc, p.username asc
  limit greatest(1, least(coalesce(result_limit, 15), 40));
$$;

revoke all on function public.get_suggested_profiles(int) from public;
grant execute on function public.get_suggested_profiles(int) to authenticated;

-- 9) Avatars Storage bucket'ı ve RLS politikaları
-- Herkese okuma, yazma/güncelleme/silme yalnızca kendi {uid}/ klasörüne; ≤5 MB, JPEG/PNG/WebP.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars_public_read" on storage.objects;
create policy "avatars_public_read"
  on storage.objects
  for select
  to public
  using (bucket_id = 'avatars');

drop policy if exists "avatars_insert_own_folder" on storage.objects;
create policy "avatars_insert_own_folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_update_own_folder" on storage.objects;
create policy "avatars_update_own_folder"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_delete_own_folder" on storage.objects;
create policy "avatars_delete_own_folder"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
