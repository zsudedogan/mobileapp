import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { getAvatarPublicUrl, storageService } from '@/services/storageService';
import type {
  CommentWithAuthor,
  ExplorePostItem,
  ExplorePostsPage,
  FeedPost,
  PostType,
  User,
} from '@/types/models';
import { isQuestionRequiredForType } from '@/utils/postType';

// ─────────────────────────────────────────────────────────────────────────────
// GERÇEK GÖNDERİ, YORUM VE BEĞENİ SERVİSİ (Supabase + Özel post-images Bucket)
// Tüm erişim kuralları veritabanında RLS + can_view_user_content() ile zorlanır.
// Feed ve Explore tek sorguluk RPC'ler ve keyset (created_at, id) cursor
// sayfalamasıyla çalışır (N+1 sorgu yok).
// ─────────────────────────────────────────────────────────────────────────────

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
  onProgress?: (label: string) => void;
};

export type UpdatePostInput = {
  postId: string;
  type: PostType;
  caption: string;
  question?: string;
};

export type FeedPostsOptions = {
  cursor?: string | null;
  limit?: number;
};

export type FeedPostsPage = {
  items: FeedPost[];
  nextCursor: string | null;
};

export type ExplorePostsOptions = {
  type?: PostType;
  cursor?: string | null;
  limit?: number;
};

type RpcPostRow = {
  id: string;
  author_id: string;
  type: PostType;
  caption: string;
  question: string | null;
  created_at: string;
  author_username: string;
  author_display_name: string;
  author_avatar_path: string | null;
  author_bio: string | null;
  author_is_private: boolean;
  author_joined_at: string;
  image_paths: string[] | null;
  like_count: number;
  comment_count: number;
  liked_by_me: boolean;
};

type CommentAuthorRow = {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_path: string | null;
  is_private: boolean;
  joined_at: string;
};

type CommentRow = {
  id: string;
  post_id: string;
  author_id: string;
  body: string;
  is_suggestion: boolean;
  created_at: string;
  author: CommentAuthorRow | null;
};

export interface PostService {
  getFeed(viewerId: string): Promise<FeedPost[]>;
  getFeedPage(viewerId: string, options?: FeedPostsOptions): Promise<FeedPostsPage>;
  getExplorePosts(viewerId: string, options?: ExplorePostsOptions): Promise<ExplorePostsPage>;
  getPost(id: string, viewerId?: string): Promise<FeedPost | null>;
  getPostsByAuthor(authorId: string, viewerId?: string): Promise<FeedPost[]>;
  createPost(input: CreatePostInput): Promise<FeedPost>;
  updatePost(input: UpdatePostInput): Promise<{ caption: string; question?: string }>;
  deletePost(postId: string, imagePaths?: string[]): Promise<void>;
  toggleLike(postId: string, userId: string, nextLiked: boolean): Promise<{ liked: boolean }>;
  getComments(postId: string): Promise<CommentWithAuthor[]>;
  addComment(input: AddCommentInput): Promise<CommentWithAuthor>;
  deleteComment(commentId: string): Promise<void>;
}

const EXPLORE_ASPECT_RATIOS = [0.72, 0.94, 0.68, 1.0, 0.78, 0.86];

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

// React Native'de crypto.randomUUID her zaman bulunmayabildiği için standart RFC 4122 v4 UUID üretici.
function generateUuidV4(): string {
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function encodeCursor(createdAt: string, id: string): string {
  return `${createdAt}|${id}`;
}

function decodeCursor(cursor: string | null | undefined): { createdAt: string | null; id: string | null } {
  if (!cursor) return { createdAt: null, id: null };
  const sep = cursor.indexOf('|');
  if (sep < 1) return { createdAt: null, id: null };
  return {
    createdAt: cursor.slice(0, sep),
    id: cursor.slice(sep + 1),
  };
}

function mapNetworkError(error: { message?: string } | null, fallback: string): Error {
  const msg = (error?.message ?? '').toLowerCase();
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('timeout')) {
    return new Error('İnternet bağlantısı kurulamadı. Bağlantını kontrol edip tekrar dene.');
  }
  return new Error(fallback);
}

