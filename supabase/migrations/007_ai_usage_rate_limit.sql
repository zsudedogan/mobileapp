-- =============================================================================
-- ADIM 12: AI STYLIST GÜNLÜK HIZ SINIRI (ai_usage TABLOSU, RLS VE ATOMİK RPC)
-- Tekrar çalıştırılabilir (idempotent) şekilde yazılmıştır.
-- Konuşma içeriği veya görseller bu tabloda SAKLANMAZ; yalnızca günlük sayaçlar tutulur.
-- Supabase Panel > SQL Editor içine yapıştırıp "Run" ile çalıştır.
-- =============================================================================

-- 1) Günlük kullanım sayacı tablosu (UTC gününe göre)
create table if not exists public.ai_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  usage_date date not null default ((now() at time zone 'utc')::date),
  text_count int not null default 0 check (text_count >= 0),
  image_count int not null default 0 check (image_count >= 0),
  updated_at timestamptz not null default now(),

  primary key (user_id, usage_date)
);

create index if not exists ai_usage_date_idx
  on public.ai_usage (usage_date);

-- 2) RLS ve GRANT izinleri:
--    - Kullanıcılar yalnızca kendi satırını OKUYABİLİR.
--    - Doğrudan yazma (INSERT/UPDATE/DELETE) istemciye tamamen kapalıdır;
--      yazma yalnızca Edge Function'ın service_role üzerinden çağırdığı RPC ile yapılır.
grant usage on schema public to authenticated;
revoke all on table public.ai_usage from anon;
revoke insert, update, delete on table public.ai_usage from authenticated;
grant select on table public.ai_usage to authenticated;

alter table public.ai_usage enable row level security;

drop policy if exists "ai_usage_select_own" on public.ai_usage;
create policy "ai_usage_select_own"
  on public.ai_usage
  for select
  to authenticated
  using (auth.uid() = user_id);

-- 3) Atomik hız sınırı kontrol + artırma RPC'si (yalnızca service_role çağırabilir)
create or replace function public.consume_ai_usage(
  p_user_id uuid,
  p_has_image boolean default false,
  p_text_limit int default 30,
  p_image_limit int default 10
)
returns table (
  allowed boolean,
  text_count int,
  image_count int,
  text_limit int,
  image_limit int
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'utc')::date;
  v_safe_text_limit int := greatest(1, coalesce(p_text_limit, 30));
  v_safe_image_limit int := greatest(1, coalesce(p_image_limit, 10));
  v_text int;
  v_image int;
begin
  if p_user_id is null then
    raise exception 'Geçersiz kullanıcı kimliği.' using errcode = '22023';
  end if;

  -- Satır yoksa 0 sayaçla oluştur (eşzamanlı isteklerde çakışmayı önler).
  insert into public.ai_usage (user_id, usage_date, text_count, image_count, updated_at)
  values (p_user_id, v_today, 0, 0, now())
  on conflict (user_id, usage_date) do nothing;

  -- Satır kilidi (FOR UPDATE) ile atomik kontrol ve artırma.
  select u.text_count, u.image_count
  into v_text, v_image
  from public.ai_usage u
  where u.user_id = p_user_id
    and u.usage_date = v_today
  for update;

  if v_text + 1 > v_safe_text_limit
     or (coalesce(p_has_image, false) and v_image + 1 > v_safe_image_limit) then
    return query
    select false, v_text, v_image, v_safe_text_limit, v_safe_image_limit;
    return;
  end if;

  update public.ai_usage u
  set
    text_count = v_text + 1,
    image_count = v_image + (case when coalesce(p_has_image, false) then 1 else 0 end),
    updated_at = now()
  where u.user_id = p_user_id
    and u.usage_date = v_today
  returning u.text_count, u.image_count
  into v_text, v_image;

  return query
  select true, v_text, v_image, v_safe_text_limit, v_safe_image_limit;
end;
$$;

revoke all on function public.consume_ai_usage(uuid, boolean, int, int) from public, anon, authenticated;
grant execute on function public.consume_ai_usage(uuid, boolean, int, int) to service_role;

-- 4) Sağlayıcı 5xx/zaman aşımı durumunda kullanıcı kotasını geri veren yardımcı RPC
create or replace function public.refund_ai_usage(
  p_user_id uuid,
  p_has_image boolean default false
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'utc')::date;
begin
  if p_user_id is null then
    return;
  end if;

  update public.ai_usage u
  set
    text_count = greatest(0, u.text_count - 1),
    image_count = greatest(0, u.image_count - (case when coalesce(p_has_image, false) then 1 else 0 end)),
    updated_at = now()
  where u.user_id = p_user_id
    and u.usage_date = v_today;
end;
$$;

revoke all on function public.refund_ai_usage(uuid, boolean) from public, anon, authenticated;
grant execute on function public.refund_ai_usage(uuid, boolean) to service_role;
