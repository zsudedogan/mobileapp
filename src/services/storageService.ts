import { Directory, File, Paths } from 'expo-file-system';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { prepareJpegForUpload } from '@/utils/imageUpload';

// ─────────────────────────────────────────────────────────────────────────────
// FOTOĞRAF DEPOLAMA SERVİSİ (Supabase Storage)
// - `avatars` bucket (herkese okuma, yazma yalnızca `{uid}/` altına, ≤1024 JPEG)
// - `post-images` bucket (ÖZEL / private, yol: `{author_id}/{post_id}/{n}.jpg`,
//   okuma `can_view_user_content` RLS ile, kısa ömürlü toplu imzalı URL'ler
//   + bellek içi önbellek, uzun kenar ≤1600 JPEG ~0.8)
//
// EXIF / KONUM META VERİSİ NOTU:
// expo-image-manipulator görüntüyü yeni bir JPEG olarak yeniden kodladığı için
// çoğu iOS/Android cihazda konum (GPS) dahil EXIF verisi taşınmaz; ancak her
// işletim sistemi sürümünde %100 sıyrıldığı garanti edilemez. Üretim öncesi
// sunucu/pipeline tarafında ek EXIF doğrulaması önerilir.
// ─────────────────────────────────────────────────────────────────────────────

export const AVATARS_BUCKET = 'avatars';
export const POST_IMAGES_BUCKET = 'post-images';

const MAX_AVATAR_DIMENSION = 1024;
const MAX_POST_IMAGE_DIMENSION = 1600;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const SIGNED_URL_TTL_SECONDS = 1800; // 30 dakika
const SIGNED_URL_REFRESH_BUFFER_MS = 2 * 60 * 1000; // bitimine 2 dk kala yenile

type CachedSignedUrl = {
  url: string;
  expiresAtMs: number;
};

const signedUrlCache = new Map<string, CachedSignedUrl>();

export type UploadedAvatar = {
  path: string;
  publicUrl: string;
};

export interface StorageService {
  saveImage(uri: string): Promise<string>;
  uploadAvatar(userId: string, localUri: string): Promise<UploadedAvatar>;
  getAvatarPublicUrl(avatarPath: string | null | undefined): string | undefined;
  uploadPostImages(authorId: string, postId: string, localUris: string[]): Promise<string[]>;
  deletePostImages(paths: string[]): Promise<void>;
  getSignedPostImageUrls(paths: string[]): Promise<Record<string, string>>;
  clearSignedUrlCache(): void;
}

