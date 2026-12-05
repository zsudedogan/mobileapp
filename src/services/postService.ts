import AsyncStorage from '@react-native-async-storage/async-storage';
import { MOCK_COMMENTS, MOCK_POSTS } from '@/data/mock';
import { storageService } from '@/services/storageService';
import { userService } from '@/services/userService';
import type {
  CommentWithAuthor,
  ExplorePostItem,
  ExplorePostsPage,
  FeedPost,
  Post,
  PostType,
  User,
} from '@/types/models';
import { isQuestionRequiredForType } from '@/utils/postType';
import { canViewPosts } from '@/utils/visibility';

// ─────────────────────────────────────────────────────────────────────────────
// DEMO GÖNDERİ SERVİSİ: Ekranlar ve store yalnızca bu servisi çağırır.
// Kullanıcının paylaştığı gönderiler AsyncStorage'da saklanır, mock gönderiler
// değiştirilmeden birleştirilip tarihe göre sıralanır.
// Backend (ör. Supabase) gelince yalnızca bu dosya değişecek.
// ─────────────────────────────────────────────────────────────────────────────
const USER_POSTS_KEY = 'mock:user_posts:v1';

export type AddCommentInput = {
  postId: string;
  author: User;
  text: string;
  isSuggestion: boolean;
};

export type CreatePostInput = {
  author: User;
  type: PostType;
  imageUris: string[];
  caption: string;
  question?: string;
};

export type ExplorePostsOptions = {
  type?: PostType;
  cursor?: string | null;
  limit?: number;
};

export interface PostService {
  getFeed(viewerId: string): Promise<FeedPost[]>;
  getExplorePosts(viewerId: string, options?: ExplorePostsOptions): Promise<ExplorePostsPage>;
  getPost(id: string, viewerId?: string): Promise<FeedPost | null>;
  getPostsByAuthor(authorId: string, viewerId?: string): Promise<FeedPost[]>;
  createPost(input: CreatePostInput): Promise<FeedPost>;
  toggleLike(postId: string, userId: string, nextLiked: boolean): Promise<{ liked: boolean }>;
  getComments(postId: string): Promise<CommentWithAuthor[]>;
  addComment(input: AddCommentInput): Promise<CommentWithAuthor>;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function loadUserPosts(): Promise<Post[]> {
  try {
    const raw = await AsyncStorage.getItem(USER_POSTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Post[]) : [];
  } catch {
    return [];
  }
}

async function saveUserPosts(posts: Post[]): Promise<void> {
  await AsyncStorage.setItem(USER_POSTS_KEY, JSON.stringify(posts));
}

async function loadAllPosts(): Promise<Post[]> {
  const userPosts = await loadUserPosts();
  return [...userPosts, ...MOCK_POSTS].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

function buildCommentCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const c of MOCK_COMMENTS) {
    counts[c.postId] = (counts[c.postId] ?? 0) + 1;
  }
  return counts;
}

