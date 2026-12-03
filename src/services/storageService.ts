import { Directory, File, Paths } from 'expo-file-system';

// ─────────────────────────────────────────────────────────────────────────────
// FOTOĞRAF SAKLAMA SERVİSİ (YEREL / DEMO)
// Seçilen görseller geçici önbellek dizininden uygulamanın kalıcı belge
// klasörüne (Paths.document/media) kopyalanır; böylece uygulama yeniden
// açıldığında fotoğraf kaybolmaz.
//
// TEK DEĞİŞİM NOKTASI: İleride bulut depolamaya (ör. Supabase Storage)
// geçildiğinde yalnızca bu dosya güncellenir. Adım 5'te gönderi fotoğrafları
// da aynı saveImage(uri) arayüzünü kullanacaktır.
// ─────────────────────────────────────────────────────────────────────────────
export interface StorageService {
  saveImage(uri: string): Promise<string>;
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

export const storageService: StorageService = {
  async saveImage(uri) {
    if (!uri) throw new Error('Geçersiz görsel adresi.');

    // Uzak URL'ler veya zaten kalıcı media dizininde olan dosyalar tekrar kopyalanmaz.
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
};
