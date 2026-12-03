import type { Post } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// GEÇİCİ DEMO GÖNDERİLER: 4 gönderi türünü de kapsayan örnek akış verisi.
// Görseller geçici olarak sabit seed'li picsum.photos yer tutucularıdır;
// Pinterest içeriği kullanılmaz. Gerçek fotoğraf yükleme Adım 5'te eklenecek.
// ─────────────────────────────────────────────────────────────────────────────
const hoursAgo = (h: number) => new Date(Date.now() - h * 60 * 60 * 1000).toISOString();

export const MOCK_POSTS: Post[] = [
  {
    id: 'post_1',
    authorId: 'demo_selin',
    type: 'daily_outfit',
    imageUrls: ['https://picsum.photos/seed/stilo-look-01/800/1000'],
    caption: 'Sabah serinliğinde krem yün kazak, pilili açık bej pantolon ve süet loafer. Tek renk ton geçişi bugün çok iyi hissettirdi.',
    likeCount: 42,
    createdAt: hoursAgo(1.5),
  },
  {
    id: 'post_2',
    authorId: 'demo_defne',
    type: 'styling_question',
    imageUrls: ['https://picsum.photos/seed/stilo-look-02/800/1000'],
    caption: 'Zeytin yeşili deri mini çantamı sonbahar akşamlarında daha sade kombinlemek istiyorum.',
    question: 'Bu yeşil çantayla siyah trençkot mu yoksa devetüyü palto mu daha dengeli durur?',
    likeCount: 28,
    createdAt: hoursAgo(3),
  },
  {
    id: 'post_3',
    authorId: 'demo_zeynep',
    type: 'undecided',
    imageUrls: ['https://picsum.photos/seed/stilo-look-03/800/1000'],
    caption: 'Akşam galeri açılışı için iki parça arasında kaldım: saten midi etekle oversize blazer mı, yoksa tek parça siyah triko elbise mi?',
    question: 'Sizce hangisi daha zahmetsiz ve şık görünür?',
    likeCount: 54,
    createdAt: hoursAgo(5),
  },
  {
    id: 'post_4',
    authorId: 'demo_mert',
    type: 'outfit_request',
    imageUrls: ['https://picsum.photos/seed/stilo-look-04/800/1000'],
    caption: 'Hafta sonu Boğaz kenarında kahvaltı planı var. Hava serin ama güneşli olacak gibi.',
    question: 'Krem keten gömleğin üstüne nasıl bir katman ve ayakkabı önerirsiniz?',
    likeCount: 19,
    createdAt: hoursAgo(8),
  },
  {
    id: 'post_5',
    authorId: 'demo_ada',
    type: 'daily_outfit',
    imageUrls: ['https://picsum.photos/seed/stilo-look-05/800/1000'],
    caption: 'Ofis günü: ince çizgili füme ceket, beyaz pamuklu tişört ve altın halka küpeler. Akşam yemeğine de direkt geçebileceğim bir kombin.',
    likeCount: 67,
    createdAt: hoursAgo(12),
  },
  {
    id: 'post_6',
    authorId: 'demo_selin',
    type: 'styling_question',
    imageUrls: ['https://picsum.photos/seed/stilo-look-06/800/1000'],
    caption: 'Kahverengi uzun çizmeleri kot pantolon dışında nasıl değerlendiriyorsunuz?',
    question: 'Diz altı triko etekle çorap tonu siyah mı, yoksa koyu kahve mi olmalı?',
    likeCount: 35,
    createdAt: hoursAgo(18),
  },
  {
    id: 'post_7',
    authorId: 'demo_defne',
    type: 'outfit_request',
    imageUrls: ['https://picsum.photos/seed/stilo-look-07/800/1000'],
    caption: 'Cuma akşamı arkadaşımın doğum günü var; mekan loş ve şık ama çok abartmak istemiyorum.',
    question: 'Krem ipek bluzun altına siyah deri pantolonla nasıl aksesuar eklemeliyim?',
    likeCount: 49,
    createdAt: hoursAgo(26),
  },
  {
    id: 'post_8',
    authorId: 'demo_mert',
    type: 'undecided',
    imageUrls: ['https://picsum.photos/seed/stilo-look-08/800/1000'],
    caption: 'Bej trençkotu günlük şehir yürüyüşlerinde spor ayakkabıyla mı yoksa deri botla mı tamamlamalıyım?',
    question: 'Hangi ayakkabı kombini daha modern gösterir?',
    likeCount: 31,
    createdAt: hoursAgo(34),
  },
  {
    id: 'post_9',
    authorId: 'demo_ada',
    type: 'daily_outfit',
    imageUrls: ['https://picsum.photos/seed/stilo-look-09/800/1000'],
    caption: 'Pazar kahvesi kombini: yumuşak kaşmir hırka, düz kesim ekru jean ve hasır dokulu tote çanta.',
    likeCount: 83,
    createdAt: hoursAgo(48),
  },
  {
    // Gizli ve onaysız (pending) hesaba ait: canViewPosts kuralıyla feed'de filtrelenir.
    id: 'post_10_private',
    authorId: 'demo_deniz',
    type: 'daily_outfit',
    imageUrls: ['https://picsum.photos/seed/stilo-look-10/800/1000'],
    caption: 'Yalnızca onaylı takipçilere açık özel kapsül denemesi.',
    likeCount: 11,
    createdAt: hoursAgo(4),
  },
];
