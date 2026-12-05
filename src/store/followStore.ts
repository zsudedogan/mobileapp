import { create } from 'zustand';
import { followService } from '@/services/followService';
import type { Follow, User } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// TAKİP DURUM YÖNETİMİ (Zustand + Supabase followService)
// Oturum açmış kullanıcının gönderdiği ve aldığı takip ilişkilerini senkronize
// tutar; bir ekrandaki değişiklik tüm ekranlara (Home, Explore, Profil) yansır.
// ─────────────────────────────────────────────────────────────────────────────
export type FollowRelationStatus = 'none' | 'pending' | 'accepted';

export function getFollowStatus(
  follows: Follow[],
  followerId: string | undefined,
  targetUserId: string,
): FollowRelationStatus {
  if (!followerId || followerId === targetUserId) return 'none';
  const record = follows.find((f) => f.followerId === followerId && f.followingId === targetUserId);
  return record ? record.status : 'none';
}

export function getFollowerIds(follows: Follow[], userId: string): string[] {
  return follows
    .filter((f) => f.followingId === userId && f.status === 'accepted')
    .map((f) => f.followerId);
}

export function getFollowingIds(follows: Follow[], userId: string): string[] {
  return follows
    .filter((f) => f.followerId === userId && f.status === 'accepted')
    .map((f) => f.followingId);
}

export function getPendingIncomingIds(follows: Follow[], ownerId: string): string[] {
  return follows
    .filter((f) => f.followingId === ownerId && f.status === 'pending')
    .map((f) => f.followerId);
}

type FollowState = {
  follows: Follow[];
  loadedForViewerId: string | null;
  loading: boolean;
  loadFollows: (viewerId: string) => Promise<void>;
  followUser: (followerId: string, targetUser: Pick<User, 'id' | 'isPrivate'>) => Promise<void>;
  unfollowUser: (followerId: string, targetUserId: string) => Promise<void>;
  acceptRequest: (requesterId: string, ownerId: string) => Promise<void>;
  rejectRequest: (requesterId: string, ownerId: string) => Promise<void>;
  reset: () => void;
};

export const useFollowStore = create<FollowState>()((set) => ({
  follows: [],
  loadedForViewerId: null,
  loading: false,

  loadFollows: async (viewerId) => {
    set({ loading: true });
    try {
      const follows = await followService.getAllFollows(viewerId);
      set({ follows, loadedForViewerId: viewerId, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  followUser: async (followerId, targetUser) => {
    const follows = await followService.follow(followerId, targetUser);
    set({ follows, loadedForViewerId: followerId });
  },

  unfollowUser: async (followerId, targetUserId) => {
    const follows = await followService.unfollow(followerId, targetUserId);
    set({ follows, loadedForViewerId: followerId });
  },

  acceptRequest: async (requesterId, ownerId) => {
    const follows = await followService.acceptRequest(requesterId, ownerId);
    set({ follows, loadedForViewerId: ownerId });
  },

  rejectRequest: async (requesterId, ownerId) => {
    const follows = await followService.rejectRequest(requesterId, ownerId);
    set({ follows, loadedForViewerId: ownerId });
  },

  reset: () => set({ follows: [], loadedForViewerId: null, loading: false }),
}));
