import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { getAvatarPublicUrl } from '@/services/storageService';
import type { Follow, User } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// GERÇEK TAKİP SERVİSİ (Supabase `public.follows` + RLS + Sunucu Tetikleyicileri)
//
// KRİTİK GÜVENLİK KURALI:
// `follow()` çağrısında `status` istemciden GÖNDERİLMEZ. Sunucudaki
// `trg_follows_set_status_on_insert` tetikleyicisi hedef hesabın gizliliğine
// göre 'pending' veya 'accepted' değerini kendisi atar.
// Hesap gizliden herkese açığa geçince bekleyen istekler de sunucu tetikleyicisi
// (`trg_profiles_auto_approve_on_public`) tarafından otomatik onaylanır.
// ─────────────────────────────────────────────────────────────────────────────

type FollowRow = {
  follower_id: string;
  following_id: string;
  status: 'pending' | 'accepted';
  created_at: string;
};

type ProfileRow = {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_path: string | null;
  is_private: boolean;
  joined_at: string;
};

function mapFollowRow(row: FollowRow): Follow {
  return {
    followerId: row.follower_id,
    followingId: row.following_id,
    status: row.status,
  };
}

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

export interface FollowService {
  getAllFollows(viewerId: string): Promise<Follow[]>;
  getFollowListUsers(userId: string, listType: 'followers' | 'following'): Promise<User[]>;
  getPendingIncomingUsers(ownerId: string): Promise<User[]>;
  follow(followerId: string, targetUser: Pick<User, 'id' | 'isPrivate'>): Promise<Follow[]>;
  unfollow(followerId: string, targetUserId: string): Promise<Follow[]>;
  acceptRequest(requesterId: string, ownerId: string): Promise<Follow[]>;
  rejectRequest(requesterId: string, ownerId: string): Promise<Follow[]>;
}

export const followService: FollowService = {
  async getAllFollows(viewerId) {
    if (!isSupabaseConfigured || !viewerId) return [];

    const { data, error } = await supabase
      .from('follows')
      .select('follower_id, following_id, status, created_at')
      .or(`follower_id.eq.${viewerId},following_id.eq.${viewerId}`)
      .returns<FollowRow[]>();

    if (error || !data) {
      throw new Error('Takip bilgileri yüklenemedi.');
    }

    return data.map(mapFollowRow);
  },

  async getFollowListUsers(userId, listType) {
    if (!isSupabaseConfigured || !userId) return [];

    if (listType === 'followers') {
      const { data, error } = await supabase
        .from('follows')
        .select('follower:profiles!follows_follower_id_fkey(id, username, display_name, bio, avatar_path, is_private, joined_at)')
        .eq('following_id', userId)
        .eq('status', 'accepted')
        .order('created_at', { ascending: false });

      if (error || !data) return [];
      return data
        .map((row) => (row as unknown as { follower: ProfileRow | null }).follower)
        .filter((p): p is ProfileRow => Boolean(p))
        .map(mapProfileRow);
    }

    const { data, error } = await supabase
      .from('follows')
      .select('following:profiles!follows_following_id_fkey(id, username, display_name, bio, avatar_path, is_private, joined_at)')
      .eq('follower_id', userId)
      .eq('status', 'accepted')
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data
      .map((row) => (row as unknown as { following: ProfileRow | null }).following)
      .filter((p): p is ProfileRow => Boolean(p))
      .map(mapProfileRow);
  },

  async getPendingIncomingUsers(ownerId) {
    if (!isSupabaseConfigured || !ownerId) return [];

    const { data, error } = await supabase
      .from('follows')
      .select('follower:profiles!follows_follower_id_fkey(id, username, display_name, bio, avatar_path, is_private, joined_at)')
      .eq('following_id', ownerId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (error || !data) return [];
    return data
      .map((row) => (row as unknown as { follower: ProfileRow | null }).follower)
      .filter((p): p is ProfileRow => Boolean(p))
      .map(mapProfileRow);
  },

  async follow(followerId, targetUser) {
    if (!isSupabaseConfigured) throw new Error('Supabase ayarları eksik.');
    if (followerId === targetUser.id) return this.getAllFollows(followerId);

    // status bilerek gönderilmez: sunucu tetikleyicisi hedef hesabın is_private durumuna göre atar.
    const { error } = await supabase.from('follows').insert({
      follower_id: followerId,
      following_id: targetUser.id,
    });

    // Zaten kayıtlıysa (23505) sessizce güncel listeyi döndür.
    if (error && error.code !== '23505') {
      throw new Error('Takip isteği gönderilemedi. Bağlantını kontrol edip tekrar dene.');
    }

    return this.getAllFollows(followerId);
  },

  async unfollow(followerId, targetUserId) {
    if (!isSupabaseConfigured) throw new Error('Supabase ayarları eksik.');

    const { error } = await supabase
      .from('follows')
      .delete()
      .eq('follower_id', followerId)
      .eq('following_id', targetUserId);

    if (error) {
      throw new Error('Takipten çıkılamadı. Tekrar dene.');
    }

    return this.getAllFollows(followerId);
  },

  async acceptRequest(requesterId, ownerId) {
    if (!isSupabaseConfigured) throw new Error('Supabase ayarları eksik.');

    const { error } = await supabase
      .from('follows')
      .update({ status: 'accepted' })
      .eq('follower_id', requesterId)
      .eq('following_id', ownerId)
      .eq('status', 'pending');

    if (error) {
      throw new Error('Takip isteği onaylanamadı. Tekrar dene.');
    }

    return this.getAllFollows(ownerId);
  },

  async rejectRequest(requesterId, ownerId) {
    if (!isSupabaseConfigured) throw new Error('Supabase ayarları eksik.');

    const { error } = await supabase
      .from('follows')
      .delete()
      .eq('follower_id', requesterId)
      .eq('following_id', ownerId)
      .eq('status', 'pending');

    if (error) {
      throw new Error('Takip isteği reddedilemedi. Tekrar dene.');
    }

    return this.getAllFollows(ownerId);
  },
};
