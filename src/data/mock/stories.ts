import type { Story } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// GEÇİCİ DEMO STORY VE ANKET VERİSİ
// createdAt değerleri uygulama açıldığında şimdiki zamana göre göreli üretilir
// ki demo story'ler 24 saat kuralına takılıp kaybolmasın. Görseller sabit
// seed'li picsum.photos yer tutucularıdır.
// ─────────────────────────────────────────────────────────────────────────────
const SESSION_BASE_MS = Date.now();
const hoursBeforeBase = (h: number) => new Date(SESSION_BASE_MS - h * 60 * 60 * 1000).toISOString();

export function getMockStories(): Story[] {
  return [
    {
      id: 'story_selin_1',
      authorId: 'demo_selin',
      imageUrl: 'https://picsum.photos/seed/stilo-story-selin-1/720/1280',
      overlayText: 'Sabah kahvesi öncesi son ayna kontrolü · krem & acı kahve',
      createdAt: hoursBeforeBase(4),
    },
    {
      id: 'story_selin_2',
      authorId: 'demo_selin',
      imageUrl: 'https://picsum.photos/seed/stilo-story-selin-2/720/1280',
      overlayText: 'Akşam planı için kararsızım, oyunuz hangisine?',
      poll: {
        id: 'poll_selin_bag',
        question: 'Bu çantayı hangi kombinle kullanmalıyım?',
        options: [
          { id: 'opt_selin_a', label: 'Siyah pantolon ve beyaz gömlek', voteCount: 14 },
          { id: 'opt_selin_b', label: 'Mavi jean ve oversize kazak', voteCount: 9 },
        ],
      },
      createdAt: hoursBeforeBase(1.5),
    },
    {
      id: 'story_defne_1',
      authorId: 'demo_defne',
      imageUrl: 'https://picsum.photos/seed/stilo-story-defne-1/720/1280',
      overlayText: 'Cuma akşamı dış giyim seçimi',
      poll: {
        id: 'poll_defne_coat',
        question: 'Hangi dış giyim daha şık durur?',
        options: [
          { id: 'opt_defne_a', label: 'Devetüyü yün palto', voteCount: 18 },
          { id: 'opt_defne_b', label: 'Siyah deri trençkot', voteCount: 12 },
          { id: 'opt_defne_c', label: 'Oversize blazer', voteCount: 7 },
        ],
      },
      createdAt: hoursBeforeBase(2.5),
    },
    {
      id: 'story_zeynep_1',
      authorId: 'demo_zeynep', // Gizli hesap (başlangıçta onaylı takipçi olduğumuz için görünür)
      imageUrl: 'https://picsum.photos/seed/stilo-story-zeynep-1/720/1280',
      overlayText: 'Yeni sezon süet çanta detayı',
      createdAt: hoursBeforeBase(3.5),
    },
    {
      id: 'story_ada_1',
      authorId: 'demo_ada',
      imageUrl: 'https://picsum.photos/seed/stilo-story-ada-1/720/1280',
      poll: {
        id: 'poll_ada_shoes',
        question: 'Bu kombine hangi ayakkabı gider?',
        options: [
          { id: 'opt_ada_a', label: 'Süet loafer', voteCount: 11 },
          { id: 'opt_ada_b', label: 'Sivri burun bot', voteCount: 16 },
        ],
      },
      createdAt: hoursBeforeBase(6),
    },
    {
      // Gizli ve onaysız (pending) hesaba ait: canViewStories ile filtrelenir.
      id: 'story_deniz_private',
      authorId: 'demo_deniz',
      imageUrl: 'https://picsum.photos/seed/stilo-story-deniz-1/720/1280',
      overlayText: 'Yalnızca onaylı takipçilere açık özel story',
      createdAt: hoursBeforeBase(2),
    },
    {
      // 24 saati geçmiş story örneği: isStoryActive filtresiyle otomatik gizlenir.
      id: 'story_mert_expired',
      authorId: 'demo_mert',
      imageUrl: 'https://picsum.photos/seed/stilo-story-mert-exp/720/1280',
      overlayText: 'Süresi dolmuş örnek story',
      createdAt: hoursBeforeBase(27),
    },
  ];
}
