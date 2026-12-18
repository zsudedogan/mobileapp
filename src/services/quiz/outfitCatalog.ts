import { OUTFIT_TEMPLATES } from '@/data/outfits';
import type {
  ManualTempPreset,
  OutfitPiece,
  OutfitTemplate,
  QuizAnswers,
  QuizColorMood,
  QuizEffort,
  QuizMood,
  QuizOccasion,
  QuizStyle,
  WeatherInput,
} from '@/types/quiz';

export type QuizQuestionId = keyof QuizAnswers;

export type QuizOption<T extends string = string> = {
  value: T;
  label: string;
  hint?: string;
};

export type QuizQuestionDefinition<K extends QuizQuestionId = QuizQuestionId> = {
  id: K;
  stepNumber: number;
  title: string;
  subtitle: string;
  options: QuizOption<QuizAnswers[K]>[];
};

export const MOOD_LABELS: Record<QuizMood, string> = {
  energetic: 'Enerjik',
  calm: 'Sakin',
  confident: 'Özgüvenli',
  tired: 'Yorgun',
  romantic: 'Romantik',
  creative: 'Yaratıcı',
};

export const OCCASION_LABELS: Record<QuizOccasion, string> = {
  work_school: 'Okul veya iş',
  outing: 'Gezme ve buluşma',
  event: 'Özel bir davet',
  home_quick: 'Evde veya kısa bir çıkış',
  active: 'Spor ve hareketli bir gün',
};

export const STYLE_LABELS: Record<QuizStyle, string> = {
  comfortable: 'Rahat ve rahat edilir',
  polished: 'Şık ve toplu',
  minimal: 'Sade ve minimal',
  bold: 'Cesur ve dikkat çekici',
};

export const COLOR_MOOD_LABELS: Record<QuizColorMood, string> = {
  neutrals: 'Nötrler',
  earth: 'Toprak tonları',
  vibrant: 'Canlı renkler',
  pastel: 'Pastel tonlar',
  monochrome: 'Siyah-beyaz ve monokrom',
};

export const EFFORT_LABELS: Record<QuizEffort, string> = {
  quick: 'Hızlıca hazırlanayım',
  medium: 'Orta',
  detailed: 'Detaylara vakit ayırabilirim',
};

export const QUIZ_QUESTIONS: [
  QuizQuestionDefinition<'mood'>,
  QuizQuestionDefinition<'occasion'>,
  QuizQuestionDefinition<'style'>,
  QuizQuestionDefinition<'colorMood'>,
  QuizQuestionDefinition<'effort'>,
] = [
  {
    id: 'mood',
    stepNumber: 1,
    title: 'Bugün nasıl hissediyorsun?',
    subtitle: 'Ruh haline en yakın olanı seç.',
    options: [
      { value: 'energetic', label: 'Enerjik' },
      { value: 'calm', label: 'Sakin' },
      { value: 'confident', label: 'Özgüvenli' },
      { value: 'tired', label: 'Yorgun' },
      { value: 'romantic', label: 'Romantik' },
      { value: 'creative', label: 'Yaratıcı' },
    ],
  },
  {
    id: 'occasion',
    stepNumber: 2,
    title: 'Bugün nereye gidiyorsun / neler yapacaksın?',
    subtitle: 'Günün ana planına göre parçaları dengeleyelim.',
    options: [
      { value: 'work_school', label: 'Okul veya iş' },
      { value: 'outing', label: 'Gezme ve buluşma' },
      { value: 'event', label: 'Özel bir davet' },
      { value: 'home_quick', label: 'Evde veya kısa bir çıkış' },
      { value: 'active', label: 'Spor ve hareketli bir gün' },
    ],
  },
  {
    id: 'style',
    stepNumber: 3,
    title: 'Nasıl giyinmek istiyorsun?',
    subtitle: 'Üzerinde en iyi hissedeceğin çizgiyi seç.',
    options: [
      { value: 'comfortable', label: 'Rahat ve rahat edilir' },
      { value: 'polished', label: 'Şık ve toplu' },
      { value: 'minimal', label: 'Sade ve minimal' },
      { value: 'bold', label: 'Cesur ve dikkat çekici' },
    ],
  },
  {
    id: 'colorMood',
    stepNumber: 4,
    title: 'Hangi renk havasındasın?',
    subtitle: 'Bugünün paletini belirleyelim.',
    options: [
      { value: 'neutrals', label: 'Nötrler', hint: 'bej, krem, beyaz, siyah' },
      { value: 'earth', label: 'Toprak tonları', hint: 'kahve, haki, terracotta' },
      { value: 'vibrant', label: 'Canlı renkler' },
      { value: 'pastel', label: 'Pastel tonlar' },
      { value: 'monochrome', label: 'Siyah-beyaz ve monokrom' },
    ],
  },
  {
    id: 'effort',
    stepNumber: 5,
    title: 'Bugün ne kadar efor harcamak istersin?',
    subtitle: 'Hazırlanma sürene göre kombin karmaşıklığını ayarlayalım.',
    options: [
      { value: 'quick', label: 'Hızlıca hazırlanayım' },
      { value: 'medium', label: 'Orta' },
      { value: 'detailed', label: 'Detaylara vakit ayırabilirim' },
    ],
  },
];

