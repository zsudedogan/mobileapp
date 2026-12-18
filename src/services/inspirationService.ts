import { getDemoItemsForTopic } from '@/data/mock/inspiration';
import {
  extractInspirationTopics,
  getKeywordsForTopic,
  normalizeTurkish,
} from '@/services/inspirationQuery';
import { postService } from '@/services/postService';
import type { FeedPost, PostType } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// GÖRSEL İLHAM SERVİSİ (KÜRATÖRLÜ TOPLULUK SEÇKİSİ + BELLEK ÖNBELLEK + DEMO YEDEK)
//
// Birincil kaynak: Stilo topluluğundaki açık kombin paylaşımları (gerçek moda
// fotoğrafları). Gönderi sorusundan çıkarılan renk ve parça anahtar kelimelerine
// göre en uyumlu kombinler skorlanıp 2 sütunlu masonry düzeninde sunulur.
//
// Pinterest içeriği çekilmez ve Pinterest bağlantısı varmış gibi gösterilmez.
// Eğer toplulukta henüz yeterli paylaşım yoksa veya ağ erişilemezse, kullanıcıya
// açıkça "Demo" etiketiyle yedek örnek görseller sunulur.
// ─────────────────────────────────────────────────────────────────────────────

export type InspirationItem = {
  id: string;
  imageUrl: string;
  cacheKey?: string;
  aspectRatio: number; // width / height (masonry yükseklik hesabı için)
  title?: string;
  badge?: string;
  credit?: string;
  sourcePostId?: string;
  isDemo?: boolean;
};

export type InspirationSection = {
  id: string;
  title: string;
  items: InspirationItem[];
  source: 'curated' | 'demo';
};

export type InspirationQuery = {
  text: string;
  postType?: PostType;
  excludePostId?: string;
  viewerId?: string;
};

export interface InspirationProvider {
  getInspiration(query: InspirationQuery): Promise<InspirationSection[]>;
}

const MASONRY_RATIOS = [0.74, 0.94, 0.68, 0.88, 0.78, 0.98];
const CACHE_TTL_MS = 3 * 60 * 1000; // 3 dakika bellek içi önbellek
const MAX_ITEMS_PER_SECTION = 6;

type CachedResult = {
  sections: InspirationSection[];
  expiresAtMs: number;
};

const queryCache = new Map<string, CachedResult>();

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function buildShortTitle(post: FeedPost, fallbackTopic: string): string {
  const source = (post.question || post.caption || '').trim();
  if (!source) return fallbackTopic;
  if (source.length <= 58) return source;
  return `${source.slice(0, 55).trim()}…`;
}

function scorePostForKeywords(post: FeedPost, keywords: string[]): number {
  if (keywords.length === 0) return 1;
  const haystack = normalizeTurkish(`${post.caption ?? ''} ${post.question ?? ''}`);
  let score = 0;
  for (const kw of keywords) {
    if (haystack.includes(kw)) score += 2;
  }
  // Çoklu kombin görseli veya beğeni alan gönderilere küçük öncelik
  if (post.likeCount > 0) score += Math.min(2, post.likeCount * 0.25);
  return score;
}

function buildCuratedItemsForTopic(
  topic: string,
  pool: FeedPost[],
  topicIndex: number,
): InspirationItem[] {
  const keywords = getKeywordsForTopic(topic);

  const scored = pool.map((post) => ({
    post,
    score: scorePostForKeywords(post, keywords),
    tie: stableHash(`${topic}_${post.id}`),
  }));

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (a.tie % 97) - (b.tie % 97);
  });

  // Farklı çiplerde aynı sıranın birebir tekrarlanmaması için eşleşenleri koru,
  // kalanları başlık indeksine göre çeşitlendir.
  const matched = scored.filter((s) => s.score >= 2);
  const rest = scored.filter((s) => s.score < 2);
  const rotatedRest =
    rest.length > 0
      ? [...rest.slice((topicIndex * 3) % rest.length), ...rest.slice(0, (topicIndex * 3) % rest.length)]
      : [];

  const chosen = [...matched, ...rotatedRest].slice(0, MAX_ITEMS_PER_SECTION);

  return chosen.map(({ post }, idx) => {
    const ratio = MASONRY_RATIOS[(stableHash(post.id) + idx) % MASONRY_RATIOS.length];
    return {
      id: `curated_${topicIndex}_${post.id}`,
      imageUrl: post.imageUrls[0],
      cacheKey: post.imagePaths?.[0],
      aspectRatio: ratio,
      title: buildShortTitle(post, topic),
      badge: `@${post.author.username}`,
      credit: `@${post.author.username} · Stilo kombin seçkisi`,
      sourcePostId: post.id,
      isDemo: false,
    };
  });
}

export class CuratedInspirationProvider implements InspirationProvider {
  async getInspiration(query: InspirationQuery): Promise<InspirationSection[]> {
    const cacheKey = `${query.viewerId ?? 'anon'}|${query.excludePostId ?? ''}|${normalizeTurkish(query.text)}`;
    const now = Date.now();
    const cached = queryCache.get(cacheKey);
    if (cached && cached.expiresAtMs > now) {
      return cached.sections;
    }

    const topics = extractInspirationTopics(query.text);

    // Gerçek açık topluluk gönderilerini tek sorguda çek (Explore RPC'si RLS uyumludur)
    let communityPool: FeedPost[] = [];
    try {
      const page = await postService.getExplorePosts(query.viewerId ?? '', {
        limit: 36,
      });
      communityPool = page.items
        .map((entry) => entry.post)
        .filter((p) => p.id !== query.excludePostId && p.imageUrls.length > 0);
    } catch {
      communityPool = [];
    }

    const useCurated = communityPool.length >= 2;

    const sections: InspirationSection[] = topics.map((title, index) => {
      if (useCurated) {
        return {
          id: `section_${index}_${normalizeTurkish(title).replace(/\s+/g, '_')}`,
          title,
          items: buildCuratedItemsForTopic(title, communityPool, index),
          source: 'curated',
        };
      }

      return {
        id: `section_${index}_${normalizeTurkish(title).replace(/\s+/g, '_')}`,
        title,
        items: getDemoItemsForTopic(title),
        source: 'demo',
      };
    });

    queryCache.set(cacheKey, { sections, expiresAtMs: now + CACHE_TTL_MS });
    return sections;
  }
}

export const inspirationService: InspirationProvider = new CuratedInspirationProvider();

// Yalnızca soru içeren gönderi türlerinde ilham alanı gösterilir.
export function shouldShowInspirationForPostType(type: PostType): boolean {
  return type === 'outfit_request' || type === 'styling_question' || type === 'undecided';
}
