#!/usr/bin/env node
// =============================================================================
// STILO TOHUM (SEED) VERİ BETİĞİ (Node.js — Mac'te yerel çalışır)
//
// Kullanım:
//   SUPABASE_SERVICE_ROLE_KEY="..." node scripts/seed/seed.mjs
//   SUPABASE_SERVICE_ROLE_KEY="..." node scripts/seed/seed.mjs --reset
//   SUPABASE_SERVICE_ROLE_KEY="..." node scripts/seed/seed.mjs --refresh-stories
//
// İsteğe bağlı ortam değişkenleri:
//   SUPABASE_URL           — verilmezse proje kökündeki .env dosyasından okunur
//   SEED_VIEWER_EMAIL      — kendi test hesabının e-postası (otomatik takip bağlanır)
//
// GÜVENLİK:
// - SUPABASE_SERVICE_ROLE_KEY yalnızca çalıştırırken terminal ortam değişkeni
//   olarak verilir; .env'e, uygulamaya veya Git'e ASLA yazılmaz.
// - `--reset` yalnızca `@stilo-demo.local` e-postalı tohum hesapları temizler;
//   gerçek test hesaplarına dokunmaz.
// =============================================================================

import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import {
  MAIN_USER_DEFAULT_FOLLOWS,
  SEED_EMAIL_DOMAIN,
  SEED_FOLLOWS,
  SEED_POSTS,
  SEED_STORIES,
  SEED_USERS,
} from './seedData.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');
const IMAGES_ROOT = path.join(__dirname, 'images');

const SUPPORTED_IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.heic']);

const args = new Set(process.argv.slice(2));
const DO_RESET = args.has('--reset');
const REFRESH_STORIES_ONLY = args.has('--refresh-stories');

function readSupabaseUrlFromEnvFile() {
  const envPath = path.join(PROJECT_ROOT, '.env');
  if (!fs.existsSync(envPath)) return '';
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (key === 'EXPO_PUBLIC_SUPABASE_URL' && val) {
      return val.replace(/\/+$/, '');
    }
  }
  return '';
}

function getRequiredConfig() {
  const supabaseUrl = (process.env.SUPABASE_URL || readSupabaseUrlFromEnvFile()).replace(/\/+$/, '');
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!supabaseUrl) {
    console.error('❌ SUPABASE_URL bulunamadı. Proje kökündeki .env dosyasında EXPO_PUBLIC_SUPABASE_URL tanımlı olmalı veya SUPABASE_URL ortam değişkeni verilmeli.');
    process.exit(1);
  }
  if (!serviceRoleKey) {
    console.error('❌ SUPABASE_SERVICE_ROLE_KEY gerekli! Güvenlik için .env dosyasına yazma, terminal komutunun başına ekle:');
    console.error('   SUPABASE_SERVICE_ROLE_KEY="eyJ..." node scripts/seed/seed.mjs');
    process.exit(1);
  }

  return { supabaseUrl, serviceRoleKey };
}

function listImagesInDir(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  return fs
    .readdirSync(dirPath, { withFileTypes: true })
    .filter((entry) => entry.isFile() && SUPPORTED_IMAGE_EXTS.has(path.extname(entry.name).toLowerCase()))
    .map((entry) => path.join(dirPath, entry.name))
    .sort((a, b) => a.localeCompare(b));
}

function loadLocalImagePools() {
  const rootImages = listImagesInDir(IMAGES_ROOT);
  const avatarImages = listImagesInDir(path.join(IMAGES_ROOT, 'avatars'));
  const postImages = listImagesInDir(path.join(IMAGES_ROOT, 'posts'));
  const storyImages = listImagesInDir(path.join(IMAGES_ROOT, 'stories'));

  const fallbackPool = [...rootImages, ...postImages, ...storyImages, ...avatarImages];
  if (fallbackPool.length === 0) {
    console.error('❌ scripts/seed/images/ klasöründe hiç fotoğraf bulunamadı!');
    console.error('   Lütfen en az 5–20 adet .jpg / .png / .webp / .heic fotoğrafı scripts/seed/images/ içine kopyalayıp tekrar çalıştır.');
    process.exit(1);
  }

  return {
    avatars: avatarImages.length > 0 ? avatarImages : fallbackPool,
    posts: postImages.length > 0 ? postImages : fallbackPool,
    stories: storyImages.length > 0 ? storyImages : fallbackPool,
    totalUnique: new Set(fallbackPool).size,
  };
}

// macOS yerleşik `sips` aracıyla görselleri küçültüp JPEG'e dönüştürür (ek paket gerekmez).
const processedImageCache = new Map();

