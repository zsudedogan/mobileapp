// ─────────────────────────────────────────────────────────────────────────────
// DEMO YEDEK İLHAM GÖRSELLERİ (PINTEREST İÇERİĞİ DEĞİLDİR)
// Birincil kaynak olarak Stilo topluluğundaki gerçek açık kombin paylaşımları
// kullanılır. Yalnızca çevrimdışı veya henüz gönderi bulunmayan durumlarda
// aşağıdaki sabit seed'li demo yer tutuculara düşülür ve arayüzde "Demo"
// etiketiyle açıkça belirtilir.
// ─────────────────────────────────────────────────────────────────────────────

export type DemoInspirationSeedItem = {
  id: string;
  imageUrl: string;
  aspectRatio: number;
  title: string;
  credit: string;
  isDemo: true;
};

const DEMO_ASPECT_RATIOS = [0.72, 0.92, 0.66, 1.0, 0.78, 0.86];

const STYLE_NOTES = [
  'Nötr tonlarda sade silüet',
  'Katmanlı şehir kombini',
  'Yumuşak dokulu günlük görünüm',
  'Akşam stiline zarif geçiş',
  'Kapsül gardırop uyumu',
  'Minimal aksesuar dengesi',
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
    id: `insp_demo_${slug}_${idx + 1}`,
    imageUrl: buildDemoImageUrl(`stilo-insp-${slug}-${idx + 1}`, aspectRatio),
    aspectRatio,
    title: `${baseLabel} · ${STYLE_NOTES[idx % STYLE_NOTES.length]}`,
    credit: 'Örnek görsel (demo)',
    isDemo: true,
  }));
}
