-- =============================================================================
-- ADIM 11: STORIES, STORY_POLLS, STORY_POLL_OPTIONS, POLL_VOTES, STORY_VIEWS,
-- RLS POLİTİKALARI, N+1'SİZ STORY/ANKET RPC'LERİ VE ÖZEL story-images BUCKET
-- Tekrar çalıştırılabilir (idempotent) şekilde yazılmıştır.
-- Supabase Panel > SQL Editor içine yapıştırıp "Run" ile çalıştır.
-- =============================================================================

-- 1) Tablolar (tüm 24 saat, uzunluk ve 2-4 seçenek kuralları sunucuda zorlanır)
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  image_path text not null check (char_length(btrim(image_path)) > 0),
  overlay_text text check (overlay_text is null or char_length(overlay_text) <= 100),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),

  constraint stories_expires_after_created_chk check (expires_at > created_at)
);

create index if not exists stories_author_expires_created_idx
  on public.stories (author_id, expires_at desc, created_at asc);

create index if not exists stories_expires_idx
  on public.stories (expires_at desc);

-- Story oluşturulurken created_at ve 24 saatlik expires_at sunucu saatinden zorlanır;
-- istemci daha uzun bir geçerlilik süresi gönderemez.
create or replace function public.enforce_story_timestamps()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.created_at := now();
  new.expires_at := new.created_at + interval '24 hours';
  return new;
end;
$$;

drop trigger if exists trg_stories_enforce_timestamps on public.stories;
create trigger trg_stories_enforce_timestamps
  before insert on public.stories
  for each row
  execute function public.enforce_story_timestamps();