function prepareJpegBuffer(filePath, maxDimension, quality = 80) {
  const cacheKey = `${filePath}|${maxDimension}|${quality}`;
  if (processedImageCache.has(cacheKey)) {
    return processedImageCache.get(cacheKey);
  }

  const ext = path.extname(filePath).toLowerCase();
  const tmpOut = path.join(os.tmpdir(), `stilo_seed_${crypto.randomUUID()}.jpg`);

  try {
    execFileSync(
      'sips',
      [
        '-s', 'format', 'jpeg',
        '-s', 'formatOptions', String(quality),
        '-Z', String(maxDimension),
        filePath,
        '--out', tmpOut,
      ],
      { stdio: 'ignore' },
    );
    const buffer = fs.readFileSync(tmpOut);
    fs.unlinkSync(tmpOut);
    const prepared = { buffer, contentType: 'image/jpeg' };
    processedImageCache.set(cacheKey, prepared);
    return prepared;
  } catch {
    // sips kullanılamıyorsa (örn. macOS dışı) ham dosyayı desteklenen MIME ile oku.
    try {
      if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut);
    } catch {
      // yoksay
    }
    if (ext === '.heic') {
      throw new Error(`HEIC görsel dönüştürülemedi (${path.basename(filePath)}). JPEG veya PNG formatında ekle.`);
    }
    const mime =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    const prepared = { buffer: fs.readFileSync(filePath), contentType: mime };
    processedImageCache.set(cacheKey, prepared);
    return prepared;
  }
}

async function listAllBucketFilesForUser(admin, bucket, userId) {
  const paths = [];
  const queue = [userId];

  while (queue.length > 0) {
    const prefix = queue.shift();
    let offset = 0;
    const limit = 100;

    while (true) {
      const { data, error } = await admin.storage.from(bucket).list(prefix, { limit, offset });
      if (error || !Array.isArray(data) || data.length === 0) break;

      for (const item of data) {
        const fullPath = `${prefix}/${item.name}`;
        // Klasör kayıtlarında `id` null gelir; içine girip listele.
        if (item.id === null) {
          queue.push(fullPath);
        } else {
          paths.push(fullPath);
        }
      }

      if (data.length < limit) break;
      offset += limit;
    }
  }

  return paths;
}

async function removeUserStorageFiles(admin, userId) {
  for (const bucket of ['avatars', 'post-images', 'story-images']) {
    const files = await listAllBucketFilesForUser(admin, bucket, userId);
    for (let i = 0; i < files.length; i += 100) {
      await admin.storage.from(bucket).remove(files.slice(i, i + 100));
    }
  }
}

async function listAllAuthUsers(admin) {
  const all = [];
  let page = 1;
  const perPage = 200;

  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const batch = data?.users ?? [];
    all.push(...batch);
    if (batch.length < perPage) break;
    page += 1;
  }

  return all;
}

async function resetSeedData(admin) {
  console.log('🧹 Mevcut tohum (seed) verileri temizleniyor...');
  const authUsers = await listAllAuthUsers(admin);
  const seedAuthUsers = authUsers.filter((u) =>
    (u.email || '').toLowerCase().endsWith(SEED_EMAIL_DOMAIN),
  );

  for (const user of seedAuthUsers) {
    await removeUserStorageFiles(admin, user.id);
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      console.warn(`⚠️ Kullanıcı silinemedi (${user.email}): ${error.message}`);
    }
  }

  console.log(`✅ ${seedAuthUsers.length} tohum hesabı ve tüm içerikleri temizlendi.`);
}

async function refreshSeedStories(admin) {
  console.log('🕒 Tohum story tarihleri son 24 saate güncelleniyor...');
  const authUsers = await listAllAuthUsers(admin);
  const seedUserIds = authUsers
    .filter((u) => (u.email || '').toLowerCase().endsWith(SEED_EMAIL_DOMAIN))
    .map((u) => u.id);

  if (seedUserIds.length === 0) {
    console.log('ℹ️ Güncellenecek tohum hesabı bulunamadı. Önce normal seed çalıştır.');
    return;
  }

  const { data: stories, error } = await admin
    .from('stories')
    .select('id')
    .in('author_id', seedUserIds)
    .order('created_at', { ascending: true });

  if (error) throw error;
  if (!stories || stories.length === 0) {
    console.log('ℹ️ Güncellenecek story bulunamadı.');
    return;
  }

  const nowMs = Date.now();
  for (let i = 0; i < stories.length; i += 1) {
    const createdMs = nowMs - (stories.length - i) * 60 * 60 * 1000; // son 1–5 saat
    const expiresMs = createdMs + 24 * 60 * 60 * 1000;
    await admin
      .from('stories')
      .update({
        created_at: new Date(createdMs).toISOString(),
        expires_at: new Date(expiresMs).toISOString(),
      })
      .eq('id', stories[i].id);
  }

  console.log(`✅ ${stories.length} tohum story'si sunum için canlı (24 saatten yeni) hale getirildi!`);
}

