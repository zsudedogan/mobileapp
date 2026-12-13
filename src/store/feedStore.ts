import { create } from 'zustand';
import { AddCommentInput, postService } from '@/services/postService';
import type { CommentWithAuthor, FeedPost, User } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// FEED DURUM YÖNETİMİ (Zustand + Supabase postService)
// Yerel AsyncStorage beğeni/yorum katmanı kaldırıldı; tüm gönderiler, beğeniler
// ve yorumlar gerçek Supabase verisinden gelir. Beğeni iyimser (optimistic)
// güncellenir, sunucu hatasında eski haline geri alınır.
// ─────────────────────────────────────────────────────────────────────────────

const FEED_PAGE_SIZE = 15;

type FeedState = {
  basePosts: FeedPost[];
  postsById: Record<string, FeedPost>;
  baseCommentsByPost: Record<string, CommentWithAuthor[]>;
  nextCursor: string | null;
  loading: boolean;
  loadingMore: boolean;
  refreshing: boolean;
  error: string | null;

  // Geriye uyumlu boş yer tutucular (mevcut ekran seçicileri kırılmasın)
  likedByUser: Record<string, Record<string, boolean>>;
  addedComments: Record<string, CommentWithAuthor[]>;

  loadFeed: (viewerId: string, options?: { refresh?: boolean }) => Promise<void>;
  loadMoreFeed: (viewerId: string) => Promise<void>;
  loadPostDetail: (postId: string, viewerId?: string) => Promise<void>;
  prependPost: (post: FeedPost) => void;
  toggleLike: (postId: string, viewerId: string) => Promise<void>;
  addComment: (input: AddCommentInput) => Promise<void>;
  syncAuthorProfile: (user: User) => void;
  reset: () => void;
};

// Sunucu verisi doğrudan güncel likeCount/likedByMe/commentCount döndürdüğü için passthrough.
export function applyPostInteractions(
  post: FeedPost,
  _viewerId?: string,
  _likedByUser?: Record<string, Record<string, boolean>>,
  _addedComments?: Record<string, CommentWithAuthor[]>,
): FeedPost {
  return post;
}

export function mergePostComments(
  postId: string,
  baseCommentsByPost: Record<string, CommentWithAuthor[]>,
  _addedComments?: Record<string, CommentWithAuthor[]>,
): CommentWithAuthor[] {
  return baseCommentsByPost[postId] ?? [];
}

function patchPostInState(
  state: FeedState,
  postId: string,
  updater: (post: FeedPost) => FeedPost,
): Pick<FeedState, 'basePosts' | 'postsById'> {
  const existingInMap = state.postsById[postId];
  const nextPostsById = existingInMap
    ? { ...state.postsById, [postId]: updater(existingInMap) }
    : state.postsById;

  const nextBasePosts = state.basePosts.map((p) => (p.id === postId ? updater(p) : p));

  return { basePosts: nextBasePosts, postsById: nextPostsById };
}