create table if not exists public.story_polls (
  id uuid primary key default gen_random_uuid(),
  story_id uuid not null unique references public.stories(id) on delete cascade,
  question text not null check (char_length(btrim(question)) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.story_poll_options (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null references public.story_polls(id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 30),
  position smallint not null check (position between 0 and 3),

  constraint story_poll_options_poll_position_uniq unique (poll_id, position),
  constraint story_poll_options_poll_id_uniq unique (poll_id, id)
);

create index if not exists story_poll_options_poll_pos_idx
  on public.story_poll_options (poll_id, position asc);

-- Anket başına 2–4 seçenek kuralı işlem sonu (DEFERRABLE) tetikleyiciyle sunucuda zorlanır.
create or replace function public.enforce_poll_option_count()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_poll_id uuid;
  v_count int;
begin
  if tg_table_name = 'story_polls' then
    v_poll_id := new.id;
  elsif tg_op = 'DELETE' then
    v_poll_id := old.poll_id;
  else
    v_poll_id := new.poll_id;
  end if;

  -- Anket cascade ile siliniyorsa kontrolü atla.
  if not exists (select 1 from public.story_polls where id = v_poll_id) then
    return null;
  end if;

  select count(*) into v_count
  from public.story_poll_options
  where poll_id = v_poll_id;

  if v_count < 2 or v_count > 4 then
    raise exception 'Bir ankette en az 2, en fazla 4 seçenek bulunmalıdır (mevcut: %).', v_count
      using errcode = '23514';
  end if;

  return null;
end;
$$;

drop trigger if exists trg_story_polls_option_count on public.story_polls;
create constraint trigger trg_story_polls_option_count
  after insert on public.story_polls
  deferrable initially deferred
  for each row
  execute function public.enforce_poll_option_count();

drop trigger if exists trg_story_poll_options_count on public.story_poll_options;
create constraint trigger trg_story_poll_options_count
  after insert or delete on public.story_poll_options
  deferrable initially deferred
  for each row
  execute function public.enforce_poll_option_count();

create table if not exists public.poll_votes (
  poll_id uuid not null references public.story_polls(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  option_id uuid not null,
  created_at timestamptz not null default now(),

  primary key (poll_id, user_id),
  constraint poll_votes_option_belongs_to_poll_fk
    foreign key (poll_id, option_id)
    references public.story_poll_options (poll_id, id)
    on delete cascade
);

create index if not exists poll_votes_poll_option_idx
  on public.poll_votes (poll_id, option_id);

create table if not exists public.story_views (
  story_id uuid not null references public.stories(id) on delete cascade,
  viewer_id uuid not null references public.profiles(id) on delete cascade,
  viewed_at timestamptz not null default now(),

  primary key (story_id, viewer_id)
);

create index if not exists story_views_viewer_idx
  on public.story_views (viewer_id, story_id);

-- 2) Görünürlük ve oylama yardımcı fonksiyonları (SECURITY DEFINER + sabit search_path)
create or replace function public.can_view_story(target_story_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select auth.uid() is not null
    and target_story_id is not null
    and exists (
      select 1
      from public.stories s
      where s.id = target_story_id
        and (
          s.author_id = auth.uid()
          or (
            s.expires_at > now()
            and public.can_view_user_content(s.author_id)
          )
        )
    );
$$;

revoke all on function public.can_view_story(uuid) from public;
grant execute on function public.can_view_story(uuid) to authenticated;

create or replace function public.can_view_poll(target_poll_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select auth.uid() is not null
    and target_poll_id is not null
    and exists (
      select 1
      from public.story_polls sp
      where sp.id = target_poll_id
        and public.can_view_story(sp.story_id)
    );
$$;

revoke all on function public.can_view_poll(uuid) from public;
grant execute on function public.can_view_poll(uuid) to authenticated;

-- Oy verme şartı: görebildiğin, süresi dolmamış, kendi OLMAYAN story'nin anketi.
-- Tek oy kısıtı ayrıca poll_votes (poll_id, user_id) birincil anahtarıyla zorlanır.
create or replace function public.can_vote_poll(target_poll_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select auth.uid() is not null
    and target_poll_id is not null
    and exists (
      select 1
      from public.story_polls sp
      join public.stories s on s.id = sp.story_id
      where sp.id = target_poll_id
        and s.author_id <> auth.uid()
        and s.expires_at > now()
        and public.can_view_user_content(s.author_id)
    );
$$;

revoke all on function public.can_vote_poll(uuid) from public;
grant execute on function public.can_vote_poll(uuid) to authenticated;

-- 3) Tablo GRANT izinleri (anon rolüne hiçbir yetki verilmez) ve RLS politikaları
grant usage on schema public to authenticated;
grant select, insert on public.stories to authenticated;
grant select, insert on public.story_polls to authenticated;
grant select, insert on public.story_poll_options to authenticated;
grant select, insert on public.poll_votes to authenticated;
grant select, insert on public.story_views to authenticated;

-- stories RLS
alter table public.stories enable row level security;

drop policy if exists "stories_select_visible" on public.stories;
create policy "stories_select_visible"
  on public.stories
  for select
  to authenticated
  using (
    auth.uid() = author_id
    or (
      expires_at > now()
      and public.can_view_user_content(author_id)
    )
  );

drop policy if exists "stories_insert_own" on public.stories;
create policy "stories_insert_own"
  on public.stories
  for insert
  to authenticated
  with check (auth.uid() = author_id);

-- story_polls RLS
alter table public.story_polls enable row level security;

drop policy if exists "story_polls_select_visible" on public.story_polls;
create policy "story_polls_select_visible"
  on public.story_polls
  for select
  to authenticated
  using (public.can_view_story(story_id));

drop policy if exists "story_polls_insert_own" on public.story_polls;
create policy "story_polls_insert_own"
  on public.story_polls
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.stories s
      where s.id = story_id
        and s.author_id = auth.uid()
    )
  );

-- story_poll_options RLS
alter table public.story_poll_options enable row level security;

drop policy if exists "story_poll_options_select_visible" on public.story_poll_options;
create policy "story_poll_options_select_visible"
  on public.story_poll_options
  for select
  to authenticated
  using (public.can_view_poll(poll_id));

drop policy if exists "story_poll_options_insert_own" on public.story_poll_options;
create policy "story_poll_options_insert_own"
  on public.story_poll_options
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.story_polls sp
      join public.stories s on s.id = sp.story_id
      where sp.id = poll_id
        and s.author_id = auth.uid()
    )
  );

-- poll_votes RLS: kimin neye oy verdiği asla başkasına açılmaz; yalnızca kendi satırın.
alter table public.poll_votes enable row level security;

