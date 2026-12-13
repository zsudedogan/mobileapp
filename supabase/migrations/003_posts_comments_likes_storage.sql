-- =============================================================================
-- ADIM 10c: POSTS, POST_IMAGES, POST_LIKES, COMMENTS TABLOLARI,
-- RLS POLİTİKALARI, N+1'SİZ FEED/EXPLORE/DETAIL RPC'LERİ VE ÖZEL post-images BUCKET
-- Tekrar çalıştırılabilir (idempotent) şekilde yazılmıştır.
-- Supabase Panel > SQL Editor içine yapıştırıp "Run" ile çalıştır.
-- =============================================================================

-- 1) Tablolar (tüm tür ve uzunluk kuralları sunucuda CHECK ile zorlanır)
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  type text not null check (type in ('daily_outfit', 'outfit_request', 'styling_question', 'undecided')),
  caption text not null default '' check (char_length(caption) <= 500),
  question text check (question is null or char_length(question) <= 150),
  created_at timestamptz not null default now(),

  constraint posts_question_required_for_non_daily_chk check (
    type = 'daily_outfit'
    or (question is not null and char_length(btrim(question)) > 0)
  )
);

create index if not exists posts_created_at_id_desc_idx
  on public.posts (created_at desc, id desc);

create index if not exists posts_author_created_desc_idx
  on public.posts (author_id, created_at desc, id desc);

create index if not exists posts_type_created_desc_idx
  on public.posts (type, created_at desc, id desc);

create table if not exists public.post_images (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  path text not null,
  position smallint not null check (position between 0 and 3),

  constraint post_images_post_position_uniq unique (post_id, position)
);

create index if not exists post_images_post_pos_idx
  on public.post_images (post_id, position);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),

  primary key (post_id, user_id)
);

create index if not exists post_likes_user_post_idx
  on public.post_likes (user_id, post_id);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  is_suggestion boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists comments_post_created_asc_idx
  on public.comments (post_id, created_at asc);

-- 2) Gönderi bazlı görünürlük yardımcı fonksiyonu (can_view_user_content üzerinden)
create or replace function public.can_view_post(target_post_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.posts p
    where p.id = target_post_id
      and public.can_view_user_content(p.author_id)
  );
$$;

revoke all on function public.can_view_post(uuid) from public;
grant execute on function public.can_view_post(uuid) to authenticated;

-- 3) Tablo GRANT izinleri ve RLS politikaları
grant usage on schema public to anon, authenticated;
grant select, insert, delete on public.posts to authenticated;
grant select, insert, delete on public.post_images to authenticated;
grant select, insert, delete on public.post_likes to authenticated;
grant select, insert, delete on public.comments to authenticated;

-- posts RLS
alter table public.posts enable row level security;

drop policy if exists "posts_select_visible" on public.posts;
create policy "posts_select_visible"
  on public.posts
  for select
  to authenticated
  using (public.can_view_user_content(author_id));

drop policy if exists "posts_insert_own" on public.posts;
create policy "posts_insert_own"
  on public.posts
  for insert
  to authenticated
  with check (auth.uid() = author_id);

drop policy if exists "posts_delete_own" on public.posts;
create policy "posts_delete_own"
  on public.posts
  for delete
  to authenticated
  using (auth.uid() = author_id);

-- post_images RLS
alter table public.post_images enable row level security;

drop policy if exists "post_images_select_visible" on public.post_images;
create policy "post_images_select_visible"
  on public.post_images
  for select
  to authenticated
  using (public.can_view_post(post_id));

drop policy if exists "post_images_insert_own_post" on public.post_images;
create policy "post_images_insert_own_post"
  on public.post_images
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.posts p
      where p.id = post_id
        and p.author_id = auth.uid()
    )
  );

drop policy if exists "post_images_delete_own_post" on public.post_images;
create policy "post_images_delete_own_post"
  on public.post_images
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.posts p
      where p.id = post_id
        and p.author_id = auth.uid()
    )
  );

-- post_likes RLS
alter table public.post_likes enable row level security;

drop policy if exists "post_likes_select_visible" on public.post_likes;
create policy "post_likes_select_visible"
  on public.post_likes
  for select
  to authenticated
  using (public.can_view_post(post_id));

drop policy if exists "post_likes_insert_own_visible" on public.post_likes;
create policy "post_likes_insert_own_visible"
  on public.post_likes
  for insert
  to authenticated
  with check (auth.uid() = user_id and public.can_view_post(post_id));

drop policy if exists "post_likes_delete_own" on public.post_likes;
create policy "post_likes_delete_own"
  on public.post_likes
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- comments RLS
alter table public.comments enable row level security;