async function hydrateRpcRows(rows: RpcPostRow[]): Promise<FeedPost[]> {
  if (rows.length === 0) return [];

  const allPaths: string[] = [];
  for (const row of rows) {
    if (Array.isArray(row.image_paths)) {
      for (const p of row.image_paths) {
        if (p) allPaths.push(p);
      }
    }
  }

  // Tüm özel bucket fotoğraf yolları tek toplu çağrıyla imzalı URL'ye çevrilir (bellek önbellekli).
  const signedMap = await storageService.getSignedPostImageUrls(allPaths);

  return rows.map((row) => {
    const rawPaths = Array.isArray(row.image_paths) ? row.image_paths.filter(Boolean) : [];
    const imagePaths: string[] = [];
    const imageUrls: string[] = [];

    for (const p of rawPaths) {
      const signed = signedMap[p];
      if (signed) {
        imagePaths.push(p);
        imageUrls.push(signed);
      }
    }

    return {
      id: row.id,
      authorId: row.author_id,
      type: row.type,
      imageUrls,
      imagePaths,
      caption: row.caption ?? '',
      question: row.question ?? undefined,
      likeCount: Number(row.like_count ?? 0),
      commentCount: Number(row.comment_count ?? 0),
      likedByMe: Boolean(row.liked_by_me),
      createdAt: row.created_at,
      author: {
        id: row.author_id,
        username: row.author_username,
        displayName: row.author_display_name,
        avatarUrl: getAvatarPublicUrl(row.author_avatar_path),
        bio: row.author_bio ?? undefined,
        isPrivate: Boolean(row.author_is_private),
        joinedAt: row.author_joined_at,
      },
    };
  });
}

function mapCommentRow(row: CommentRow): CommentWithAuthor | null {
  if (!row.author) return null;
  return {
    id: row.id,
    postId: row.post_id,
    authorId: row.author_id,
    text: row.body,
    isSuggestion: Boolean(row.is_suggestion),
    createdAt: row.created_at,
    author: {
      id: row.author.id,
      username: row.author.username,
      displayName: row.author.display_name,
      bio: row.author.bio ?? undefined,
      avatarUrl: getAvatarPublicUrl(row.author.avatar_path),
      isPrivate: Boolean(row.author.is_private),
      joinedAt: row.author.joined_at,
    },
  };
}