drop policy if exists "poll_votes_select_own" on public.poll_votes;
create policy "poll_votes_select_own"
  on public.poll_votes
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "poll_votes_insert_own_allowed" on public.poll_votes;
create policy "poll_votes_insert_own_allowed"
  on public.poll_votes
  for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and public.can_vote_poll(poll_id)
  );

-- story_views RLS: yalnızca kendi görüldü kayıtların.
alter table public.story_views enable row level security;

drop policy if exists "story_views_select_own" on public.story_views;
create policy "story_views_select_own"
  on public.story_views
  for select
  to authenticated
  using (auth.uid() = viewer_id);

drop policy if exists "story_views_insert_own_visible" on public.story_views;
create policy "story_views_insert_own_visible"
  on public.story_views
  for insert
  to authenticated
  with check (
    auth.uid() = viewer_id
    and public.can_view_story(story_id)
  );

-- 4) Atomik story + anket oluşturma RPC'si (tek işlemde; 2-4 seçenek ve yol doğrulamalı)
create or replace function public.create_story_with_poll(
  p_story_id uuid,
  p_image_path text,
  p_overlay_text text default null,
  p_poll_question text default null,
  p_poll_options text[] default null
)
returns table (
  story_id uuid,
  created_at timestamptz,
  expires_at timestamptz,
  poll_id uuid,
  poll_options jsonb
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_expected_path text;
  v_overlay text;
  v_question text;
  v_clean_options text[];
  v_opt text;
  v_created_at timestamptz;
  v_expires_at timestamptz;
  v_poll_id uuid := null;
  v_options_json jsonb := null;
  v_idx int;
begin
  if v_uid is null then
    raise exception 'Oturum doğrulanamadı.' using errcode = '42501';
  end if;

  if p_story_id is null then
    raise exception 'Geçersiz story kimliği.' using errcode = '22023';
  end if;

  v_expected_path := v_uid::text || '/' || p_story_id::text || '.jpg';
  if p_image_path is distinct from v_expected_path then
    raise exception 'Geçersiz görsel yolu.' using errcode = '42501';
  end if;

  v_overlay := nullif(btrim(coalesce(p_overlay_text, '')), '');
  if v_overlay is not null and char_length(v_overlay) > 100 then
    raise exception 'Üst yazı en fazla 100 karakter olabilir.' using errcode = '22001';
  end if;

  v_question := nullif(btrim(coalesce(p_poll_question, '')), '');
  if v_question is not null then
    if char_length(v_question) > 80 then
      raise exception 'Anket sorusu en fazla 80 karakter olabilir.' using errcode = '22001';
    end if;

    if p_poll_options is null or array_length(p_poll_options, 1) is null
       or array_length(p_poll_options, 1) < 2
       or array_length(p_poll_options, 1) > 4 then
      raise exception 'Ankette 2 ile 4 arasında seçenek olmalıdır.' using errcode = '23514';
    end if;

    v_clean_options := array[]::text[];
    foreach v_opt in array p_poll_options loop
      v_opt := btrim(coalesce(v_opt, ''));
      if char_length(v_opt) < 1 or char_length(v_opt) > 30 then
        raise exception 'Her anket seçeneği 1–30 karakter arasında olmalıdır.' using errcode = '23514';
      end if;
      v_clean_options := array_append(v_clean_options, v_opt);
    end loop;
  end if;

  insert into public.stories (id, author_id, image_path, overlay_text)
  values (p_story_id, v_uid, p_image_path, v_overlay)
  returning stories.created_at, stories.expires_at
  into v_created_at, v_expires_at;

  if v_question is not null then
    insert into public.story_polls (story_id, question)
    values (p_story_id, v_question)
    returning id into v_poll_id;

    for v_idx in 1..array_length(v_clean_options, 1) loop
      insert into public.story_poll_options (poll_id, label, position)
      values (v_poll_id, v_clean_options[v_idx], (v_idx - 1)::smallint);
    end loop;

    select jsonb_agg(
      jsonb_build_object('id', o.id, 'label', o.label)
      order by o.position asc
    )
    into v_options_json
    from public.story_poll_options o
    where o.poll_id = v_poll_id;
  end if;

  return query
  select p_story_id, v_created_at, v_expires_at, v_poll_id, v_options_json;
end;
$$;

revoke all on function public.create_story_with_poll(uuid, text, text, text, text[]) from public;
grant execute on function public.create_story_with_poll(uuid, text, text, text, text[]) to authenticated;

-- 5) Tek sorguluk, N+1'siz Story Halkaları ve Kullanıcı Story'leri RPC'leri
--    (Oy sayıları burada ASLA dönmez; yalnızca get_poll_results üzerinden döner.)
create or replace function public.get_story_rings()
returns table (
  story_id uuid,
  author_id uuid,
  image_path text,
  overlay_text text,
  created_at timestamptz,
  expires_at timestamptz,
  seen boolean,
  author_username text,
  author_display_name text,
  author_avatar_path text,
  author_bio text,
  author_is_private boolean,
  author_joined_at timestamptz,
  poll_id uuid,
  poll_question text,
  poll_options jsonb
)
language sql
stable
set search_path = public
as $$
  with visible_stories as (
    select
      s.id as story_id,
      s.author_id,
      s.image_path,
      s.overlay_text,
      s.created_at,
      s.expires_at,
      exists (
        select 1
        from public.story_views sv
        where sv.story_id = s.id
          and sv.viewer_id = auth.uid()
      ) as seen,
      pr.username as author_username,
      pr.display_name as author_display_name,
      pr.avatar_path as author_avatar_path,
      pr.bio as author_bio,
      pr.is_private as author_is_private,
      pr.joined_at as author_joined_at,
      sp.id as poll_id,
      sp.question as poll_question,
      (
        select jsonb_agg(
          jsonb_build_object('id', o.id, 'label', o.label)
          order by o.position asc
        )
        from public.story_poll_options o
        where o.poll_id = sp.id
      ) as poll_options
    from public.stories s
    join public.profiles pr on pr.id = s.author_id
    left join public.story_polls sp on sp.story_id = s.id
    where auth.uid() is not null
      and s.expires_at > now()
      and public.can_view_user_content(s.author_id)
      and (
        s.author_id = auth.uid()
        or exists (
          select 1
          from public.follows f
          where f.follower_id = auth.uid()
            and f.following_id = s.author_id
            and f.status = 'accepted'
        )
      )
  ),
  ranked as (
    select
      vs.*,
      bool_or(not vs.seen) over (partition by vs.author_id) as author_has_unseen,
      max(vs.created_at) over (partition by vs.author_id) as author_latest_at
    from visible_stories vs
  )
  select
    r.story_id,
    r.author_id,
    r.image_path,
    r.overlay_text,
    r.created_at,
    r.expires_at,
    r.seen,
    r.author_username,
    r.author_display_name,
    r.author_avatar_path,
    r.author_bio,
    r.author_is_private,
    r.author_joined_at,
    r.poll_id,
    r.poll_question,
    r.poll_options
  from ranked r
  order by
    (r.author_id = auth.uid()) desc,
    r.author_has_unseen desc,
    r.author_latest_at desc,
    r.author_id asc,
    r.created_at asc;