drop policy if exists "comments_select_visible" on public.comments;
create policy "comments_select_visible"
  on public.comments
  for select
  to authenticated
  using (public.can_view_post(post_id));

drop policy if exists "comments_insert_own_visible" on public.comments;
create policy "comments_insert_own_visible"
  on public.comments
  for insert
  to authenticated
  with check (auth.uid() = author_id and public.can_view_post(post_id));

drop policy if exists "comments_delete_own" on public.comments;
create policy "comments_delete_own"
  on public.comments
  for delete
  to authenticated
  using (auth.uid() = author_id);

-- 4) Profil sayaçlarını gerçek posts tablosuyla güncelle (gizli hesapta sayı sızmaz)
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
    case
      when public.can_view_user_content(target_user_id) then (
        select count(*)
        from public.posts p
        where p.author_id = target_user_id
      )
      else 0::bigint
    end as post_count,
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

-- 5) Tek sorguluk, N+1'siz, keyset cursor sayfalamalı Feed / Explore / Profil / Detay RPC'leri
create or replace function public.get_feed_posts(
  cursor_created_at timestamptz default null,
  cursor_id uuid default null,
  page_limit int default 15
)
returns table (
  id uuid,
  author_id uuid,
  type text,
  caption text,
  question text,
  created_at timestamptz,
  author_username text,
  author_display_name text,
  author_avatar_path text,
  author_bio text,
  author_is_private boolean,
  author_joined_at timestamptz,
  image_paths text[],
  like_count bigint,
  comment_count bigint,
  liked_by_me boolean
)
language sql
stable
set search_path = public
as $$
  select
    p.id,
    p.author_id,
    p.type,
    p.caption,
    p.question,
    p.created_at,
    pr.username as author_username,
    pr.display_name as author_display_name,
    pr.avatar_path as author_avatar_path,
    pr.bio as author_bio,
    pr.is_private as author_is_private,
    pr.joined_at as author_joined_at,
    coalesce(
      (select array_agg(pi.path order by pi.position asc) from public.post_images pi where pi.post_id = p.id),
      array[]::text[]
    ) as image_paths,
    (select count(*) from public.post_likes pl where pl.post_id = p.id) as like_count,
    (select count(*) from public.comments c where c.post_id = p.id) as comment_count,
    exists(
      select 1 from public.post_likes pl
      where pl.post_id = p.id and pl.user_id = auth.uid()
    ) as liked_by_me
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  where auth.uid() is not null
    and public.can_view_user_content(p.author_id)
    and (
      p.author_id = auth.uid()
      or exists (
        select 1 from public.follows f
        where f.follower_id = auth.uid()
          and f.following_id = p.author_id
          and f.status = 'accepted'
      )
    )
    and (
      cursor_created_at is null
      or cursor_id is null
      or (p.created_at, p.id) < (cursor_created_at, cursor_id)
    )
  order by p.created_at desc, p.id desc
  limit greatest(1, least(coalesce(page_limit, 15), 40));
$$;

revoke all on function public.get_feed_posts(timestamptz, uuid, int) from public;
grant execute on function public.get_feed_posts(timestamptz, uuid, int) to authenticated;

create or replace function public.get_explore_posts(
  filter_type text default null,
  cursor_created_at timestamptz default null,
  cursor_id uuid default null,
  page_limit int default 12
)
returns table (
  id uuid,
  author_id uuid,
  type text,
  caption text,
  question text,
  created_at timestamptz,
  author_username text,
  author_display_name text,
  author_avatar_path text,
  author_bio text,
  author_is_private boolean,
  author_joined_at timestamptz,
  image_paths text[],
  like_count bigint,
  comment_count bigint,
  liked_by_me boolean
)
language sql
stable
set search_path = public
as $$
  select
    p.id,
    p.author_id,
    p.type,
    p.caption,
    p.question,
    p.created_at,
    pr.username as author_username,
    pr.display_name as author_display_name,
    pr.avatar_path as author_avatar_path,
    pr.bio as author_bio,
    pr.is_private as author_is_private,
    pr.joined_at as author_joined_at,
    coalesce(
      (select array_agg(pi.path order by pi.position asc) from public.post_images pi where pi.post_id = p.id),
      array[]::text[]
    ) as image_paths,
    (select count(*) from public.post_likes pl where pl.post_id = p.id) as like_count,
    (select count(*) from public.comments c where c.post_id = p.id) as comment_count,
    exists(
      select 1 from public.post_likes pl
      where pl.post_id = p.id and pl.user_id = auth.uid()
    ) as liked_by_me
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  where auth.uid() is not null
    and p.author_id <> auth.uid()
    and public.can_view_user_content(p.author_id)
    and (filter_type is null or p.type = filter_type)
    and (
      cursor_created_at is null
      or cursor_id is null
      or (p.created_at, p.id) < (cursor_created_at, cursor_id)
    )
  order by p.created_at desc, p.id desc
  limit greatest(1, least(coalesce(page_limit, 12), 40));
