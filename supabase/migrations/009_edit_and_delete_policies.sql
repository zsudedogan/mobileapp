-- =============================================================================
-- ADIM 13b: KENDİ GÖNDERİNİ DÜZENLEME & KENDİ STORY'Nİ SİLME RLS POLİTİKALARI
-- Tekrar çalıştırılabilir (idempotent) şekilde yazılmıştır.
-- Not: posts_delete_own, comments_delete_own, post_images_bucket_delete_own ve
-- story_images_bucket_delete_own politikaları önceki adımlarda zaten eklenmiştir;
-- burada eksik olan `posts` UPDATE (yalnızca caption/question) ve `stories` DELETE eklenir.
-- =============================================================================

-- 1) Kendi gönderisinin yalnızca caption ve question alanlarını güncelleyebilme
grant update (caption, question) on public.posts to authenticated;

drop policy if exists "posts_update_own" on public.posts;
create policy "posts_update_own"
  on public.posts
  for update
  to authenticated
  using (auth.uid() = author_id)
  with check (auth.uid() = author_id);

-- 2) Kendi story'sini silebilme (anket, seçenekler, oylar ve görüldü kayıtları CASCADE ile silinir)
grant delete on public.stories to authenticated;

drop policy if exists "stories_delete_own" on public.stories;
create policy "stories_delete_own"
  on public.stories
  for delete
  to authenticated
  using (auth.uid() = author_id);