function extractExtension(uri: string): string {
  const clean = uri.split('?')[0] ?? '';
  const match = clean.match(/\.([a-zA-Z0-9]{2,5})$/);
  const ext = match?.[1]?.toLowerCase();
  if (ext && ['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(ext)) {
    return ext === 'jpeg' ? 'jpg' : ext;
  }
  return 'jpg';
}

export function getAvatarPublicUrl(avatarPath: string | null | undefined): string | undefined {
  if (!avatarPath) return undefined;
  if (/^https?:\/\//i.test(avatarPath)) return avatarPath;
  if (!isSupabaseConfigured) return undefined;

  const { data } = supabase.storage.from(AVATARS_BUCKET).getPublicUrl(avatarPath);
  return data.publicUrl || undefined;
}

export const storageService: StorageService = {
  // Story'ler Adım 11'de Supabase'e taşınana kadar yerel kopyalama yardımcısı korunur.
  async saveImage(uri) {
    if (!uri) throw new Error('Geçersiz görsel adresi.');
    if (/^https?:\/\//i.test(uri)) return uri;

    const mediaDir = new Directory(Paths.document, 'media');
    if (uri.startsWith(mediaDir.uri)) return uri;

    if (!mediaDir.exists) {
      mediaDir.create({ intermediates: true, idempotent: true });
    }

    const ext = extractExtension(uri);
    const filename = `img_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const source = new File(uri);
    const destination = new File(mediaDir, filename);

    await source.copy(destination);
    return destination.uri;
  },

  async uploadAvatar(userId, localUri) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase ayarları eksik.');
    }

    const prepared = await prepareJpegForUpload(localUri, {
      maxDimension: MAX_AVATAR_DIMENSION,
      compress: 0.82,
    });

    if (prepared.byteLength > MAX_IMAGE_BYTES) {
      throw new Error('Profil fotoğrafı 5 MB sınırını aşıyor. Daha küçük bir fotoğraf dene.');
    }

    const path = `${userId}/avatar_${Date.now().toString(36)}.jpg`;
    const { error } = await supabase.storage.from(AVATARS_BUCKET).upload(path, prepared.arrayBuffer, {
      contentType: prepared.contentType,
      upsert: true,
      cacheControl: '3600',
    });

    if (error) {
      throw new Error('Profil fotoğrafı yüklenemedi. İnternet bağlantını kontrol edip tekrar dene.');
    }

    const publicUrl = getAvatarPublicUrl(path);
    if (!publicUrl) {
      throw new Error('Profil fotoğrafı adresi alınamadı.');
    }

    return { path, publicUrl };
  },

  getAvatarPublicUrl,

  async uploadPostImages(authorId, postId, localUris) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase ayarları eksik.');
    }

    const uploadedPaths: string[] = [];

    try {
      for (let i = 0; i < localUris.length; i += 1) {
        const prepared = await prepareJpegForUpload(localUris[i], {
          maxDimension: MAX_POST_IMAGE_DIMENSION,
          compress: 0.8,
        });

        if (prepared.byteLength > MAX_IMAGE_BYTES) {
          throw new Error('Bir fotoğraf 5 MB sınırını aşıyor. Daha küçük bir fotoğraf seç.');
        }

        const path = `${authorId}/${postId}/${i}.jpg`;
        const { error } = await supabase.storage
          .from(POST_IMAGES_BUCKET)
          .upload(path, prepared.arrayBuffer, {
            contentType: prepared.contentType,
            upsert: false,
            cacheControl: '3600',
          });

        if (error) {
          throw new Error('Fotoğraflar yüklenemedi. İnternet bağlantını kontrol edip tekrar dene.');
        }

        uploadedPaths.push(path);
      }

      return uploadedPaths;
    } catch (err) {
      // Hata olursa yarım kalan yüklemeleri temizle.
      if (uploadedPaths.length > 0) {
        await this.deletePostImages(uploadedPaths);
      }
      throw err;
    }
  },

  async deletePostImages(paths) {
    if (!isSupabaseConfigured || paths.length === 0) return;
    try {
      await supabase.storage.from(POST_IMAGES_BUCKET).remove(paths);
      for (const p of paths) signedUrlCache.delete(p);
    } catch {
      // Temizlik hatası ana kullanıcı hatasını maskelememeli.
    }
  },

  async getSignedPostImageUrls(paths) {
    const result: Record<string, string> = {};
    if (!isSupabaseConfigured || paths.length === 0) return result;

    const now = Date.now();
    const missing: string[] = [];

    for (const path of Array.from(new Set(paths.filter(Boolean)))) {
      if (/^https?:\/\//i.test(path)) {
        result[path] = path;
        continue;
      }
      const cached = signedUrlCache.get(path);
      if (cached && cached.expiresAtMs - SIGNED_URL_REFRESH_BUFFER_MS > now) {
        result[path] = cached.url;
      } else {
        missing.push(path);
      }
    }

    if (missing.length > 0) {
      const { data, error } = await supabase.storage
        .from(POST_IMAGES_BUCKET)
        .createSignedUrls(missing, SIGNED_URL_TTL_SECONDS);

      if (!error && Array.isArray(data)) {
        const expiresAtMs = now + SIGNED_URL_TTL_SECONDS * 1000;
        for (const item of data) {
          if (item.path && item.signedUrl) {
            signedUrlCache.set(item.path, { url: item.signedUrl, expiresAtMs });
            result[item.path] = item.signedUrl;
          }
        }
      }
    }

    return result;
  },

  clearSignedUrlCache() {
    signedUrlCache.clear();
  },
};
