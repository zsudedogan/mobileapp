import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { getAvatarPublicUrl, storageService } from '@/services/storageService';
import { userService } from '@/services/userService';
import type { Poll, PollResult, Story, StoryRing, User } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// GERÇEK STORY & ANKET SERVİSİ (Supabase + Özel story-images Bucket)
// 24 saat kuralı, gizli hesap görünürlüğü, tek oy kısıtı ve oy vermeden
// sonuç gizliliği veritabanında RLS ve güvenli RPC'lerle zorlanır.
// ─────────────────────────────────────────────────────────────────────────────

export const MAX_OVERLAY_TEXT_LENGTH = 100;
export const MAX_POLL_QUESTION_LENGTH = 80;
export const MAX_POLL_OPTION_LENGTH = 30;
export const MIN_POLL_OPTIONS = 2;
export const MAX_POLL_OPTIONS = 4;

export type CreateStoryPollInput = {
  question: string;
  options: string[];
};

export type CreateStoryInput = {
  authorId: string;
  imageUri: string;
  overlayText?: string;
  poll?: CreateStoryPollInput;
};

export interface StoryService {
  getStoryRings(viewerId: string): Promise<StoryRing[]>;
  getUserStories(targetUserId: string, viewerId: string): Promise<{ user: User; stories: Story[] } | null>;
  createStory(input: CreateStoryInput): Promise<Story>;
  deleteStory(storyId: string, imagePath?: string): Promise<void>;
  markSeen(viewerId: string, storyId: string): Promise<string[]>;
  vote(viewerId: string, storyId: string, pollId: string, optionId: string): Promise<PollResult | null>;
  getPollResults(viewerId: string, poll: Poll, ownerId: string): Promise<PollResult>;
}

type RpcPollOptionJson = {
  id: string;
  label: string;
};

type RpcStoryRow = {
  story_id: string;
  author_id: string;
  image_path: string;
  overlay_text: string | null;
  created_at: string;
  expires_at: string;
  seen: boolean;
  author_username: string;
  author_display_name: string;
  author_avatar_path: string | null;
  author_bio: string | null;
  author_is_private: boolean;
  author_joined_at: string;
  poll_id: string | null;
  poll_question: string | null;
  poll_options: RpcPollOptionJson[] | null;
};

type RpcCreateStoryRow = {
  story_id: string;
  created_at: string;
  expires_at: string;
  poll_id: string | null;
  poll_options: RpcPollOptionJson[] | null;
};

type RpcPollResultRow = {
  poll_id: string;
  question: string;
  option_id: string;
  label: string;
  opt_position: number;
  vote_count: number;
  total_votes: number;
  user_voted_option_id: string | null;
  is_owner: boolean;
  results_visible: boolean;
};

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

function mapNetworkError(error: { message?: string } | null, fallback: string): Error {
  const msg = (error?.message ?? '').toLowerCase();
  if (msg.includes('network') || msg.includes('fetch') || msg.includes('timeout')) {
    return new Error('İnternet bağlantısı kurulamadı. Bağlantını kontrol edip tekrar dene.');
  }
  return new Error(fallback);
}

function mapUserFromRow(row: RpcStoryRow): User {
  return {
    id: row.author_id,
    username: row.author_username,
    displayName: row.author_display_name,
    avatarUrl: getAvatarPublicUrl(row.author_avatar_path),
    bio: row.author_bio ?? undefined,
    isPrivate: Boolean(row.author_is_private),
    joinedAt: row.author_joined_at,
  };
}

