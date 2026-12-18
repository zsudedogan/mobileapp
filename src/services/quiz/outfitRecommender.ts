import {
  buildInspirationQuery,
  COLOR_MOOD_LABELS,
  getOutfitTemplates,
  MOOD_LABELS,
  OCCASION_LABELS,
  STYLE_LABELS,
} from '@/services/quiz/outfitCatalog';
import { adaptToWeather } from '@/services/quiz/weatherAdapter';
import type {
  OutfitRecommendation,
  OutfitRole,
  OutfitTemplate,
  QuizAnswers,
  QuizOccasion,
  WeatherInput,
} from '@/types/quiz';

// ─────────────────────────────────────────────────────────────────────────────
// KOMBİN ÖNERİ MOTORU (KURAL TABANLI ÇEKİRDEK)
// Arayüz ileride gerçek yapay zekâ sağlayıcısıyla değiştirilebilecek şekilde
// soyutlanmıştır. Aynı cevaplar + aynı hava durumu her zaman aynı 3 kombini
// üretir (deterministik).
// ─────────────────────────────────────────────────────────────────────────────

export type RecommendOptions = {
  pageOffset?: number;
};

export interface OutfitRecommender {
  recommend(
    answers: QuizAnswers,
    weather: WeatherInput,
    options?: RecommendOptions,
  ): Promise<OutfitRecommendation[]>;
}

const ROLE_LABELS: Record<OutfitRole, string> = {
  best_match: 'En uygun',
  alternative: 'Alternatif',
  bold_choice: 'Cesur seçim',
};

// Uyumsuz ortam çiftleri (ör. spor günü için gece davet şablonu elenir)
const INCOMPATIBLE_OCCASIONS: Partial<Record<QuizOccasion, QuizOccasion[]>> = {
  active: ['event'],
  event: ['active', 'home_quick'],
  home_quick: ['event'],
};

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function isHardExcluded(template: OutfitTemplate, answers: QuizAnswers): boolean {
  const blocked = INCOMPATIBLE_OCCASIONS[answers.occasion] ?? [];
  if (
    blocked.length > 0 &&
    !template.occasions.includes(answers.occasion) &&
    template.occasions.every((o) => blocked.includes(o))
  ) {
    return true;
  }
  return false;
}

// Ağırlıklar: ortam (34) ve tarz (30) > ruh hali (18) ve renk havası (18) > efor (10)
function scoreTemplate(template: OutfitTemplate, answers: QuizAnswers, weather: WeatherInput): number {
  let score = 0;

  if (template.occasions.includes(answers.occasion)) {
    score += 34;
    if (template.occasions[0] === answers.occasion) score += 6;
  } else {
    score -= 10;
  }

  if (template.styles.includes(answers.style)) {
    score += 30;
    if (template.styles[0] === answers.style) score += 5;
  }

  if (template.moods.includes(answers.mood)) {
    score += 18;
  }

  if (template.colorMoods.includes(answers.colorMood)) {
    score += 18;
    if (template.colorMoods[0] === answers.colorMood) score += 4;
  }

  if (template.efforts.includes(answers.effort)) {
    score += 10;
  }

  // Sıcaklık uyumu (çok uzak sıcaklıktaki şablonlara hafif ceza)
  if (weather.temperatureC >= template.minTempC && weather.temperatureC <= template.maxTempC) {
    score += 8;
  } else {
    const dist =
      weather.temperatureC < template.minTempC
        ? template.minTempC - weather.temperatureC
        : weather.temperatureC - template.maxTempC;
    score -= Math.min(14, dist * 1.1);
  }

  // Yağışta yağmur dostu şablonlara küçük öncelik
  if ((weather.condition === 'rain' || weather.condition === 'storm') && template.rainFriendly) {
    score += 6;
  }

  return score;
}

function buildWhyItFits(
  template: OutfitTemplate,
  answers: QuizAnswers,
  role: OutfitRole,
  variantIndex: number,
): string {
  const mood = MOOD_LABELS[answers.mood].toLocaleLowerCase('tr-TR');
  const occasion = OCCASION_LABELS[answers.occasion].toLocaleLowerCase('tr-TR');
  const style = STYLE_LABELS[answers.style].toLocaleLowerCase('tr-TR');
  const colorMood = COLOR_MOOD_LABELS[answers.colorMood].toLocaleLowerCase('tr-TR');

  const bestVariants = [
    `${MOOD_LABELS[answers.mood]} hissettiğin ve ${style} bir çizgi aradığın ${occasion} günü için ${colorMood} ekseninde tam isabet bir denge kuruyor.`,
    `${OCCASION_LABELS[answers.occasion]} planını ${mood} enerjinle buluşturuyor; ${colorMood} paleti sayesinde zahmetsizce bütün görünüyor.`,
    `Bugünkü ${mood} ruh haline ve ${style} tercihine doğrudan karşılık veren, gün boyu seni yormayacak net bir silüet.`,
  ];

  const altVariants = [
    `Aynı ${occasion} planına farklı bir doku ve oran getirerek ${mood} modunu taze tutan güçlü bir alternatif.`,
    `${MOOD_LABELS[answers.mood]} enerjini korurken çizgini hafifçe değiştiriyor; elindeki temel parçalarla kolayca kurabilirsin.`,
    `${STYLE_LABELS[answers.style]} beklentini farklı bir renk ve katman dengesiyle yorumlayan ikinci güçlü seçenek.`,
  ];

  const boldVariants = [
    `Alışılmışın biraz dışına çıkmak istersen ${occasion} gününde ${template.name.toLocaleLowerCase('tr-TR')} çizgisiyle daha dikkat çekici bir karakter katar.`,
    `Bugünkü ${mood} ruh halini daha iddialı bir palet ve kontrastla öne çıkarmak için seçilmiş sürpriz öneri.`,
    `Konfor alanını bozmadan görünümüne karakter eklemek istediğinde deneyebileceğin özgün bir ihtimal.`,
  ];

  const pool =
    role === 'best_match' ? bestVariants : role === 'alternative' ? altVariants : boldVariants;

  return pool[variantIndex % pool.length];
}

