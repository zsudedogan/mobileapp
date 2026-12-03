import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { AddCommentInput, postService } from '@/services/postService';
import type { CommentWithAuthor, FeedPost, User } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// FEED DURUM YÖNETİMİ (Zustand + AsyncStorage)
// Mock veriler değişmeden kalır; kullanıcının beğeni ve yorum etkileşimleri
// iyimser (optimistic) olarak üstüne uygulanır ve AsyncStorage'da saklanır.
// ─────────────────────────────────────────────────────────────────────────────
type FeedState = {
  basePosts: FeedPost[];
  postsById: Record<string, FeedPost>;
  baseCommentsByPost: Record<string, CommentWithAuthor[]>;
  loading: boolean;
  refreshing: boolean;
  error: string | null;

  // Kalıcı kullanıcı etkileşimleri (AsyncStorage)
  likedByUser: Record<string, Record<string, boolean>>;
  addedComments: Record<string, CommentWithAuthor[]>;

  loadFeed: (viewerId: string, options?: { refresh?: boolean }) => Promise<void>;
  loadPostDetail: (postId: string, viewerId?: string) => Promise<void>;
  prependPost: (post: FeedPost) => void;
  toggleLike: (postId: string, viewerId: string) => Promise<void>;
  addComment: (input: AddCommentInput) => Promise<void>;
  syncAuthorProfile: (user: User) => void;
};

export function applyPostInteractions(
  post: FeedPost,
  viewerId: string | undefined,
  likedByUser: Record<string, Record<string, boolean>>,
  addedComments: Record<string, CommentWithAuthor[]>,
): FeedPost {
  const liked = viewerId ? Boolean(likedByUser[viewerId]?.[post.id]) : false;
  const extraComments = addedComments[post.id]?.length ?? 0;

  return {
    ...post,
    likedByMe: liked,
    likeCount: post.likeCount + (liked ? 1 : 0),
    commentCount: post.commentCount + extraComments,
  };
}

export function mergePostComments(
  postId: string,
  baseCommentsByPost: Record<string, CommentWithAuthor[]>,
  addedComments: Record<string, CommentWithAuthor[]>,
): CommentWithAuthor[] {
  const base = baseCommentsByPost[postId] ?? [];
  const added = addedComments[postId] ?? [];
  return [...base, ...added].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

export const useFeedStore = create<FeedState>()(
  persist(
    (set, get) => ({
      basePosts: [],
      postsById: {},
      baseCommentsByPost: {},
      loading: false,
      refreshing: false,
      error: null,
      likedByUser: {},
      addedComments: {},

      loadFeed: async (viewerId, options) => {
        const isRefresh = Boolean(options?.refresh);
        set(isRefresh ? { refreshing: true, error: null } : { loading: true, error: null });

        try {
          const posts = await postService.getFeed(viewerId);
          set((state) => {
            const nextById = { ...state.postsById };
            for (const p of posts) nextById[p.id] = p;
            return {
              basePosts: posts,
              postsById: nextById,
              loading: false,
              refreshing: false,
            };
          });
        } catch {
          set({
            loading: false,
            refreshing: false,
            error: 'Akış yüklenirken bir sorun oluştu.',
          });
        }
      },

      loadPostDetail: async (postId, viewerId) => {
        const [post, comments] = await Promise.all([
          postService.getPost(postId, viewerId),
          postService.getComments(postId),
        ]);

        set((state) => ({
          postsById: post ? { ...state.postsById, [postId]: post } : state.postsById,
          baseCommentsByPost: { ...state.baseCommentsByPost, [postId]: comments },
        }));
      },

      prependPost: (post) => {
        set((state) => ({
          basePosts: [post, ...state.basePosts.filter((p) => p.id !== post.id)],
          postsById: { ...state.postsById, [post.id]: post },
        }));
      },

      toggleLike: async (postId, viewerId) => {
        const prevUserLikes = get().likedByUser[viewerId] ?? {};
        const prevLiked = Boolean(prevUserLikes[postId]);
        const nextLiked = !prevLiked;

        // İyimser güncelleme
        set((state) => ({
          likedByUser: {
            ...state.likedByUser,
            [viewerId]: {
              ...(state.likedByUser[viewerId] ?? {}),
              [postId]: nextLiked,
            },
          },
        }));

        try {
          await postService.toggleLike(postId, viewerId, nextLiked);
        } catch {
          // Hata durumunda geri al
          set((state) => ({
            likedByUser: {
              ...state.likedByUser,
              [viewerId]: {
                ...(state.likedByUser[viewerId] ?? {}),
                [postId]: prevLiked,
              },
            },
          }));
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
          addedComments: {
            ...state.addedComments,
            [input.postId]: [...(state.addedComments[input.postId] ?? []), optimisticComment],
          },
        }));

        try {
          const saved = await postService.addComment({ ...input, text: trimmed });
          set((state) => ({
            addedComments: {
              ...state.addedComments,
              [input.postId]: (state.addedComments[input.postId] ?? []).map((c) =>
                c.id === tempId ? saved : c,
              ),
            },
          }));
        } catch (err) {
          // Hata durumunda iyimser yorumu geri al
          set((state) => ({
            addedComments: {
              ...state.addedComments,
              [input.postId]: (state.addedComments[input.postId] ?? []).filter((c) => c.id !== tempId),
            },
          }));
          throw err;
        }
      },

      syncAuthorProfile: (user) => {
        set((state) => {
          const updateAuthorInList = (list: CommentWithAuthor[]) =>
            list.map((c) => (c.authorId === user.id ? { ...c, author: user } : c));

          const nextAdded: Record<string, CommentWithAuthor[]> = {};
          for (const [pid, list] of Object.entries(state.addedComments)) {
            nextAdded[pid] = updateAuthorInList(list);
          }

          const nextBaseComments: Record<string, CommentWithAuthor[]> = {};
          for (const [pid, list] of Object.entries(state.baseCommentsByPost)) {
            nextBaseComments[pid] = updateAuthorInList(list);
          }

          const nextPostsById: Record<string, FeedPost> = {};
          for (const [pid, p] of Object.entries(state.postsById)) {
            nextPostsById[pid] = p.authorId === user.id ? { ...p, author: user } : p;
          }

          return {
            addedComments: nextAdded,
            baseCommentsByPost: nextBaseComments,
            postsById: nextPostsById,
            basePosts: state.basePosts.map((p) => (p.authorId === user.id ? { ...p, author: user } : p)),
          };
        });
      },
    }),
    {
      name: 'feed-interactions',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        likedByUser: state.likedByUser,
        addedComments: state.addedComments,
      }),
    },
  ),
);