$$;

revoke all on function public.get_explore_posts(text, timestamptz, uuid, int) from public;
grant execute on function public.get_explore_posts(text, timestamptz, uuid, int) to authenticated;

create or replace function public.get_user_posts(
  target_user_id uuid,
  page_limit int default 60
)
returns table (
  id uuid,
  author_id uuid,
  type text,
  caption text,
  question text,
  created_at timestamptz,
  author_username text,
  author_display_name text,
  author_avatar_path text,
  author_bio text,
  author_is_private boolean,
  author_joined_at timestamptz,
  image_paths text[],
  like_count bigint,
  comment_count bigint,
  liked_by_me boolean
)
language sql
stable
set search_path = public
as $$
  select
    p.id,
    p.author_id,
    p.type,
    p.caption,
    p.question,
    p.created_at,
    pr.username as author_username,
    pr.display_name as author_display_name,
    pr.avatar_path as author_avatar_path,
    pr.bio as author_bio,
    pr.is_private as author_is_private,
    pr.joined_at as author_joined_at,
    coalesce(
      (select array_agg(pi.path order by pi.position asc) from public.post_images pi where pi.post_id = p.id),
      array[]::text[]
    ) as image_paths,
    (select count(*) from public.post_likes pl where pl.post_id = p.id) as like_count,
    (select count(*) from public.comments c where c.post_id = p.id) as comment_count,
    exists(
      select 1 from public.post_likes pl
      where pl.post_id = p.id and pl.user_id = auth.uid()
    ) as liked_by_me
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  where auth.uid() is not null
    and p.author_id = target_user_id
    and public.can_view_user_content(p.author_id)
  order by p.created_at desc, p.id desc
  limit greatest(1, least(coalesce(page_limit, 60), 100));
$$;

revoke all on function public.get_user_posts(uuid, int) from public;
grant execute on function public.get_user_posts(uuid, int) to authenticated;

create or replace function public.get_post_detail(target_post_id uuid)
returns table (
  id uuid,
  author_id uuid,
  type text,
  caption text,
  question text,
  created_at timestamptz,
  author_username text,
  author_display_name text,
  author_avatar_path text,
  author_bio text,
  author_is_private boolean,
  author_joined_at timestamptz,
  image_paths text[],
  like_count bigint,
  comment_count bigint,
  liked_by_me boolean
)
language sql
stable
set search_path = public
as $$
  select
    p.id,
    p.author_id,
    p.type,
    p.caption,
    p.question,
    p.created_at,
    pr.username as author_username,
    pr.display_name as author_display_name,
    pr.avatar_path as author_avatar_path,
    pr.bio as author_bio,
    pr.is_private as author_is_private,
    pr.joined_at as author_joined_at,
    coalesce(
      (select array_agg(pi.path order by pi.position asc) from public.post_images pi where pi.post_id = p.id),
      array[]::text[]
    ) as image_paths,
    (select count(*) from public.post_likes pl where pl.post_id = p.id) as like_count,
    (select count(*) from public.comments c where c.post_id = p.id) as comment_count,
    exists(
      select 1 from public.post_likes pl
      where pl.post_id = p.id and pl.user_id = auth.uid()
    ) as liked_by_me
  from public.posts p
  join public.profiles pr on pr.id = p.author_id
  where auth.uid() is not null
    and p.id = target_post_id
    and public.can_view_user_content(p.author_id)
  limit 1;
$$;

revoke all on function public.get_post_detail(uuid) from public;
grant execute on function public.get_post_detail(uuid) to authenticated;

-- 6) ÖZEL (PRIVATE) post-images Storage bucket'ı ve RLS politikaları
-- Yol düzeni: {author_id}/{post_id}/{n}.jpg
-- Okuma yalnızca can_view_user_content(author_id) ile; yazma/silme yalnızca kendi klasörüne.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'post-images',
  'post-images',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "post_images_bucket_select_visible" on storage.objects;
create policy "post_images_bucket_select_visible"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'post-images'
    and case
      when (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
        then public.can_view_user_content(((storage.foldername(name))[1])::uuid)
      else false
    end
  );

drop policy if exists "post_images_bucket_insert_own" on storage.objects;
create policy "post_images_bucket_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'post-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "post_images_bucket_update_own" on storage.objects;
create policy "post_images_bucket_update_own"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'post-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'post-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "post_images_bucket_delete_own" on storage.objects;
create policy "post_images_bucket_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'post-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