$$;

revoke all on function public.get_story_rings() from public;
grant execute on function public.get_story_rings() to authenticated;

create or replace function public.get_user_stories(target_user_id uuid)
returns table (
  story_id uuid,
  author_id uuid,
  image_path text,
  overlay_text text,
  created_at timestamptz,
  expires_at timestamptz,
  seen boolean,
  author_username text,
  author_display_name text,
  author_avatar_path text,
  author_bio text,
  author_is_private boolean,
  author_joined_at timestamptz,
  poll_id uuid,
  poll_question text,
  poll_options jsonb
)
language sql
stable
set search_path = public
as $$
  select
    s.id as story_id,
    s.author_id,
    s.image_path,
    s.overlay_text,
    s.created_at,
    s.expires_at,
    exists (
      select 1
      from public.story_views sv
      where sv.story_id = s.id
        and sv.viewer_id = auth.uid()
    ) as seen,
    pr.username as author_username,
    pr.display_name as author_display_name,
    pr.avatar_path as author_avatar_path,
    pr.bio as author_bio,
    pr.is_private as author_is_private,
    pr.joined_at as author_joined_at,
    sp.id as poll_id,
    sp.question as poll_question,
    (
      select jsonb_agg(
        jsonb_build_object('id', o.id, 'label', o.label)
        order by o.position asc
      )
      from public.story_poll_options o
      where o.poll_id = sp.id
    ) as poll_options
  from public.stories s
  join public.profiles pr on pr.id = s.author_id
  left join public.story_polls sp on sp.story_id = s.id
  where auth.uid() is not null
    and target_user_id is not null
    and s.author_id = target_user_id
    and s.expires_at > now()
    and public.can_view_user_content(s.author_id)
  order by s.created_at asc;
