-- =============================================================================
-- ADIM 13a: TOHUM (SEED) BETİĞİ İÇİN SERVICE_ROLE İZİNLERİ VE ANKET YARDIMCI RPC'Sİ
-- Yeni Supabase projelerinde public tablolarına service_role için açık GRANT
-- gerekebilir; bu izinler yalnızca sunucu/yerel admin betiği içindir (anon/istemciye kapalı).
-- =============================================================================

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

create or replace function public.seed_attach_poll_to_story(
  p_story_id uuid,
  p_question text,
  p_options text[]
)
returns table (
  poll_id uuid,
  option_ids uuid[]
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_poll_id uuid;
  v_option_ids uuid[] := array[]::uuid[];
  v_opt_id uuid;
  v_idx int;
begin
  if p_story_id is null or nullif(btrim(coalesce(p_question, '')), '') is null then
    raise exception 'Geçersiz story veya anket sorusu.' using errcode = '22023';
  end if;

  if p_options is null or array_length(p_options, 1) < 2 or array_length(p_options, 1) > 4 then
    raise exception 'Ankette 2 ile 4 arasında seçenek olmalıdır.' using errcode = '23514';
  end if;

  insert into public.story_polls (story_id, question)
  values (p_story_id, btrim(p_question))
  returning id into v_poll_id;

  for v_idx in 1..array_length(p_options, 1) loop
    insert into public.story_poll_options (poll_id, label, position)
    values (v_poll_id, btrim(p_options[v_idx]), (v_idx - 1)::smallint)
    returning id into v_opt_id;

    v_option_ids := array_append(v_option_ids, v_opt_id);
  end loop;

  return query
  select v_poll_id, v_option_ids;
end;
$$;

revoke all on function public.seed_attach_poll_to_story(uuid, text, text[]) from public, anon, authenticated;
grant execute on function public.seed_attach_poll_to_story(uuid, text, text[]) to service_role;