export const postService: PostService = {
  async getFeed(viewerId) {
    await wait(180);
    const [allPosts, follows] = await Promise.all([
      loadAllPosts(),
      userService.getFollowsForViewer(viewerId),
    ]);

    const acceptedFollowingIds = new Set(
      follows.filter((f) => f.followerId === viewerId && f.status === 'accepted').map((f) => f.followingId),
    );

    const authorIds = allPosts.map((p) => p.authorId);
    const authorsMap = await userService.getUsersByIds(authorIds);
    const commentCounts = buildCommentCounts();

    const feed: FeedPost[] = [];
    for (const post of allPosts) {
      const owner = authorsMap[post.authorId];
      if (!owner) continue;

      const isOwnOrFollowed = post.authorId === viewerId || acceptedFollowingIds.has(post.authorId);
      if (!isOwnOrFollowed) continue;
      if (!canViewPosts({ id: viewerId }, owner, follows)) continue;

      feed.push({
        ...post,
        author: owner,
        likedByMe: false,
        commentCount: commentCounts[post.id] ?? 0,
      });
    }

    return feed;
  },

  async getExplorePosts(viewerId, options) {
    await wait(200);
    const limit = Math.max(1, options?.limit ?? 6);
    const startOffset = options?.cursor ? Math.max(0, Number.parseInt(options.cursor, 10) || 0) : 0;

    const [allPosts, follows] = await Promise.all([
      loadAllPosts(),
      userService.getFollowsForViewer(viewerId),
    ]);

    const authorIds = allPosts.map((p) => p.authorId);
    const authorsMap = await userService.getUsersByIds(authorIds);
    const commentCounts = buildCommentCounts();

    const stableHash = (input: string) => {
      let hash = 2166136261;
      for (let i = 0; i < input.length; i += 1) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      return hash >>> 0;
    };

    const EXPLORE_ASPECT_RATIOS = [0.72, 0.94, 0.68, 1.0, 0.78, 0.86];

    const eligible: FeedPost[] = [];
    for (const post of allPosts) {
      if (post.authorId === viewerId) continue; // kendi gönderilerin Explore'da gösterilmez
      if (options?.type && post.type !== options.type) continue;
      if (!post.imageUrls.length) continue;

      const owner = authorsMap[post.authorId];
      if (!owner) continue;
      if (!canViewPosts({ id: viewerId }, owner, follows)) continue;

      eligible.push({
        ...post,
        author: owner,
        likedByMe: false,
        commentCount: commentCounts[post.id] ?? 0,
      });
    }

    // Tarih kovası + deterministik karma: tarihe göre karıştırılmış ama her açılışta kararlı sıra.
    const ordered = eligible.sort((a, b) => {
      const bucketA = Math.floor(new Date(a.createdAt).getTime() / (3 * 24 * 60 * 60 * 1000));
      const bucketB = Math.floor(new Date(b.createdAt).getTime() / (3 * 24 * 60 * 60 * 1000));
      if (bucketA !== bucketB) return bucketB - bucketA;
      return stableHash(a.id) - stableHash(b.id);
    });

    const slice = ordered.slice(startOffset, startOffset + limit);
    const items: ExplorePostItem[] = slice.map((post) => ({
      post,
      aspectRatio: EXPLORE_ASPECT_RATIOS[stableHash(post.id) % EXPLORE_ASPECT_RATIOS.length],
    }));

    const nextOffset = startOffset + slice.length;
    return {
      items,
      nextCursor: nextOffset < ordered.length ? String(nextOffset) : null,
      total: ordered.length,
    };
  },

  async getPost(id, viewerId) {
    await wait(100);
    const allPosts = await loadAllPosts();
    const post = allPosts.find((p) => p.id === id);
    if (!post) return null;

    const owner = await userService.getUserById(post.authorId);
    if (!owner) return null;

    if (viewerId) {
      const follows = await userService.getFollowsForViewer(viewerId);
      if (!canViewPosts({ id: viewerId }, owner, follows)) return null;
    }

    const commentCounts = buildCommentCounts();
    return {
      ...post,
      author: owner,
      likedByMe: false,
      commentCount: commentCounts[post.id] ?? 0,
    };
  },

  async getPostsByAuthor(authorId, viewerId) {
    await wait(100);
    const owner = await userService.getUserById(authorId);
    if (!owner) return [];

    const follows = viewerId ? await userService.getFollowsForViewer(viewerId) : [];
    if (!canViewPosts(viewerId ? { id: viewerId } : null, owner, follows)) {
      return [];
    }

    const allPosts = await loadAllPosts();
    const commentCounts = buildCommentCounts();

    return allPosts
      .filter((p) => p.authorId === authorId)
      .map((post) => ({
        ...post,
        author: owner,
        likedByMe: false,
        commentCount: commentCounts[post.id] ?? 0,
      }));
  },

  async createPost({ author, type, imageUris, caption, question }) {
    if (!imageUris.length) {
      throw new Error('En az bir fotoğraf eklemelisin.');
    }
    if (imageUris.length > 4) {
      throw new Error('En fazla 4 fotoğraf ekleyebilirsin.');
    }

    const cleanedCaption = caption.trim();
    const cleanedQuestion = question?.trim() ?? '';

    if (cleanedCaption.length > 500) {
      throw new Error('Açıklama en fazla 500 karakter olabilir.');
    }
    if (cleanedQuestion.length > 150) {
      throw new Error('Soru en fazla 150 karakter olabilir.');
    }
    if (isQuestionRequiredForType(type) && !cleanedQuestion) {
      throw new Error('Bu gönderi türünde soru yazman gerekiyor.');
    }

    // Önce tüm görseller kalıcı klasöre kopyalanır; biri başarısız olursa gönderi oluşturulmaz.
    const savedImageUrls: string[] = [];
    for (const uri of imageUris) {
      const persisted = await storageService.saveImage(uri);
      savedImageUrls.push(persisted);
    }

    const newPost: Post = {
      id: `post_u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      authorId: author.id,
      type,
      imageUrls: savedImageUrls,
      caption: cleanedCaption,
      question: cleanedQuestion || undefined,
      likeCount: 0,
      createdAt: new Date().toISOString(),
    };

    const existing = await loadUserPosts();
    await saveUserPosts([newPost, ...existing]);

    return {
      ...newPost,
      author,
      likedByMe: false,
      commentCount: 0,
    };
  },

  async toggleLike(_postId, _userId, nextLiked) {
    await wait(80);
    return { liked: nextLiked };
  },

  async getComments(postId) {
    await wait(120);
    const rawComments = MOCK_COMMENTS.filter((c) => c.postId === postId).sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );

    const authors = await userService.getUsersByIds(rawComments.map((c) => c.authorId));
    return rawComments
      .map((comment) => {
        const author = authors[comment.authorId];
        if (!author) return null;
        return { ...comment, author };
      })
      .filter((item): item is CommentWithAuthor => item !== null);
  },

  async addComment({ postId, author, text, isSuggestion }) {
    await wait(120);
    const trimmed = text.trim();
    if (!trimmed) {
      throw new Error('Yorum metni boş olamaz.');
    }

    return {
      id: `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      postId,
      authorId: author.id,
      author,
      text: trimmed,
      isSuggestion,
      createdAt: new Date().toISOString(),
    };
  },
};