async function resolveMainViewer(admin, authUsers) {
  const requestedEmail = (process.env.SEED_VIEWER_EMAIL || '').trim().toLowerCase();
  const realUsers = authUsers.filter(
    (u) => u.email && !u.email.toLowerCase().endsWith(SEED_EMAIL_DOMAIN),
  );

  if (requestedEmail) {
    const exact = realUsers.find((u) => u.email?.toLowerCase() === requestedEmail);
    if (!exact) {
      console.warn(`⚠️ SEED_VIEWER_EMAIL (${requestedEmail}) bulunamadı; ana hesap takibi atlanıyor.`);
      return null;
    }
    return exact;
  }

  if (realUsers.length === 0) return null;

  // Belirtilmediyse en son oluşturulan gerçek test hesabına bağla.
  realUsers.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return realUsers[0];
}

async function runSeed() {
  const { supabaseUrl, serviceRoleKey } = getRequiredConfig();
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (REFRESH_STORIES_ONLY) {
    await refreshSeedStories(admin);
    return;
  }

  const pools = loadLocalImagePools();
  console.log(`📸 ${pools.totalUnique} yerel fotoğraf bulundu (scripts/seed/images/).`);

  if (DO_RESET) {
    await resetSeedData(admin);
  }

  const existingAuthUsers = await listAllAuthUsers(admin);
  const existingSeedCount = existingAuthUsers.filter((u) =>
    (u.email || '').toLowerCase().endsWith(SEED_EMAIL_DOMAIN),
  ).length;

  if (existingSeedCount > 0 && !DO_RESET) {
    console.error('⚠️ Veritabanında zaten tohum (seed) hesaplar var.');
    console.error('   Temizleyip yeniden oluşturmak için `--reset` ile çalıştır:');
    console.error('   SUPABASE_SERVICE_ROLE_KEY="..." node scripts/seed/seed.mjs --reset');
    process.exit(1);
  }

  // 1) Tohum kullanıcıları oluştur + avatar yükle + profil alanlarını güncelle
  console.log('👤 Demo kullanıcılar ve avatarlar oluşturuluyor...');
  const userIdsByKey = {};
  const demoPassword = `StiloDemo!${crypto.randomBytes(6).toString('hex')}`;

  for (let i = 0; i < SEED_USERS.length; i += 1) {
    const spec = SEED_USERS[i];
    const email = `${spec.key}${SEED_EMAIL_DOMAIN}`;

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password: demoPassword,
      email_confirm: true,
      user_metadata: {
        username: spec.username,
        display_name: spec.displayName,
      },
    });

    if (createErr || !created.user) {
      throw new Error(`Kullanıcı oluşturulamadı (${spec.username}): ${createErr?.message}`);
    }

    const userId = created.user.id;
    userIdsByKey[spec.key] = userId;

    // Avatarı küçültüp `avatars/{uid}/avatar_seed.jpg` yoluna yükle
    const avatarSource = pools.avatars[i % pools.avatars.length];
    const preparedAvatar = prepareJpegBuffer(avatarSource, 1024, 82);
    const avatarPath = `${userId}/avatar_seed.jpg`;
    const { error: avatarUploadErr } = await admin.storage
      .from('avatars')
      .upload(avatarPath, preparedAvatar.buffer, {
        contentType: preparedAvatar.contentType,
        upsert: true,
        cacheControl: '3600',
      });

    if (avatarUploadErr) {
      throw new Error(`Avatar yüklenemedi (${spec.username}): ${avatarUploadErr.message}`);
    }

    const joinedAt = new Date(Date.now() - spec.joinedDaysAgo * 24 * 60 * 60 * 1000).toISOString();
    const { error: profileErr } = await admin
      .from('profiles')
      .update({
        display_name: spec.displayName,
        bio: spec.bio,
        avatar_path: avatarPath,
        is_private: spec.isPrivate,
        joined_at: joinedAt,
      })
      .eq('id', userId);

    if (profileErr) {
      throw new Error(`Profil güncellenemedi (${spec.username}): ${profileErr.message}`);
    }
  }
  console.log(`✅ ${SEED_USERS.length} demo kullanıcı oluşturuldu (1 gizli hesap: @mira.closet).`);

  // 2) Takip ilişkileri (demo hesaplar arası + ana test kullanıcısı)
  console.log('🤝 Takip ilişkileri ekleniyor...');
  const followRows = SEED_FOLLOWS.map(([fromKey, toKey, status]) => ({
    follower_id: userIdsByKey[fromKey],
    following_id: userIdsByKey[toKey],
    status,
  }));

  const mainViewer = await resolveMainViewer(admin, existingAuthUsers);
  if (mainViewer) {
    for (const targetKey of MAIN_USER_DEFAULT_FOLLOWS) {
      followRows.push({
        follower_id: mainViewer.id,
        following_id: userIdsByKey[targetKey],
        status: 'accepted',
      });
    }
    // 3 demo kullanıcı da ana hesabı takip etsin (profil takipçi sayısı canlı görünsün)
    for (const followerKey of ['selin', 'defne', 'melis']) {
      followRows.push({
        follower_id: userIdsByKey[followerKey],
        following_id: mainViewer.id,
        status: 'accepted',
      });
    }
    console.log(`🔗 Ana test hesabı (${mainViewer.email}) 6 demo hesaba bağlandı; @aral.archive, @zeynep.look (Explore) ve @mira.closet (gizli hesap) takipsiz bırakıldı.`);
  } else {
    console.log('ℹ️ Mevcut gerçek test hesabı bulunamadı; sadece demo hesaplar arası takipler oluşturuldu.');
  }

  const { error: followErr } = await admin
    .from('follows')
    .upsert(followRows, { onConflict: 'follower_id,following_id', ignoreDuplicates: true });
  if (followErr) throw new Error(`Takip kayıtları eklenemedi: ${followErr.message}`);

  // Gizli hesap (mira.closet) için BEFORE INSERT trigger'ı başlangıçta 'pending' atar;
  // demo takipçileri (selin, melis) onaylı takipçi olarak güncelle.
  const miraId = userIdsByKey.mira;
  if (miraId) {
    await admin
      .from('follows')
      .update({ status: 'accepted' })
      .eq('following_id', miraId)
      .in('follower_id', [userIdsByKey.selin, userIdsByKey.melis].filter(Boolean));
  }

  // 3) 24 Gönderi + Özel `post-images` Yükleme + Beğeni + Yorum/Öneri
  console.log('👗 24 kombin gönderisi, fotoğraflar, beğeniler ve yorumlar yükleniyor...');
  let postImageCursor = 0;
  let totalPostImages = 0;
  let totalComments = 0;
  let totalLikes = 0;

  for (const spec of SEED_POSTS) {
    const authorId = userIdsByKey[spec.authorKey];
    const postId = crypto.randomUUID();
    const createdAt = new Date(Date.now() - spec.hoursAgo * 60 * 60 * 1000).toISOString();

    const uploadedPaths = [];
    for (let pos = 0; pos < spec.photoCount; pos += 1) {
      const sourcePath = pools.posts[postImageCursor % pools.posts.length];
      postImageCursor += 1;
      const prepared = prepareJpegBuffer(sourcePath, 1600, 80);
      const storagePath = `${authorId}/${postId}/${pos}.jpg`;

      const { error: uploadErr } = await admin.storage
        .from('post-images')
        .upload(storagePath, prepared.buffer, {
          contentType: prepared.contentType,
          upsert: false,
          cacheControl: '3600',
        });

      if (uploadErr) {
        throw new Error(`Gönderi görseli yüklenemedi (${storagePath}): ${uploadErr.message}`);
      }
      uploadedPaths.push(storagePath);
    }

    const { error: postErr } = await admin.from('posts').insert({
      id: postId,
      author_id: authorId,
      type: spec.type,
      caption: spec.caption,
      question: spec.question,
      created_at: createdAt,
    });
    if (postErr) throw new Error(`Gönderi eklenemedi: ${postErr.message}`);

    const { error: imgRowErr } = await admin.from('post_images').insert(
      uploadedPaths.map((storagePath, position) => ({
        post_id: postId,
        path: storagePath,
        position,
      })),
    );
    if (imgRowErr) throw new Error(`post_images eklenemedi: ${imgRowErr.message}`);
    totalPostImages += uploadedPaths.length;

    if (spec.likedBy.length > 0) {
      const { error: likeErr } = await admin.from('post_likes').insert(
        spec.likedBy.map((likerKey) => ({
          post_id: postId,
          user_id: userIdsByKey[likerKey],
        })),
      );
      if (likeErr) throw new Error(`Beğeniler eklenemedi: ${likeErr.message}`);
      totalLikes += spec.likedBy.length;
    }

    for (let cIdx = 0; cIdx < spec.comments.length; cIdx += 1) {
      const comment = spec.comments[cIdx];
      const commentTime = new Date(
        Math.min(Date.now() - 60_000, new Date(createdAt).getTime() + (cIdx + 1) * 25 * 60 * 1000),
      ).toISOString();

      const { error: commentErr } = await admin.from('comments').insert({
        post_id: postId,
        author_id: userIdsByKey[comment.authorKey],
        body: comment.text,
        is_suggestion: comment.isSuggestion,
        created_at: commentTime,
      });
      if (commentErr) throw new Error(`Yorum eklenemedi: ${commentErr.message}`);
      totalComments += 1;
    }
  }

  console.log(`✅ ${SEED_POSTS.length} gönderi, ${totalPostImages} fotoğraf, ${totalLikes} beğeni ve ${totalComments} yorum eklendi.`);

  // 4) 5 Aktif Story (<24 saat) + 2 Anket + Oylar
  console.log('✨ Aktif story’ler ve anketler yükleniyor...');
  let storyImageCursor = 0;

  for (const spec of SEED_STORIES) {
    const authorId = userIdsByKey[spec.authorKey];
    const storyId = crypto.randomUUID();
    const sourcePath = pools.stories[storyImageCursor % pools.stories.length];
    storyImageCursor += 1;

    const prepared = prepareJpegBuffer(sourcePath, 1600, 80);
    const storagePath = `${authorId}/${storyId}.jpg`;

    const { error: uploadErr } = await admin.storage
      .from('story-images')
      .upload(storagePath, prepared.buffer, {
        contentType: prepared.contentType,
        upsert: false,
        cacheControl: '3600',
      });
    if (uploadErr) throw new Error(`Story görseli yüklenemedi: ${uploadErr.message}`);

    const { error: storyErr } = await admin.from('stories').insert({
      id: storyId,
      author_id: authorId,
      image_path: storagePath,
      overlay_text: spec.overlayText,
    });
    if (storyErr) throw new Error(`Story eklenemedi: ${storyErr.message}`);

    // Göreli saati (son 1–8 saat) uygula (before insert trigger now() koyar, sonra update ile yayılır).
    const createdMs = Date.now() - spec.hoursAgo * 60 * 60 * 1000;
    const expiresMs = createdMs + 24 * 60 * 60 * 1000;
    await admin
      .from('stories')
      .update({
        created_at: new Date(createdMs).toISOString(),
        expires_at: new Date(expiresMs).toISOString(),
      })
      .eq('id', storyId);

    if (spec.poll) {
      // 2-4 seçenek constraint trigger'ı DEFERRABLE olduğu için tek işlemde (create_story_with_poll
      // yerine doğrudan admin SQL veya tek RPC) değilse ayrı HTTP çağrılarında trigger tetiklenebilir!
      // Bu yüzden önce kontrol: ayrı HTTP çağrısı ayrı transaction'dır!
      // Çözüm: story_polls + story_poll_options'ı tek transaction'da ekleyen helper RPC kullanırız!
      const { data: pollCreated, error: pollRpcErr } = await admin.rpc('seed_attach_poll_to_story', {
        p_story_id: storyId,
        p_question: spec.poll.question,
        p_options: spec.poll.options,
      });

      if (pollRpcErr || !Array.isArray(pollCreated) || pollCreated.length === 0) {
        throw new Error(
          `Anket eklenemedi (008_seed_poll_helper.sql çalıştırıldı mı?): ${pollRpcErr?.message || 'boş yanıt'}`,
        );
      }

      const pollId = pollCreated[0].poll_id;
      const optionIds = pollCreated[0].option_ids;

      for (const vote of spec.poll.votes) {
        const optionId = optionIds[vote.optionIndex];
        if (!optionId) continue;
        await admin.from('poll_votes').insert({
          poll_id: pollId,
          user_id: userIdsByKey[vote.voterKey],
          option_id: optionId,
        });
      }
    }
  }

  console.log(`✅ ${SEED_STORIES.length} aktif story (2 anketli) yüklendi.`);
  console.log('\n🎉 Tohum (seed) işlemi tamamlandı! Uygulamayı yenileyip Home, Explore, Story ve Profilleri inceleyebilirsin.');
}

runSeed().catch((err) => {
  console.error('\n❌ Seed hatası:', err instanceof Error ? err.message : err);
  process.exit(1);
});
