// ─────────────────────────────────────────────────────────────────────────────
// KURAL TABANLI SORU → İLHAM BAŞLIĞI ÇIKARIMI
// Bu modül yapay zekâ kullanmaz; yalnızca Türkçe renk ve kıyafet/aksesuar
// sözlükleriyle metin eşleştirmesi yapar ve her zaman sabit başlıkları ekler.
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
  { label: 'Siyah', patterns: ['siyah'] },
  { label: 'Bej', patterns: ['bej', 'devetüyü', 'devetuyu', 'kum rengi', 'camel'] },
  { label: 'Krem', patterns: ['krem', 'ekru'] },
  { label: 'Kahverengi', patterns: ['kahverengi', 'kahve', 'çikolata', 'cikolata', 'taba'] },
  { label: 'Mavi', patterns: ['mavi', 'kot', 'denim'] },
  { label: 'Lacivert', patterns: ['lacivert'] },
  { label: 'Beyaz', patterns: ['beyaz'] },
  { label: 'Gri', patterns: ['gri', 'füme', 'fume', 'antrasit'] },
  { label: 'Kırmızı', patterns: ['kırmızı', 'kirmizi', 'bordo'] },
  { label: 'Pembe', patterns: ['pembe', 'gül kurusu', 'pudra'] },
  { label: 'Sarı', patterns: ['sarı', 'sari', 'hardal'] },
  { label: 'Mor', patterns: ['mor', 'lila', 'mürdüm', 'murdum'] },
  { label: 'Turuncu', patterns: ['turuncu', 'kiremit'] },
];

const ITEM_DICTIONARY: KeywordEntry[] = [
  { label: 'çanta', patterns: ['çanta', 'canta', 'clutch', 'tote'] },
  { label: 'kazak', patterns: ['kazak', 'kazağ', 'kazag', 'triko', 'boğazlı', 'bogazli'] },
  { label: 'gömlek', patterns: ['gömlek', 'gomlek', 'gömleğ', 'gomleg'] },
  { label: 'bluz', patterns: ['bluz'] },
  { label: 'pantolon', patterns: ['pantolon', 'jean'] },
  { label: 'ceket', patterns: ['ceket', 'blazer'] },
  { label: 'palto', patterns: ['palto', 'kaban'] },
  { label: 'trençkot', patterns: ['trençkot', 'trenckot'] },
  { label: 'elbise', patterns: ['elbise'] },
  { label: 'etek', patterns: ['etek', 'eteğ', 'eteg'] },
  { label: 'ayakkabı', patterns: ['ayakkabı', 'ayakkabi', 'loafer', 'sneaker', 'spor ayakkabı'] },
  { label: 'bot', patterns: ['bot'] },
  { label: 'çizme', patterns: ['çizme', 'cizme'] },
  { label: 'hırka', patterns: ['hırka', 'hirka'] },
  { label: 'aksesuar', patterns: ['aksesuar', 'küpe', 'kupe', 'kolye', 'kemer', 'şal', 'sal'] },
];

function normalizeTurkish(text: string): string {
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
// Eşleşme yoksa yalnızca sabit başlıkları döndürür.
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
