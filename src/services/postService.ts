import { MOCK_COMMENTS, MOCK_POSTS } from '@/data/mock';
import { userService } from '@/services/userService';
import type { CommentWithAuthor, FeedPost, User } from '@/types/models';
import { canViewPosts } from '@/utils/visibility';

// ─────────────────────────────────────────────────────────────────────────────
// DEMO GÖNDERİ SERVİSİ: Ekranlar ve store yalnızca bu servisi çağırır.
// Mock veri değiştirilmez; kullanıcı etkileşimleri store katmanında üstüne
// uygulanır. Backend (ör. Supabase) gelince yalnızca bu dosya değişecek.
// ─────────────────────────────────────────────────────────────────────────────
export type AddCommentInput = {
  postId: string;
  author: User;
  text: string;
  isSuggestion: boolean;
};

export interface PostService {
  getFeed(viewerId: string): Promise<FeedPost[]>;
  getPost(id: string, viewerId?: string): Promise<FeedPost | null>;
  getPostsByAuthor(authorId: string, viewerId?: string): Promise<FeedPost[]>;
  toggleLike(postId: string, userId: string, nextLiked: boolean): Promise<{ liked: boolean }>;
  getComments(postId: string): Promise<CommentWithAuthor[]>;
  addComment(input: AddCommentInput): Promise<CommentWithAuthor>;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function buildCommentCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const c of MOCK_COMMENTS) {
    counts[c.postId] = (counts[c.postId] ?? 0) + 1;
  }
  return counts;
}

export const postService: PostService = {
  async getFeed(viewerId) {
    await wait(220);
    const follows = await userService.getFollowsForViewer(viewerId);
    const acceptedFollowingIds = new Set(
      follows.filter((f) => f.followerId === viewerId && f.status === 'accepted').map((f) => f.followingId),
    );

    const authorIds = MOCK_POSTS.map((p) => p.authorId);
    const authorsMap = await userService.getUsersByIds(authorIds);
    const commentCounts = buildCommentCounts();

    const feed: FeedPost[] = [];
    for (const post of MOCK_POSTS) {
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

    return feed.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  async getPost(id, viewerId) {
    await wait(120);
    const post = MOCK_POSTS.find((p) => p.id === id);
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
    await wait(120);
    const owner = await userService.getUserById(authorId);
    if (!owner) return [];

    const follows = viewerId ? await userService.getFollowsForViewer(viewerId) : [];
    if (!canViewPosts(viewerId ? { id: viewerId } : null, owner, follows)) {
      return [];
    }

    const commentCounts = buildCommentCounts();
    return MOCK_POSTS.filter((p) => p.authorId === authorId)
      .map((post) => ({
        ...post,
        author: owner,
        likedByMe: false,
        commentCount: commentCounts[post.id] ?? 0,
      }))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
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