type ScoredCandidate = {
  template: OutfitTemplate;
  score: number;
  tie: number;
};

function pickThreeDiverse(candidates: ScoredCandidate[]): { template: OutfitTemplate; role: OutfitRole }[] {
  if (candidates.length === 0) return [];

  const chosen: { template: OutfitTemplate; role: OutfitRole }[] = [];
  const usedIds = new Set<string>();

  // 1. En uygun: en yüksek puanlı aday
  const first = candidates[0];
  chosen.push({ template: first.template, role: 'best_match' });
  usedIds.add(first.template.id);

  // 2. Alternatif: ilk sonuçtan farklı ana tarz VEYA farklı renk havası
  const second =
    candidates.find(
      (c) =>
        !usedIds.has(c.template.id) &&
        (c.template.styles[0] !== first.template.styles[0] ||
          c.template.colorMoods[0] !== first.template.colorMoods[0]),
    ) ?? candidates.find((c) => !usedIds.has(c.template.id));

  if (second) {
    chosen.push({ template: second.template, role: 'alternative' });
    usedIds.add(second.template.id);
  }

  // 3. Cesur seçim / farklı ihtimal: mümkünse bold veya önceki ikisinden farklı palet+tarz
  const usedPrimaryColors = new Set(chosen.map((c) => c.template.colorMoods[0]));
  const usedPrimaryStyles = new Set(chosen.map((c) => c.template.styles[0]));

  const third =
    candidates.find(
      (c) =>
        !usedIds.has(c.template.id) &&
        (c.template.styles.includes('bold') || !usedPrimaryColors.has(c.template.colorMoods[0])) &&
        !usedPrimaryStyles.has(c.template.styles[0]),
    ) ??
    candidates.find(
      (c) => !usedIds.has(c.template.id) && !usedPrimaryColors.has(c.template.colorMoods[0]),
    ) ??
    candidates.find((c) => !usedIds.has(c.template.id));

  if (third) {
    chosen.push({ template: third.template, role: 'bold_choice' });
    usedIds.add(third.template.id);
  }

  return chosen;
}

export class RuleBasedOutfitRecommender implements OutfitRecommender {
  async recommend(
    answers: QuizAnswers,
    weather: WeatherInput,
    options?: RecommendOptions,
  ): Promise<OutfitRecommendation[]> {
    const templates = getOutfitTemplates();
    const answerSignature = `${answers.mood}|${answers.occasion}|${answers.style}|${answers.colorMood}|${answers.effort}|${weather.temperatureC}|${weather.condition}`;

    let eligible = templates.filter((t) => !isHardExcluded(t, answers));
    if (eligible.length < 3) {
      eligible = [...templates];
    }

    const scored: ScoredCandidate[] = eligible.map((template) => ({
      template,
      score: scoreTemplate(template, answers, weather),
      tie: stableHash(`${answerSignature}|${template.id}`),
    }));

    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.tie - b.tie;
    });

    // "Başka kombinler göster" için en iyi ilk 12 aday içinde deterministik kaydırma
    const topPool = scored.slice(0, Math.min(12, scored.length));
    const offset = options?.pageOffset ?? 0;
    const shift = topPool.length > 3 ? (offset * 3) % topPool.length : 0;
    const rotatedPool = [...topPool.slice(shift), ...topPool.slice(0, shift)];

    const selected = pickThreeDiverse(rotatedPool);
    const moodTag = MOOD_LABELS[answers.mood];

    return selected.map(({ template, role }, index) => {
      const adapted = adaptToWeather(template, weather);
      const variantIndex = stableHash(`${answerSignature}|${role}|${offset}`) + index;

      return {
        id: `rec_${template.id}_p${offset}`,
        templateId: template.id,
        role,
        roleLabel: ROLE_LABELS[role],
        name: template.name,
        summary: template.summary,
        moodTag,
        pieces: adapted.pieces,
        palette: template.palette,
        weatherNote: adapted.weatherNote,
        whyItFits: buildWhyItFits(template, answers, role, variantIndex),
        inspirationQuery: buildInspirationQuery(template, adapted.pieces),
      };
    });
  }
}

export const outfitRecommender: OutfitRecommender = new RuleBasedOutfitRecommender();
