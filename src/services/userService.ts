import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { followService } from '@/services/followService';
import { getAvatarPublicUrl } from '@/services/storageService';
import type { Follow, User } from '@/types/models';
import { validateUsername } from '@/utils/validation';

// ─────────────────────────────────────────────────────────────────────────────
// GERÇEK KULLANICI SERVİSİ (Supabase `public.profiles` + RPC'ler)
// Profil okuma/güncelleme, sunucu taraflı Türkçe duyarsız arama,
// önerilen kullanıcılar ve N+1'siz profil sayaçları (get_profile_stats).
// ─────────────────────────────────────────────────────────────────────────────

type ProfileRow = {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_path: string | null;
  is_private: boolean;
  joined_at: string;
};

type ProfileStatsRow = {
  post_count: number;
  follower_count: number;
  following_count: number;
};

export type ProfileStats = {
  postCount: number;
  followerCount: number;
  followingCount: number;
};

export type ProfileErrorField = 'displayName' | 'username' | 'bio' | 'form';

export class ProfileError extends Error {
  constructor(public field: ProfileErrorField, message: string) {
    super(message);
    this.name = 'ProfileError';
  }
}

export type UpdateProfileInput = {
  displayName?: string;
  username?: string;
  bio?: string;
  avatarPath?: string | null;
  isPrivate?: boolean;
};

const PROFILE_COLUMNS = 'id, username, display_name, bio, avatar_path, is_private, joined_at';

function mapProfileRow(row: ProfileRow): User {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    bio: row.bio ?? undefined,
    avatarUrl: getAvatarPublicUrl(row.avatar_path),
    isPrivate: row.is_private,
    joinedAt: row.joined_at,
  };
}

export interface UserService {
  getUserById(id: string): Promise<User | null>;
  getUserByUsername(username: string): Promise<User | null>;
  getUsersByIds(ids: string[]): Promise<Record<string, User>>;
  getFollowsForViewer(viewerId: string): Promise<Follow[]>;
  getProfileStats(userId: string): Promise<ProfileStats>;
  searchUsers(query: string, viewerId?: string): Promise<User[]>;
  getSuggestedUsers(viewerId: string): Promise<User[]>;
  updateProfile(userId: string, patch: UpdateProfileInput): Promise<User>;
}

export const userService: UserService = {
  async getUserById(id) {
    if (!isSupabaseConfigured || !id) return null;

    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', id)
      .maybeSingle<ProfileRow>();

    if (error || !data) return null;
    return mapProfileRow(data);
  },

  async getUserByUsername(username) {
    if (!isSupabaseConfigured || !username.trim()) return null;

    const clean = username.trim().toLowerCase();
    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('username', clean)
      .maybeSingle<ProfileRow>();

    if (error || !data) return null;
    return mapProfileRow(data);
  },

  async getUsersByIds(ids) {
    if (!isSupabaseConfigured) return {};
    const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
    if (uniqueIds.length === 0) return {};

    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .in('id', uniqueIds)
      .returns<ProfileRow[]>();

    if (error || !data) return {};

    const map: Record<string, User> = {};
    for (const row of data) {
      map[row.id] = mapProfileRow(row);
    }
    return map;
  },

  async getFollowsForViewer(viewerId) {
    return followService.getAllFollows(viewerId);
  },

  async getProfileStats(userId) {
    if (!isSupabaseConfigured || !userId) {
      return { postCount: 0, followerCount: 0, followingCount: 0 };
    }

    const { data, error } = await supabase.rpc('get_profile_stats', { target_user_id: userId });

    const row = Array.isArray(data)
      ? (data[0] as ProfileStatsRow | undefined)
      : (data as ProfileStatsRow | null);
    if (error || !row) {
      return { postCount: 0, followerCount: 0, followingCount: 0 };
    }

    return {
      postCount: Number(row.post_count ?? 0),
      followerCount: Number(row.follower_count ?? 0),
      followingCount: Number(row.following_count ?? 0),
    };
  },

  async searchUsers(query) {
    const trimmed = query.trim();
    if (!isSupabaseConfigured || !trimmed) return [];

    // Sunucudaki search_profiles RPC'si % ve _ joker karakterlerini kaçırır
    // ve fold_turkish() ile Türkçe + büyük/küçük harf duyarsız eşleştirir.
    const { data, error } = await supabase.rpc('search_profiles', {
      search_term: trimmed,
      result_limit: 30,
    });

    if (error || !Array.isArray(data)) return [];
    return (data as ProfileRow[]).map(mapProfileRow);
  },

  async getSuggestedUsers(_viewerId) {
    if (!isSupabaseConfigured) return [];

    const { data, error } = await supabase.rpc('get_suggested_profiles', {
      result_limit: 15,
    });

    if (error || !Array.isArray(data)) return [];
    return (data as ProfileRow[]).map(mapProfileRow);
  },

  async updateProfile(userId, patch) {
    if (!isSupabaseConfigured) {
      throw new ProfileError('form', 'Supabase ayarları eksik.');
    }

    const updates: Record<string, unknown> = {};

    if (patch.username !== undefined) {
      const candidate = patch.username.trim().toLowerCase();
      const validationError = validateUsername(candidate);
      if (validationError) {
        throw new ProfileError('username', validationError);
      }
      updates.username = candidate;
    }

    if (patch.displayName !== undefined) {
      const cleaned = patch.displayName.trim();
      if (!cleaned) {
        throw new ProfileError('displayName', 'Görünen adını yaz.');
      }
      if (cleaned.length > 40) {
        throw new ProfileError('displayName', 'Görünen ad en fazla 40 karakter olabilir.');
      }
      updates.display_name = cleaned;
    }

    if (patch.bio !== undefined) {
      const cleanedBio = patch.bio.trim();
      if (cleanedBio.length > 150) {
        throw new ProfileError('bio', 'Biyografi en fazla 150 karakter olabilir.');
      }
      updates.bio = cleanedBio || null;
    }

    if (patch.avatarPath !== undefined) {
      updates.avatar_path = patch.avatarPath;
    }

    if (patch.isPrivate !== undefined) {
      updates.is_private = patch.isPrivate;
    }

    if (Object.keys(updates).length === 0) {
      const current = await this.getUserById(userId);
      if (!current) throw new ProfileError('form', 'Profil bulunamadı.');
      return current;
    }

    const { data, error } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', userId)
      .select(PROFILE_COLUMNS)
      .single<ProfileRow>();

    if (error) {
      if (error.code === '23505' || error.message.toLowerCase().includes('profiles_username_lower_uidx')) {
        throw new ProfileError('username', 'Bu kullanıcı adı alınmış.');
      }
      if (error.message.toLowerCase().includes('network') || error.message.toLowerCase().includes('fetch')) {
        throw new ProfileError('form', 'İnternet bağlantısı kurulamadı. Tekrar dene.');
      }
      throw new ProfileError('form', 'Profil güncellenemedi. Lütfen tekrar dene.');
    }

    return mapProfileRow(data);
  },
};
