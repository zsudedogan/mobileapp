import { Directory, File, Paths } from 'expo-file-system';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { prepareJpegForUpload } from '@/utils/imageUpload';

// ─────────────────────────────────────────────────────────────────────────────
// FOTOĞRAF DEPOLAMA SERVİSİ (Supabase Storage)
// - Adım 10b: `avatars` bucket'ı (herkese okuma, yazma yalnızca `{uid}/` altına,
//   uzun kenar ≤1024 JPEG, ArrayBuffer ile güvenilir yükleme).
// - Adım 10c'de gönderi fotoğrafları için özel `post-images` bucket'ı eklenecek;
//   o zamana kadar mevcut `saveImage(uri)` yerel yardımcısı korunur.
// ─────────────────────────────────────────────────────────────────────────────

export const AVATARS_BUCKET = 'avatars';
const MAX_AVATAR_DIMENSION = 1024;
const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB

export type UploadedAvatar = {
  path: string;
  publicUrl: string;
};

export interface StorageService {
  saveImage(uri: string): Promise<string>;
  uploadAvatar(userId: string, localUri: string): Promise<UploadedAvatar>;
  getAvatarPublicUrl(avatarPath: string | null | undefined): string | undefined;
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
  // Adım 10c'de gönderiler Supabase `post-images` bucket'ına geçene kadar korunur.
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

    if (prepared.byteLength > MAX_AVATAR_BYTES) {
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
};
