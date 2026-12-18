import type { WeatherCondition } from '@/types/models';

export type QuizMood =
  | 'energetic'
  | 'calm'
  | 'confident'
  | 'tired'
  | 'romantic'
  | 'creative';

export type QuizOccasion =
  | 'work_school'
  | 'outing'
  | 'event'
  | 'home_quick'
  | 'active';

export type QuizStyle =
  | 'comfortable'
  | 'polished'
  | 'minimal'
  | 'bold';

export type QuizColorMood =
  | 'neutrals'
  | 'earth'
  | 'vibrant'
  | 'pastel'
  | 'monochrome';

export type QuizEffort = 'quick' | 'medium' | 'detailed';

export type QuizAnswers = {
  mood: QuizMood;
  occasion: QuizOccasion;
  style: QuizStyle;
  colorMood: QuizColorMood;
  effort: QuizEffort;
};

export type WeatherInputSource = 'live' | 'default-location' | 'manual';

export type ManualTempPreset = 'hot' | 'mild' | 'cool' | 'cold';

export type WeatherInput = {
  city?: string;
  temperatureC: number;
  condition: WeatherCondition;
  isDay: boolean;
  source: WeatherInputSource;
  manualLabel?: string; // Örn. "Serin · Yağmurlu"
};

export type OutfitPieceLayer = 'top' | 'bottom' | 'outer' | 'shoes' | 'accessory';

export type OutfitPiece = {
  layer: OutfitPieceLayer;
  label: string;
};

export type PaletteSwatch = {
  name: string;
  hex: string;
};

export type OutfitTemplate = {
  id: string;
  name: string;
  summary: string;
  moods: QuizMood[];
  occasions: QuizOccasion[];
  styles: QuizStyle[];
  colorMoods: QuizColorMood[];
  efforts: QuizEffort[];
  minTempC: number;
  maxTempC: number;
  rainFriendly: boolean;
  pieces: OutfitPiece[];
  palette: PaletteSwatch[];
  inspirationKeywords: string[]; // Türkçe parça/renk anahtar kelimeleri
};

export type OutfitRole = 'best_match' | 'alternative' | 'bold_choice';

export type OutfitRecommendation = {
  id: string;
  templateId: string;
  role: OutfitRole;
  roleLabel: string;
  name: string;
  summary: string;
  moodTag: string;
  pieces: OutfitPiece[];
  palette: PaletteSwatch[];
  weatherNote: string;
  whyItFits: string;
  inspirationQuery: string;
};

export type QuizHistoryEntry = {
  id: string;
  createdAt: string;
  answers: QuizAnswers;
  weatherSummary: string;
  weather: WeatherInput;
  outfitNames: string[];
  recommendations: OutfitRecommendation[];
  pageOffset: number;
};