function mapStoryFromRow(row: RpcStoryRow, signedUrl: string): Story {
  const options = Array.isArray(row.poll_options) ? row.poll_options : [];
  const poll: Poll | undefined =
    row.poll_id && row.poll_question && options.length >= MIN_POLL_OPTIONS
      ? {
          id: row.poll_id,
          question: row.poll_question,
          // Oy sayıları story listesinde dönmez; yalnızca get_poll_results RPC'sinden alınır.
          options: options.map((opt) => ({
            id: opt.id,
            label: opt.label,
            voteCount: 0,
          })),
        }
      : undefined;

  return {
    id: row.story_id,
    authorId: row.author_id,
    imageUrl: signedUrl,
    imagePath: row.image_path,
    overlayText: row.overlay_text ?? undefined,
    poll,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    seen: Boolean(row.seen),
  };
}

function mapPollResultRows(
  rows: RpcPollResultRow[],
  fallbackPoll: Poll,
  viewerId: string,
  ownerId: string,
): PollResult {
  if (rows.length === 0) {
    return {
      pollId: fallbackPoll.id,
      question: fallbackPoll.question,
      options: fallbackPoll.options.map((opt) => ({
        id: opt.id,
        label: opt.label,
        voteCount: 0,
        percentage: 0,
      })),
      totalVotes: 0,
      userVotedOptionId: null,
      isOwner: viewerId === ownerId,
    };
  }

  const first = rows[0];
  const totalVotes = Number(first.total_votes ?? 0);
  const canSeeCounts = Boolean(first.results_visible);

  return {
    pollId: first.poll_id,
    question: first.question,
    options: rows.map((row) => {
      const count = canSeeCounts ? Number(row.vote_count ?? 0) : 0;
      const percentage = canSeeCounts && totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
      return {
        id: row.option_id,
        label: row.label,
        voteCount: count,
        percentage,
      };
    }),
    totalVotes: canSeeCounts ? totalVotes : 0,
    userVotedOptionId: first.user_voted_option_id ?? null,
    isOwner: Boolean(first.is_owner),
  };
}

async function fetchPollResultFromServer(
  pollId: string,
  fallbackPoll?: Poll,
  viewerId = '',
  ownerId = '',
): Promise<PollResult | null> {
  const { data, error } = await supabase.rpc('get_poll_results', {
    target_poll_id: pollId,
  });

  if (error || !Array.isArray(data)) {
    return fallbackPoll
      ? mapPollResultRows([], fallbackPoll, viewerId, ownerId)
      : null;
  }

  const rows = data as RpcPollResultRow[];
  if (rows.length === 0) {
    return fallbackPoll
      ? mapPollResultRows([], fallbackPoll, viewerId, ownerId)
      : null;
  }

  const syntheticPoll: Poll = fallbackPoll ?? {
    id: rows[0].poll_id,
    question: rows[0].question,
    options: rows.map((r) => ({ id: r.option_id, label: r.label, voteCount: 0 })),
  };

  return mapPollResultRows(rows, syntheticPoll, viewerId, ownerId);
}

