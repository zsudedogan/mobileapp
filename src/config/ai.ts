// ─────────────────────────────────────────────────────────────────────────────
// AI STYLIST PROVIDER YAPILANDIRMASI
// Şu an varsayılan olarak ücretsiz 'demo' modu aktiftir.
// Gerçek AI (Supabase Edge Function `stylist`) altyapısı hazırdır; ileride
// secret'lar ve Edge Function dağıtılınca burayı 'remote' yapmak yeterlidir.
//
// GÜVENLİK: Yapay zekâ API anahtarı burada veya .env'de yer almaz; yalnızca
// Supabase Edge Function secrets (AI_API_KEY) içinde tutulur.
// ─────────────────────────────────────────────────────────────────────────────
export type StylistProviderMode = 'demo' | 'remote';

export const ACTIVE_STYLIST_PROVIDER: StylistProviderMode = 'demo';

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
