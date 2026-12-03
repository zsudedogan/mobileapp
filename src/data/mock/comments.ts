import type { Comment } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// GEÇİCİ DEMO YORUMLAR: Normal yorumlar ve "Kombin önerisi" (isSuggestion: true)
// olarak işaretlenmiş öneri yorumları içerir.
// ─────────────────────────────────────────────────────────────────────────────
const minsAgo = (m: number) => new Date(Date.now() - m * 60 * 1000).toISOString();

export const MOCK_COMMENTS: Comment[] = [
  {
    id: 'c_1',
    postId: 'post_1',
    authorId: 'demo_defne',
    text: 'Krem ve süet dokusunun uyumu harika olmuş, çok temiz bir silüet.',
    isSuggestion: false,
    createdAt: minsAgo(48),
  },
  {
    id: 'c_2',
    postId: 'post_1',
    authorId: 'demo_ada',
    text: 'Omuza atılmış acı kahve ince bir triko ile akşama doğru katman eklenebilir.',
    isSuggestion: true,
    createdAt: minsAgo(25),
  },
  {
    id: 'c_3',
    postId: 'post_2',
    authorId: 'demo_selin',
    text: 'Devetüyü paltoyla zeytin yeşili çok daha sıcak ve editoryal durur; içine ekru boğazlı kazak deneyebilirsin.',
    isSuggestion: true,
    createdAt: minsAgo(110),
  },
  {
    id: 'c_4',
    postId: 'post_2',
    authorId: 'demo_zeynep',
    text: 'Siyah trençkot da çok keskin durur ama altın tokalı bir kemerle yumuşatmak iyi olur.',
    isSuggestion: true,
    createdAt: minsAgo(80),
  },
  {
    id: 'c_5',
    postId: 'post_3',
    authorId: 'demo_ada',
    text: 'Galeri açılışı için saten midi etek + oversize blazer kesinlikle daha karakterli duruyor.',
    isSuggestion: true,
    createdAt: minsAgo(190),
  },
  {
    id: 'c_6',
    postId: 'post_3',
    authorId: 'demo_mert',
    text: 'Bence de blazer kombinasyonu! İnce topuklu sivri burun ayakkabıyla çok şık olur.',
    isSuggestion: false,
    createdAt: minsAgo(140),
  },
  {
    id: 'c_7',
    postId: 'post_4',
    authorId: 'demo_selin',
    text: 'Üstüne kum rengi hafif bir triko yelek veya süet ceket, alta da beyaz minimalist sneaker çok yakışır.',
    isSuggestion: true,
    createdAt: minsAgo(300),
  },
  {
    id: 'c_8',
    postId: 'post_6',
    authorId: 'demo_defne',
    text: 'Koyu çikolata kahvesi opak çorap çizmeyle bütünleşip bacak boyunu daha uzun gösterir.',
    isSuggestion: true,
    createdAt: minsAgo(520),
  },
  {
    id: 'c_9',
    postId: 'post_7',
    authorId: 'demo_zeynep',
    text: 'Sadece heykelsi altın küpe ve küçük siyah saten clutch yeterli, kolyeye gerek kalmaz.',
    isSuggestion: true,
    createdAt: minsAgo(780),
  },
];