export const useFeedStore = create<FeedState>()((set, get) => ({
  basePosts: [],
  postsById: {},
  baseCommentsByPost: {},
  nextCursor: null,
  loading: false,
  loadingMore: false,
  refreshing: false,
  error: null,
  likedByUser: {},
  addedComments: {},

  loadFeed: async (viewerId, options) => {
    const isRefresh = Boolean(options?.refresh);
    set(isRefresh ? { refreshing: true, error: null } : { loading: true, error: null });

    try {
      const page = await postService.getFeedPage(viewerId, { cursor: null, limit: FEED_PAGE_SIZE });
      set((state) => {
        const nextById = { ...state.postsById };
        for (const p of page.items) nextById[p.id] = p;
        return {
          basePosts: page.items,
          postsById: nextById,
          nextCursor: page.nextCursor,
          loading: false,
          refreshing: false,
        };
      });
    } catch (err) {
      set({
        loading: false,
        refreshing: false,
        error:
          err instanceof Error && err.message
            ? err.message
            : 'Akış yüklenirken bir sorun oluştu.',
      });
    }
  },

  loadMoreFeed: async (viewerId) => {
    const { nextCursor, loading, loadingMore } = get();
    if (!nextCursor || loading || loadingMore) return;

    set({ loadingMore: true });
    try {
      const page = await postService.getFeedPage(viewerId, {
        cursor: nextCursor,
        limit: FEED_PAGE_SIZE,
      });

      set((state) => {
        const existingIds = new Set(state.basePosts.map((p) => p.id));
        const appended = page.items.filter((p) => !existingIds.has(p.id));
        const nextById = { ...state.postsById };
        for (const p of page.items) nextById[p.id] = p;

        return {
          basePosts: [...state.basePosts, ...appended],
          postsById: nextById,
          nextCursor: page.nextCursor,
          loadingMore: false,
        };
      });
    } catch {
      set({ loadingMore: false });
    }
  },

  loadPostDetail: async (postId, viewerId) => {
    const [post, comments] = await Promise.all([
      postService.getPost(postId, viewerId),
      postService.getComments(postId),
    ]);

    set((state) => {
      const nextPostsById = { ...state.postsById };
      if (post) {
        nextPostsById[postId] = post;
      } else {
        delete nextPostsById[postId];
      }

      return {
        postsById: nextPostsById,
        basePosts: post
          ? state.basePosts.map((p) => (p.id === postId ? post : p))
          : state.basePosts.filter((p) => p.id !== postId),
        baseCommentsByPost: { ...state.baseCommentsByPost, [postId]: comments },
      };
    });
  },

  prependPost: (post) => {
    set((state) => ({
      basePosts: [post, ...state.basePosts.filter((p) => p.id !== post.id)],
      postsById: { ...state.postsById, [post.id]: post },
    }));
  },

  toggleLike: async (postId, viewerId) => {
    const current = get().postsById[postId] ?? get().basePosts.find((p) => p.id === postId);
    if (!current) return;

    const prevLiked = current.likedByMe;
    const prevCount = current.likeCount;
    const nextLiked = !prevLiked;
    const nextCount = Math.max(0, prevCount + (nextLiked ? 1 : -1));

    // İyimser güncelleme
    set((state) =>
      patchPostInState(state, postId, (p) => ({
        ...p,
        likedByMe: nextLiked,
        likeCount: nextCount,
      })),
    );

    try {
      await postService.toggleLike(postId, viewerId, nextLiked);
    } catch (err) {
      // Sunucu hatasında geri al (rollback)
      set((state) =>
        patchPostInState(state, postId, (p) => ({
          ...p,
          likedByMe: prevLiked,
          likeCount: prevCount,
        })),
      );
      throw err;
    }
  },

  addComment: async (input) => {
    const trimmed = input.text.trim();
    if (!trimmed) return;

    const tempId = `temp_${Date.now().toString(36)}`;
    const optimisticComment: CommentWithAuthor = {
      id: tempId,
      postId: input.postId,
      authorId: input.author.id,
      author: input.author,
      text: trimmed,
      isSuggestion: input.isSuggestion,
      createdAt: new Date().toISOString(),
    };

    // İyimser güncelleme
    set((state) => ({
      ...patchPostInState(state, input.postId, (p) => ({
        ...p,
        commentCount: p.commentCount + 1,
      })),
      baseCommentsByPost: {
        ...state.baseCommentsByPost,
        [input.postId]: [...(state.baseCommentsByPost[input.postId] ?? []), optimisticComment],
      },
    }));

    try {
      const saved = await postService.addComment({ ...input, text: trimmed });
      set((state) => ({
        baseCommentsByPost: {
          ...state.baseCommentsByPost,
          [input.postId]: (state.baseCommentsByPost[input.postId] ?? []).map((c) =>
            c.id === tempId ? saved : c,
          ),
        },
      }));
    } catch (err) {
      // Sunucu hatasında iyimser yorumu ve sayacı geri al
      set((state) => ({
        ...patchPostInState(state, input.postId, (p) => ({
          ...p,
          commentCount: Math.max(0, p.commentCount - 1),
        })),
        baseCommentsByPost: {
          ...state.baseCommentsByPost,
          [input.postId]: (state.baseCommentsByPost[input.postId] ?? []).filter(
            (c) => c.id !== tempId,
          ),
        },
      }));
      throw err;
    }
  },

  syncAuthorProfile: (user) => {
    set((state) => {
      const updateAuthorInList = (list: CommentWithAuthor[]) =>
        list.map((c) => (c.authorId === user.id ? { ...c, author: user } : c));

      const nextBaseComments: Record<string, CommentWithAuthor[]> = {};
      for (const [pid, list] of Object.entries(state.baseCommentsByPost)) {
        nextBaseComments[pid] = updateAuthorInList(list);
      }

      const nextPostsById: Record<string, FeedPost> = {};
      for (const [pid, p] of Object.entries(state.postsById)) {
        nextPostsById[pid] = p.authorId === user.id ? { ...p, author: user } : p;
      }

      return {
        baseCommentsByPost: nextBaseComments,
        postsById: nextPostsById,
        basePosts: state.basePosts.map((p) => (p.authorId === user.id ? { ...p, author: user } : p)),
      };
    });
  },

  reset: () =>
    set({
      basePosts: [],
      postsById: {},
      baseCommentsByPost: {},
      nextCursor: null,
      loading: false,
      loadingMore: false,
      refreshing: false,
      error: null,
    }),
}));
