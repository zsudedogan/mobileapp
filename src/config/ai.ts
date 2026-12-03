// ─────────────────────────────────────────────────────────────────────────────
// AI STYLIST PROVIDER YAPILANDIRMASI
// Aktif provider tek bir yerden seçilir. Şimdilik yalnızca 'demo' aktiftir.
// Gerçek AI bağlantısı eklendiğinde API anahtarı asla bu uygulamaya konmaz;
// çağrılar sunucu katmanı (ör. Supabase Edge Function) üzerinden yapılır.
// ─────────────────────────────────────────────────────────────────────────────
export type StylistProviderMode = 'demo' | 'ai';

export const ACTIVE_STYLIST_PROVIDER: StylistProviderMode = 'demo';

export const STYLIST_SAMPLE_QUESTIONS = [
  'Bu yeşil çantayı nasıl kombinleyebilirim?',
  'Bu kazağın altına ne giyebilirim?',
  'Bu kombine hangi ayakkabı gider?',
  'Bu kombine hangi aksesuarları eklemeliyim?',
  'Bu renkler birbiriyle uyumlu mu?',
  'Bugünkü hava durumuna göre nasıl giyinmeliyim?',
] as const;
