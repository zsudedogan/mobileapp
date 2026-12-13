// ─────────────────────────────────────────────────────────────────────────────
// AI STYLIST PROVIDER YAPILANDIRMASI
// Varsayılan sağlayıcı 'remote' (Supabase Edge Function -> AI sağlayıcısı).
// 'demo' seçeneği geliştirme ve çevrimdışı kullanım için korunur; uzak çağrı
// başarısız olursa ASLA sessizce demoya düşülmez, kullanıcıya seçenek sunulur.
//
// GÜVENLİK: Yapay zekâ API anahtarı burada veya .env'de yer almaz; yalnızca
// Supabase Edge Function secrets (AI_API_KEY) içinde tutulur.
// ─────────────────────────────────────────────────────────────────────────────
export type StylistProviderMode = 'demo' | 'remote';

export const ACTIVE_STYLIST_PROVIDER: StylistProviderMode = 'remote';

export const STYLIST_SAMPLE_QUESTIONS = [
  'Bu kombine ne eklemeliyim?',
  'Bu renkler uyumlu mu?',
  'Bu yeşil çantayı nasıl kombinleyebilirim?',
  'Bu kazağın altına ne giyebilirim?',
  'Bu kombine hangi ayakkabı gider?',
  'Bugünkü hava durumuna göre nasıl giyinmeliyim?',
] as const;

export const STYLIST_PHOTO_SAMPLE_QUESTIONS = [
  'Bu kombine ne eklemeliyim?',
  'Bu renkler uyumlu mu?',
  'Bu kombine hangi ayakkabı gider?',
] as const;