$$;

revoke all on function public.get_user_stories(uuid) from public;
grant execute on function public.get_user_stories(uuid) to authenticated;

-- 6) Güvenli Anket Sonuçları RPC'si (SECURITY DEFINER + görünürlük + "oy verdin veya sahibisin")
--    Oy vermemiş ve anket sahibi olmayan kullanıcıya oy sayıları ASLA döndürülmez (0 döner).
create or replace function public.get_poll_results(target_poll_id uuid)
returns table (
  poll_id uuid,
  question text,
  option_id uuid,
  label text,
  opt_position smallint,
  vote_count bigint,
  total_votes bigint,
  user_voted_option_id uuid,
  is_owner boolean,
  results_visible boolean
)
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_story_id uuid;
  v_author_id uuid;
  v_question text;
  v_is_owner boolean;
  v_user_vote uuid;
  v_can_see_counts boolean;
  v_total bigint := 0;
begin
  if v_uid is null or target_poll_id is null then
    return;
  end if;

  select sp.story_id, s.author_id, sp.question
  into v_story_id, v_author_id, v_question
  from public.story_polls sp
  join public.stories s on s.id = sp.story_id
  where sp.id = target_poll_id;

  if v_story_id is null then
    return;
  end if;

  if not public.can_view_story(v_story_id) then
    return;
  end if;

  v_is_owner := (v_author_id = v_uid);

  select pv.option_id
  into v_user_vote
  from public.poll_votes pv
  where pv.poll_id = target_poll_id
    and pv.user_id = v_uid
  limit 1;

  v_can_see_counts := v_is_owner or (v_user_vote is not null);

  if v_can_see_counts then
    select count(*)
    into v_total
    from public.poll_votes pv
    where pv.poll_id = target_poll_id;
  end if;

  return query
  select
    target_poll_id as poll_id,
    v_question as question,
    o.id as option_id,
    o.label,
    o.position as opt_position,
    case
      when v_can_see_counts then (
        select count(*)
        from public.poll_votes pv
        where pv.poll_id = target_poll_id
          and pv.option_id = o.id
      )
      else 0::bigint
    end as vote_count,
    case
      when v_can_see_counts then v_total
      else 0::bigint
    end as total_votes,
    v_user_vote as user_voted_option_id,
    v_is_owner as is_owner,
    v_can_see_counts as results_visible
  from public.story_poll_options o
  where o.poll_id = target_poll_id
  order by o.position asc;
end;
$$;

revoke all on function public.get_poll_results(uuid) from public;
grant execute on function public.get_poll_results(uuid) to authenticated;

-- 7) ÖZEL (PRIVATE) story-images Storage bucket'ı ve RLS politikaları
--    Yol düzeni: {author_id}/{story_id}.jpg
--    Okuma yalnızca can_view_user_content(author_id) ile; yazma/silme yalnızca kendi klasörüne.
--    Bilinen kapsam dışı not: süresi dolan story görsellerinin otomatik temizliği bu adımda yok.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'story-images',
  'story-images',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "story_images_bucket_select_visible" on storage.objects;
create policy "story_images_bucket_select_visible"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'story-images'
    and case
      when (storage.foldername(name))[1] ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
        then public.can_view_user_content(((storage.foldername(name))[1])::uuid)
      else false
    end
  );

drop policy if exists "story_images_bucket_insert_own" on storage.objects;
create policy "story_images_bucket_insert_own"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'story-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "story_images_bucket_update_own" on storage.objects;
create policy "story_images_bucket_update_own"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'story-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'story-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "story_images_bucket_delete_own" on storage.objects;
create policy "story_images_bucket_delete_own"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'story-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
