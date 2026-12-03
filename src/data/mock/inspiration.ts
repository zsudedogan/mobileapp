// ─────────────────────────────────────────────────────────────────────────────
// DEMO İLHAM GÖRSELLERİ (PINTEREST İÇERİĞİ DEĞİLDİR)
// Telif ve erişilebilirlik sorunu çıkarmayan, sabit seed'li picsum.photos
// yer tutucu görselleri kullanılır. Farklı en-boy oranları (aspectRatio)
// sayesinde 2 sütunlu masonry düzeni gerçek oran farklılıklarıyla görünür.
//
// KENDİ GÖRSELLERİNİ EKLEMEK İÇİN:
// Aşağıdaki `buildDemoImageUrl` fonksiyonunu veya `FIXED_TOPIC_SEEDS` /
// `DEMO_ASPECT_RATIOS` listelerini kendi izinli görsel URL'lerinle
// değiştirebilirsin; gerçek bir görsel API'sine geçerken ise yalnızca
// `src/services/inspirationService.ts` içine yeni bir InspirationProvider eklenir.
// ─────────────────────────────────────────────────────────────────────────────

export type DemoInspirationSeedItem = {
  id: string;
  imageUrl: string;
  aspectRatio: number;
  title: string;
};

// Masonry düzeninde doğal yükseklik çeşitliliği için 7 farklı oran (genişlik / yükseklik)
const DEMO_ASPECT_RATIOS = [0.72, 0.92, 0.66, 1.05, 0.78, 0.85, 0.68];

const STYLE_NOTES = [
  'Nötr tonlarda sade silüet',
  'Katmanlı şehir kombini',
  'Yumuşak dokulu günlük görünüm',
  'Akşam stiline zarif geçiş',
  'Kapsül gardırop uyumu',
  'Minimal aksesuar dengesi',
  'Zamansız sonbahar paleti',
];

function slugifyTopic(topic: string): string {
  return topic
    .toLocaleLowerCase('tr-TR')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function buildDemoImageUrl(seed: string, aspectRatio: number): string {
  const width = 600;
  const height = Math.round(width / aspectRatio);
  return `https://picsum.photos/seed/${seed}/${width}/${height}`;
}

export function getDemoItemsForTopic(topic: string): DemoInspirationSeedItem[] {
  const slug = slugifyTopic(topic) || 'kombin';
  const baseLabel = topic.replace(/\s+kombinleri$/i, '').trim();

  return DEMO_ASPECT_RATIOS.map((aspectRatio, idx) => ({
    id: `insp_${slug}_${idx + 1}`,
    imageUrl: buildDemoImageUrl(`stilo-insp-${slug}-${idx + 1}`, aspectRatio),
    aspectRatio,
    title: `${baseLabel} · ${STYLE_NOTES[idx % STYLE_NOTES.length]}`,
  }));
}
