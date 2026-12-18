// ─────────────────────────────────────────────────────────────────────────────
// KURAL TABANLI SORU → İLHAM BAŞLIĞI VE ANAHTAR KELİME ÇIKARIMI
// Türkçe renk, parça ve doku sözlükleriyle gönderi metninden anlamlı ilham
// başlıkları ve eşleştirme anahtar kelimeleri üretir.
// ─────────────────────────────────────────────────────────────────────────────

export const FIXED_INSPIRATION_TOPICS = [
  'Minimalist kombinler',
  'Günlük kombin fikirleri',
  'Renk uyumu önerileri',
] as const;

type KeywordEntry = {
  label: string;
  patterns: string[];
};

const COLOR_DICTIONARY: KeywordEntry[] = [
  { label: 'Yeşil', patterns: ['yeşil', 'yesil', 'zeytin', 'haki', 'zümrüt', 'zumrut'] },
  { label: 'Siyah', patterns: ['siyah', 'antrasit'] },
  { label: 'Bej', patterns: ['bej', 'devetüyü', 'devetuyu', 'kum rengi', 'camel', 'taş rengi', 'tas rengi'] },
  { label: 'Krem', patterns: ['krem', 'ekru', 'kırık beyaz', 'kirik beyaz'] },
  { label: 'Kahverengi', patterns: ['kahverengi', 'kahve', 'çikolata', 'cikolata', 'taba', 'karamel', 'toprak'] },
  { label: 'Mavi', patterns: ['mavi', 'kot', 'denim', 'indigo'] },
  { label: 'Lacivert', patterns: ['lacivert'] },
  { label: 'Beyaz', patterns: ['beyaz'] },
  { label: 'Gri', patterns: ['gri', 'füme', 'fume'] },
  { label: 'Bordo', patterns: ['bordo', 'kırmızı', 'kirmizi'] },
  { label: 'Pembe', patterns: ['pembe', 'gül kurusu', 'pudra'] },
  { label: 'Sarı', patterns: ['sarı', 'sari', 'hardal'] },
  { label: 'Mor', patterns: ['mor', 'lila', 'mürdüm', 'murdum'] },
  { label: 'Turuncu', patterns: ['turuncu', 'kiremit'] },
];

const ITEM_DICTIONARY: KeywordEntry[] = [
  { label: 'çanta', patterns: ['çanta', 'canta', 'clutch', 'tote', 'süet çanta', 'omuz çanta'] },
  { label: 'kazak', patterns: ['kazak', 'kazağ', 'kazag', 'triko', 'boğazlı', 'bogazli', 'süveter', 'suveter', 'kaşmir'] },
  { label: 'gömlek', patterns: ['gömlek', 'gomlek', 'gömleğ', 'gomleg', 'poplin'] },
  { label: 'bluz', patterns: ['bluz', 'atlet', 'tişört', 'tisort'] },
  { label: 'pantolon', patterns: ['pantolon', 'jean', 'chino', 'keten pantolon'] },
  { label: 'ceket', patterns: ['ceket', 'blazer', 'kaşe', 'kase', 'bomber', 'kadife'] },
  { label: 'palto', patterns: ['palto', 'kaban', 'parka'] },
  { label: 'trençkot', patterns: ['trençkot', 'trenckot'] },
  { label: 'elbise', patterns: ['elbise'] },
  { label: 'etek', patterns: ['etek', 'eteğ', 'eteg', 'saten'] },
  { label: 'ayakkabı', patterns: ['ayakkabı', 'ayakkabi', 'loafer', 'sneaker', 'topuklu', 'babet'] },
  { label: 'bot', patterns: ['bot', 'çizme', 'cizme'] },
  { label: 'hırka', patterns: ['hırka', 'hirka'] },
  { label: 'aksesuar', patterns: ['aksesuar', 'küpe', 'kupe', 'kolye', 'kemer', 'şal', 'sal', 'atkı', 'atki', 'takı', 'altın', 'gümüş'] },
];

export function normalizeTurkish(text: string): string {
  return text.toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim();
}

function findMatches(normalizedText: string, dictionary: KeywordEntry[]): string[] {
  const found: string[] = [];
  for (const entry of dictionary) {
    if (entry.patterns.some((pattern) => normalizedText.includes(pattern))) {
      found.push(entry.label);
    }
  }
  return found;
}

function capitalizeTurkish(word: string): string {
  if (!word) return word;
  return word.charAt(0).toLocaleUpperCase('tr-TR') + word.slice(1);
}

// Gönderinin soru ve açıklama metninden kural tabanlı öneri başlıkları üretir.
export function extractInspirationTopics(text: string): string[] {
  const normalized = normalizeTurkish(text);
  const dynamicTopics: string[] = [];

  if (normalized) {
    const matchedColors = findMatches(normalized, COLOR_DICTIONARY);
    const matchedItems = findMatches(normalized, ITEM_DICTIONARY);

    if (matchedColors.length > 0 && matchedItems.length > 0) {
      for (const color of matchedColors.slice(0, 2)) {
        for (const item of matchedItems.slice(0, 2)) {
          const title = `${color} ${item} kombinleri`;
          if (!dynamicTopics.includes(title)) dynamicTopics.push(title);
          if (dynamicTopics.length >= 3) break;
        }
        if (dynamicTopics.length >= 3) break;
      }
    } else if (matchedItems.length > 0) {
      for (const item of matchedItems.slice(0, 2)) {
        dynamicTopics.push(`${capitalizeTurkish(item)} kombinleri`);
      }
    } else if (matchedColors.length > 0) {
      for (const color of matchedColors.slice(0, 2)) {
        dynamicTopics.push(`${color} tonlu kombinler`);
      }
    }
  }

  return [...dynamicTopics, ...FIXED_INSPIRATION_TOPICS];
}

// Verilen bir ilham başlığı için Türkçe eşleştirme desenlerini döndürür.
export function getKeywordsForTopic(topic: string): string[] {
  const normalized = normalizeTurkish(topic);
  const keywords = new Set<string>();

  for (const entry of [...COLOR_DICTIONARY, ...ITEM_DICTIONARY]) {
    if (entry.patterns.some((p) => normalized.includes(p)) || normalized.includes(normalizeTurkish(entry.label))) {
      for (const p of entry.patterns) keywords.add(p);
    }
  }

  if (normalized.includes('minimalist')) {
    ['minimalist', 'krem', 'bej', 'siyah', 'monokrom', 'sade', 'kapsül', 'ekru'].forEach((k) =>
      keywords.add(k),
    );
  }
  if (normalized.includes('günlük')) {
    ['günlük', 'kahve', 'jean', 'denim', 'sneaker', 'triko', 'rahat', 'hafta sonu'].forEach((k) =>
      keywords.add(k),
    );
  }
  if (normalized.includes('renk uyumu')) {
    ['renk', 'ton', 'kontrast', 'palet', 'yeşil', 'bordo', 'kahve', 'krem', 'bej'].forEach((k) =>
      keywords.add(k),
    );
  }

  return Array.from(keywords);
}