export const MANUAL_TEMP_PRESETS: {
  id: ManualTempPreset;
  label: string;
  rangeHint: string;
  temperatureC: number;
}[] = [
  { id: 'hot', label: 'Sıcak', rangeHint: '25°C+', temperatureC: 27 },
  { id: 'mild', label: 'Ilık', rangeHint: '19–24°C', temperatureC: 21 },
  { id: 'cool', label: 'Serin', rangeHint: '13–18°C', temperatureC: 15 },
  { id: 'cold', label: 'Soğuk', rangeHint: '≤12°C', temperatureC: 7 },
];

export function buildManualWeatherInput(presetId: ManualTempPreset, isRainy: boolean): WeatherInput {
  const preset = MANUAL_TEMP_PRESETS.find((p) => p.id === presetId) ?? MANUAL_TEMP_PRESETS[2];
  return {
    temperatureC: preset.temperatureC,
    condition: isRainy ? 'rain' : 'partly_cloudy',
    isDay: true,
    source: 'manual',
    manualLabel: `${preset.label}${isRainy ? ' · Yağmurlu' : ''}`,
  };
}

// İleride İngilizce stok görsel API'sine geçilirse kullanılabilecek küçük eşleme sözlüğü.
// Mevcut Stilo CuratedInspirationProvider Türkçe anahtar kelimelerle çalıştığı için
// temel sorgu Türkçe kalır.
export const TR_TO_EN_FASHION_TERMS: Record<string, string> = {
  bej: 'beige',
  krem: 'cream',
  siyah: 'black',
  beyaz: 'white',
  kahverengi: 'brown',
  yeşil: 'olive green',
  bordo: 'burgundy',
  gri: 'grey',
  mavi: 'denim blue',
  pembe: 'pastel pink',
  mor: 'lilac',
  blazer: 'blazer',
  trençkot: 'trench coat',
  palto: 'wool coat',
  kazak: 'knit sweater',
  gömlek: 'shirt',
  pantolon: 'trousers',
  etek: 'midi skirt',
  çanta: 'bag',
  loafer: 'loafers',
  bot: 'boots',
  ceket: 'jacket',
};

export function getOutfitTemplates(): readonly OutfitTemplate[] {
  return OUTFIT_TEMPLATES;
}

export function buildInspirationQuery(template: OutfitTemplate, adaptedPieces: OutfitPiece[]): string {
  const tokens = new Set<string>(template.inspirationKeywords);
  for (const piece of adaptedPieces.slice(0, 3)) {
    const lower = piece.label.toLocaleLowerCase('tr-TR');
    for (const key of Object.keys(TR_TO_EN_FASHION_TERMS)) {
      if (lower.includes(key)) {
        tokens.add(key);
      }
    }
  }
  return Array.from(tokens).slice(0, 5).join(' ');
}
