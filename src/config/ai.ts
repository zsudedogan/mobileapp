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

export const STYLIST_WEATHER_PROMPT = 'Bugünkü hava durumuna göre ne giysem?';

export const STYLIST_SAMPLE_QUESTIONS = [
  STYLIST_WEATHER_PROMPT,
  'Siyah blazer ile günlük ve şık kombin öner',
  'Bu yeşil çantayı nasıl kombinleyebilirim?',
  'Krem ve kahverengi tonları uyumlu mu?',
  'Akşam yemeği için sade bir kombin fikri ver',
  'Bu kombine hangi ayakkabı gider?',
] as const;

export const STYLIST_PHOTO_SAMPLE_QUESTIONS = [
  'Bu kombine ne eklemeliyim?',
  'Bu renkler uyumlu mu?',
  'Bu kombine hangi ayakkabı gider?',
  'Akşam için nasıl şıklaştırabilirim?',
] as const;