export const postService: PostService = {
  async getFeedPage(_viewerId, options) {
    if (!isSupabaseConfigured) return { items: [], nextCursor: null };

    const limit = Math.max(1, Math.min(options?.limit ?? 15, 40));
    const { createdAt, id } = decodeCursor(options?.cursor);

    const { data, error } = await supabase.rpc('get_feed_posts', {
      cursor_created_at: createdAt,
      cursor_id: id,
      page_limit: limit + 1, // Bir sonraki sayfa var mı anlamak için +1 çekilir.
    });

    if (error) {
      throw mapNetworkError(error, 'Akış yüklenirken bir sorun oluştu.');
    }

    const rows = Array.isArray(data) ? (data as RpcPostRow[]) : [];
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const items = await hydrateRpcRows(pageRows);
    const last = pageRows[pageRows.length - 1];

    return {
      items,
      nextCursor: hasMore && last ? encodeCursor(last.created_at, last.id) : null,
    };
  },

  async getFeed(viewerId) {
    const page = await this.getFeedPage(viewerId, { limit: 20 });
    return page.items;
  },

  async getExplorePosts(_viewerId, options) {
    if (!isSupabaseConfigured) return { items: [], nextCursor: null, total: 0 };

    const limit = Math.max(1, Math.min(options?.limit ?? 12, 40));
    const { createdAt, id } = decodeCursor(options?.cursor);

    const { data, error } = await supabase.rpc('get_explore_posts', {
      filter_type: options?.type ?? null,
      cursor_created_at: createdAt,
      cursor_id: id,
      page_limit: limit + 1,
    });

    if (error) {
      throw mapNetworkError(error, 'Keşif gönderileri yüklenemedi.');
    }

    const rows = Array.isArray(data) ? (data as RpcPostRow[]) : [];
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const hydrated = await hydrateRpcRows(pageRows);
    const last = pageRows[pageRows.length - 1];

    const items: ExplorePostItem[] = hydrated
      .filter((p) => p.imageUrls.length > 0)
      .map((post) => ({
        post,
        aspectRatio: EXPLORE_ASPECT_RATIOS[stableHash(post.id) % EXPLORE_ASPECT_RATIOS.length],
      }));

    return {
      items,
      nextCursor: hasMore && last ? encodeCursor(last.created_at, last.id) : null,
      total: items.length,
    };
  },

  async getPost(id) {
    if (!isSupabaseConfigured || !id) return null;

    const { data, error } = await supabase.rpc('get_post_detail', {
      target_post_id: id,
    });

    if (error || !Array.isArray(data) || data.length === 0) return null;
    const hydrated = await hydrateRpcRows([data[0] as RpcPostRow]);
    return hydrated[0] ?? null;
  },

  async getPostsByAuthor(authorId) {
    if (!isSupabaseConfigured || !authorId) return [];

    const { data, error } = await supabase.rpc('get_user_posts', {
      target_user_id: authorId,
      page_limit: 60,
    });

    if (error || !Array.isArray(data)) return [];
    return hydrateRpcRows(data as RpcPostRow[]);
  },

  async createPost({ author, type, imageUris, caption, question, onProgress }) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase ayarları eksik.');
    }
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

    const postId = generateUuidV4();
    let uploadedPaths: string[] = [];
    let postInserted = false;

    try {
      // 1) Önce tüm fotoğrafları özel `post-images` bucket'ına yükle ({authorId}/{postId}/{n}.jpg)
      onProgress?.(
        imageUris.length > 1
          ? `${imageUris.length} fotoğraf hazırlanıp yükleniyor…`
          : 'Fotoğraf hazırlanıp yükleniyor…',
      );
      uploadedPaths = await storageService.uploadPostImages(author.id, postId, imageUris);

      // 2) Gönderi kaydını oluştur
      onProgress?.('Gönderi kaydediliyor…');
      const { data: postRow, error: postError } = await supabase
        .from('posts')
        .insert({
          id: postId,
          author_id: author.id,
          type,
          caption: cleanedCaption,
          question: cleanedQuestion || null,
        })
        .select('id, created_at')
        .single<{ id: string; created_at: string }>();

      if (postError || !postRow) {
        throw mapNetworkError(postError, 'Gönderi kaydedilemedi. Lütfen tekrar dene.');
      }
      postInserted = true;

      // 3) Fotoğraf yollarını post_images tablosuna kaydet
      const imageRows = uploadedPaths.map((path, position) => ({
        post_id: postId,
        path,
        position,
      }));
      const { error: imagesError } = await supabase.from('post_images').insert(imageRows);
      if (imagesError) {
        throw mapNetworkError(imagesError, 'Gönderi fotoğrafları kaydedilemedi. Lütfen tekrar dene.');
      }

      // 4) Yeni yüklenen fotoğraflar için imzalı URL'leri al ve FeedPost döndür
      const signedMap = await storageService.getSignedPostImageUrls(uploadedPaths);
      const imageUrls = uploadedPaths.map((p) => signedMap[p]).filter(Boolean);

      return {
        id: postRow.id,
        authorId: author.id,
        author,
        type,
        imageUrls,
        imagePaths: uploadedPaths,
        caption: cleanedCaption,
        question: cleanedQuestion || undefined,
        likeCount: 0,
        commentCount: 0,
        likedByMe: false,
        createdAt: postRow.created_at,
      };
    } catch (err) {
      // Hata olursa yarım kalan gönderi satırını ve yüklenmiş dosyaları temizle.
      if (postInserted) {
        await supabase.from('posts').delete().eq('id', postId);
      }
      if (uploadedPaths.length > 0) {
        await storageService.deletePostImages(uploadedPaths);
      }
      throw err;
    }
  },

  async updatePost({ postId, type, caption, question }) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase ayarları eksik.');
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
      throw new Error('Bu gönderi türünde soru alanı boş bırakılamaz.');
    }

    const { data, error } = await supabase
      .from('posts')
      .update({
        caption: cleanedCaption,
        question: cleanedQuestion || null,
      })
      .eq('id', postId)
      .select('id, caption, question')
      .maybeSingle<{ id: string; caption: string; question: string | null }>();

    if (error) {
      throw mapNetworkError(error, 'Gönderi güncellenemedi. Tekrar dene.');
    }
    if (!data) {
      throw new Error('Yalnızca kendi gönderini düzenleyebilirsin.');
    }

    return {
      caption: data.caption ?? '',
      question: data.question ?? undefined,
    };
  },

  async deletePost(postId, imagePaths = []) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase ayarları eksik.');
    }

    // Görselleri silmeden önce eğer yol listesi gelmediyse post_images'tan al
    let pathsToRemove = imagePaths.filter(Boolean);
    if (pathsToRemove.length === 0) {
      const { data: imgRows } = await supabase
        .from('post_images')
        .select('path')
        .eq('post_id', postId);
      if (Array.isArray(imgRows)) {
        pathsToRemove = imgRows
          .map((r) => (r as { path?: string }).path)
          .filter((p): p is string => Boolean(p));
      }
    }

    // Önce veritabanından sil (RLS yalnızca gönderi sahibine izin verir).
    const { data, error } = await supabase
      .from('posts')
      .delete()
      .eq('id', postId)
      .select('id')
      .maybeSingle<{ id: string }>();

    if (error) {
      throw mapNetworkError(error, 'Gönderi silinemedi. Tekrar dene.');
    }
    if (!data) {
      throw new Error('Yalnızca kendi gönderini silebilirsin.');
    }

    // Veritabanı silinince özel bucket'taki fotoğrafları da temizle.
    if (pathsToRemove.length > 0) {
      await storageService.deletePostImages(pathsToRemove);
    }
  },

  async toggleLike(postId, userId, nextLiked) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase ayarları eksik.');
    }

    if (nextLiked) {
      const { error } = await supabase.from('post_likes').insert({
        post_id: postId,
        user_id: userId,
      });
      if (error && error.code !== '23505') {
        throw mapNetworkError(error, 'Beğeni kaydedilemedi.');
      }
      return { liked: true };
    }

    const { error } = await supabase
      .from('post_likes')
      .delete()
      .eq('post_id', postId)
      .eq('user_id', userId);

    if (error) {
      throw mapNetworkError(error, 'Beğeni kaldırılamadı.');
    }
    return { liked: false };
  },

  async getComments(postId) {
    if (!isSupabaseConfigured || !postId) return [];

    const { data, error } = await supabase
      .from('comments')
      .select(
        'id, post_id, author_id, body, is_suggestion, created_at, author:profiles!comments_author_id_fkey(id, username, display_name, bio, avatar_path, is_private, joined_at)',
      )
      .eq('post_id', postId)
      .order('created_at', { ascending: true });

    if (error || !data) return [];

    return (data as unknown as CommentRow[])
      .map(mapCommentRow)
      .filter((item): item is CommentWithAuthor => item !== null);
  },

  async addComment({ postId, author, text, isSuggestion }) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase ayarları eksik.');
    }
    const trimmed = text.trim();
    if (!trimmed) {
      throw new Error('Yorum metni boş olamaz.');
    }
    if (trimmed.length > 500) {
      throw new Error('Yorum en fazla 500 karakter olabilir.');
    }

    const { data, error } = await supabase
      .from('comments')
      .insert({
        post_id: postId,
        author_id: author.id,
        body: trimmed,
        is_suggestion: isSuggestion,
      })
      .select('id, post_id, author_id, body, is_suggestion, created_at')
      .single<{
        id: string;
        post_id: string;
        author_id: string;
        body: string;
        is_suggestion: boolean;
        created_at: string;
      }>();

    if (error || !data) {
      throw mapNetworkError(error, 'Yorum gönderilemedi. Tekrar dene.');
    }

    return {
      id: data.id,
      postId: data.post_id,
      authorId: data.author_id,
      author,
      text: data.body,
      isSuggestion: Boolean(data.is_suggestion),
      createdAt: data.created_at,
    };
  },

  async deleteComment(commentId) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase ayarları eksik.');
    }

    const { data, error } = await supabase
      .from('comments')
      .delete()
      .eq('id', commentId)
      .select('id')
      .maybeSingle<{ id: string }>();

    if (error) {
      throw mapNetworkError(error, 'Yorum silinemedi. Tekrar dene.');
    }
    if (!data) {
      throw new Error('Yalnızca kendi yorumunu silebilirsin.');
    }
  },
};