export const storyService: StoryService = {
  async getStoryRings(viewerId) {
    if (!isSupabaseConfigured || !viewerId) return [];

    // Tek RPC çağrısıyla "ben + onaylı takip ettiklerim" aktif story'leri + seen bilgisi gelir.
    const { data, error } = await supabase.rpc('get_story_rings');
    if (error) {
      throw mapNetworkError(error, 'Story akışı yüklenemedi.');
    }

    const rows = Array.isArray(data) ? (data as RpcStoryRow[]) : [];
    const imagePaths = rows.map((r) => r.image_path).filter(Boolean);
    const signedMap = await storageService.getSignedStoryImageUrls(imagePaths);

    const ringMap = new Map<string, StoryRing>();
    const orderedAuthorIds: string[] = [];

    for (const row of rows) {
      const signedUrl = signedMap[row.image_path];
      if (!signedUrl) continue;

      const story = mapStoryFromRow(row, signedUrl);
      const existing = ringMap.get(row.author_id);

      if (!existing) {
        orderedAuthorIds.push(row.author_id);
        ringMap.set(row.author_id, {
          user: mapUserFromRow(row),
          stories: [story],
          hasUnseen: !story.seen,
          latestCreatedAt: story.createdAt,
          isSelf: row.author_id === viewerId,
        });
      } else {
        existing.stories.push(story);
        if (!story.seen) existing.hasUnseen = true;
        existing.latestCreatedAt = story.createdAt;
      }
    }

    const rings = orderedAuthorIds
      .map((id) => ringMap.get(id))
      .filter((r): r is StoryRing => Boolean(r));

    // Kullanıcının aktif story'si olmasa bile ilk sırada "Hikayen (+)" halkasını göster.
    const hasSelfRing = rings.some((r) => r.isSelf);
    if (!hasSelfRing) {
      const selfUser = await userService.getUserById(viewerId);
      if (selfUser) {
        rings.unshift({
          user: selfUser,
          stories: [],
          hasUnseen: false,
          latestCreatedAt: null,
          isSelf: true,
        });
      }
    }

    return rings;
  },

  async getUserStories(targetUserId, _viewerId) {
    if (!isSupabaseConfigured || !targetUserId) return null;

    const { data, error } = await supabase.rpc('get_user_stories', {
      target_user_id: targetUserId,
    });

    if (error || !Array.isArray(data) || data.length === 0) {
      return null;
    }

    const rows = data as RpcStoryRow[];
    const signedMap = await storageService.getSignedStoryImageUrls(
      rows.map((r) => r.image_path).filter(Boolean),
    );

    const stories = rows
      .map((row) => {
        const signedUrl = signedMap[row.image_path];
        return signedUrl ? mapStoryFromRow(row, signedUrl) : null;
      })
      .filter((s): s is Story => s !== null);

    if (stories.length === 0) return null;

    return {
      user: mapUserFromRow(rows[0]),
      stories,
    };
  },

  async createStory({ authorId, imageUri, overlayText, poll }) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase ayarları eksik.');
    }
    if (!imageUri) {
      throw new Error('Story paylaşmak için bir fotoğraf seçmelisin.');
    }

    const cleanedOverlay = overlayText?.trim() ?? '';
    if (cleanedOverlay.length > MAX_OVERLAY_TEXT_LENGTH) {
      throw new Error(`Üst yazı en fazla ${MAX_OVERLAY_TEXT_LENGTH} karakter olabilir.`);
    }

    let cleanedQuestion: string | null = null;
    let cleanedOptions: string[] | null = null;

    if (poll) {
      const q = poll.question.trim();
      if (!q) {
        throw new Error('Anket sorusunu yazmalısın.');
      }
      if (q.length > MAX_POLL_QUESTION_LENGTH) {
        throw new Error(`Anket sorusu en fazla ${MAX_POLL_QUESTION_LENGTH} karakter olabilir.`);
      }
      if (poll.options.length < MIN_POLL_OPTIONS || poll.options.length > MAX_POLL_OPTIONS) {
        throw new Error(`Ankette ${MIN_POLL_OPTIONS} ile ${MAX_POLL_OPTIONS} arasında seçenek olmalı.`);
      }

      const opts = poll.options.map((o) => o.trim());
      if (opts.some((o) => !o)) {
        throw new Error('Boş anket seçeneği bırakılamaz.');
      }
      if (opts.some((o) => o.length > MAX_POLL_OPTION_LENGTH)) {
        throw new Error(`Her anket seçeneği en fazla ${MAX_POLL_OPTION_LENGTH} karakter olabilir.`);
      }

      cleanedQuestion = q;
      cleanedOptions = opts;
    }

    const storyId = generateUuidV4();
    let uploadedPath: string | null = null;

    try {
      // 1) Önce görseli özel `story-images` bucket'ına yükle ({authorId}/{storyId}.jpg)
      uploadedPath = await storageService.uploadStoryImage(authorId, storyId, imageUri);

      // 2) Story + isteğe bağlı anket + 2–4 seçenek tek veritabanı işleminde oluşturulur.
      const { data, error } = await supabase.rpc('create_story_with_poll', {
        p_story_id: storyId,
        p_image_path: uploadedPath,
        p_overlay_text: cleanedOverlay || null,
        p_poll_question: cleanedQuestion,
        p_poll_options: cleanedOptions,
      });

      if (error || !Array.isArray(data) || data.length === 0) {
        throw mapNetworkError(error, 'Story kaydedilemedi. Lütfen tekrar dene.');
      }

      const created = data[0] as RpcCreateStoryRow;
      const signedMap = await storageService.getSignedStoryImageUrls([uploadedPath]);
      const signedUrl = signedMap[uploadedPath] ?? imageUri;

      const pollOptions = Array.isArray(created.poll_options) ? created.poll_options : [];
      const createdPoll: Poll | undefined =
        created.poll_id && cleanedQuestion && pollOptions.length >= MIN_POLL_OPTIONS
          ? {
              id: created.poll_id,
              question: cleanedQuestion,
              options: pollOptions.map((o) => ({
                id: o.id,
                label: o.label,
                voteCount: 0,
              })),
            }
          : undefined;

      return {
        id: created.story_id,
        authorId,
        imageUrl: signedUrl,
        imagePath: uploadedPath,
        overlayText: cleanedOverlay || undefined,
        poll: createdPoll,
        createdAt: created.created_at,
        expiresAt: created.expires_at,
        seen: false,
      };
    } catch (err) {
      // Hata olursa yüklenen görseli temizle.
      if (uploadedPath) {
        await storageService.deleteStoryImage(uploadedPath);
      }
      throw err;
    }
  },

  async deleteStory(storyId, imagePath) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase ayarları eksik.');
    }

    let pathToRemove = imagePath;
    if (!pathToRemove) {
      const { data: row } = await supabase
        .from('stories')
        .select('image_path')
        .eq('id', storyId)
        .maybeSingle<{ image_path: string }>();
      pathToRemove = row?.image_path;
    }

    const { data, error } = await supabase
      .from('stories')
      .delete()
      .eq('id', storyId)
      .select('id')
      .maybeSingle<{ id: string }>();

    if (error) {
      throw mapNetworkError(error, 'Story silinemedi. Tekrar dene.');
    }
    if (!data) {
      throw new Error('Yalnızca kendi story’ni silebilirsin.');
    }

    if (pathToRemove) {
      await storageService.deleteStoryImage(pathToRemove);
    }
  },

  async markSeen(viewerId, storyId) {
    if (!isSupabaseConfigured || !viewerId || !storyId) return [];

    await supabase
      .from('story_views')
      .upsert(
        { story_id: storyId, viewer_id: viewerId },
        { onConflict: 'story_id,viewer_id', ignoreDuplicates: true },
      );

    return [storyId];
  },

  async vote(viewerId, _storyId, pollId, optionId) {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase ayarları eksik.');
    }

    const { error } = await supabase.from('poll_votes').insert({
      poll_id: pollId,
      user_id: viewerId,
      option_id: optionId,
    });

    // 23505 = benzersiz kısıt ihlali ("zaten oy verdin") → hata yerine gerçek sonuçları göster.
    if (error && error.code !== '23505') {
      if (error.code === '42501') {
        throw new Error('Bu ankette oy kullanılamıyor (süresi dolmuş veya kendi anketin olabilir).');
      }
      throw mapNetworkError(error, 'Oy kaydedilemedi. Tekrar dene.');
    }

    return fetchPollResultFromServer(pollId, undefined, viewerId);
  },

  async getPollResults(viewerId, poll, ownerId) {
    if (!isSupabaseConfigured) {
      return mapPollResultRows([], poll, viewerId, ownerId);
    }

    const result = await fetchPollResultFromServer(poll.id, poll, viewerId, ownerId);
    return result ?? mapPollResultRows([], poll, viewerId, ownerId);
  },
};
