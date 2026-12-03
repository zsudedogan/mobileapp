import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildMockFollowsForViewer, MOCK_USERS } from '@/data/mock';
import type { Follow, User } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// DEMO TAKİP SERVİSİ (AsyncStorage)
// Takip kayıtları tek doğruluk kaynağıdır; takipçi ve takip edilen sayaçları
// ayrı saklanmaz, bu listeden hesaplanır. Backend (ör. Supabase) gelince
// yalnızca bu dosya değişecek.
// ─────────────────────────────────────────────────────────────────────────────
const FOLLOWS_KEY = 'mock:follows:v1';
const SEEDED_VIEWERS_KEY = 'mock:follows:seeded_viewers:v1';

// Demo kullanıcılar arasındaki örnek takip ilişkileri (demo profillerdeki
// takipçi / takip edilen listelerinin anlamlı görünmesi için).
const DEMO_NETWORK_FOLLOWS: Follow[] = [
  { followerId: 'demo_selin', followingId: 'demo_defne', status: 'accepted' },
  { followerId: 'demo_selin', followingId: 'demo_zeynep', status: 'accepted' },
  { followerId: 'demo_defne', followingId: 'demo_selin', status: 'accepted' },
  { followerId: 'demo_defne', followingId: 'demo_ada', status: 'accepted' },
  { followerId: 'demo_mert', followingId: 'demo_selin', status: 'accepted' },
  { followerId: 'demo_mert', followingId: 'demo_defne', status: 'accepted' },
  { followerId: 'demo_zeynep', followingId: 'demo_selin', status: 'accepted' },
  { followerId: 'demo_zeynep', followingId: 'demo_ada', status: 'accepted' },
  { followerId: 'demo_ada', followingId: 'demo_selin', status: 'accepted' },
  { followerId: 'demo_ada', followingId: 'demo_mert', status: 'accepted' },
  { followerId: 'demo_deniz', followingId: 'demo_zeynep', status: 'accepted' },
];

async function readFollowsRaw(): Promise<Follow[]> {
  try {
    const raw = await AsyncStorage.getItem(FOLLOWS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Follow[]) : [];
  } catch {
    return [];
  }
}

async function writeFollowsRaw(follows: Follow[]): Promise<void> {
  await AsyncStorage.setItem(FOLLOWS_KEY, JSON.stringify(follows));
}

async function readSeededViewers(): Promise<string[]> {
  try {
    const raw = await AsyncStorage.getItem(SEEDED_VIEWERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as string[]) : [];
  } catch {
    return [];
  }
}

function mergeUniqueFollows(existing: Follow[], incoming: Follow[]): Follow[] {
  const result = [...existing];
  for (const item of incoming) {
    const exists = result.some(
      (f) => f.followerId === item.followerId && f.followingId === item.followingId,
    );
    if (!exists) result.push(item);
  }
  return result;
}

async function ensureSeeded(viewerId?: string): Promise<Follow[]> {
  let follows = await readFollowsRaw();
  let changed = false;

  if (follows.length === 0) {
    follows = [...DEMO_NETWORK_FOLLOWS];
    changed = true;
  }

  if (viewerId) {
    const seeded = await readSeededViewers();
    if (!seeded.includes(viewerId)) {
      const initialForViewer: Follow[] = [
        ...buildMockFollowsForViewer(viewerId),
        // DEMO: Yeni kullanıcının profilinde başlangıçta 2 onaylı takipçi görünmesi için.
        { followerId: 'demo_selin', followingId: viewerId, status: 'accepted' },
        { followerId: 'demo_defne', followingId: viewerId, status: 'accepted' },
      ];
      follows = mergeUniqueFollows(follows, initialForViewer);
      changed = true;
      await AsyncStorage.setItem(SEEDED_VIEWERS_KEY, JSON.stringify([...seeded, viewerId]));
    }
  }

  if (changed) {
    await writeFollowsRaw(follows);
  }

  return follows;
}

export interface FollowService {
  getAllFollows(viewerId?: string): Promise<Follow[]>;
  follow(followerId: string, targetUser: Pick<User, 'id' | 'isPrivate'>): Promise<Follow[]>;
  unfollow(followerId: string, targetUserId: string): Promise<Follow[]>;
  acceptRequest(requesterId: string, ownerId: string): Promise<Follow[]>;
  rejectRequest(requesterId: string, ownerId: string): Promise<Follow[]>;
  approveAllPendingRequests(ownerId: string): Promise<{ follows: Follow[]; approvedCount: number }>;
  seedDemoIncomingRequests(ownerId: string): Promise<{ follows: Follow[]; addedCount: number }>;
}

export const followService: FollowService = {
  async getAllFollows(viewerId) {
    return ensureSeeded(viewerId);
  },

  async follow(followerId, targetUser) {
    if (followerId === targetUser.id) return ensureSeeded(followerId);

    const follows = await ensureSeeded(followerId);
    const nextStatus: Follow['status'] = targetUser.isPrivate ? 'pending' : 'accepted';
    const existingIndex = follows.findIndex(
      (f) => f.followerId === followerId && f.followingId === targetUser.id,
    );

    const next = [...follows];
    if (existingIndex >= 0) {
      next[existingIndex] = { ...next[existingIndex], status: nextStatus };
    } else {
      next.push({ followerId, followingId: targetUser.id, status: nextStatus });
    }

    await writeFollowsRaw(next);
    return next;
  },

  async unfollow(followerId, targetUserId) {
    const follows = await ensureSeeded(followerId);
    const next = follows.filter(
      (f) => !(f.followerId === followerId && f.followingId === targetUserId),
    );
    await writeFollowsRaw(next);
    return next;
  },

  async acceptRequest(requesterId, ownerId) {
    const follows = await ensureSeeded(ownerId);
    const next = follows.map((f) =>
      f.followerId === requesterId && f.followingId === ownerId
        ? { ...f, status: 'accepted' as const }
        : f,
    );
    await writeFollowsRaw(next);
    return next;
  },

  async rejectRequest(requesterId, ownerId) {
    const follows = await ensureSeeded(ownerId);
    const next = follows.filter(
      (f) => !(f.followerId === requesterId && f.followingId === ownerId && f.status === 'pending'),
    );
    await writeFollowsRaw(next);
    return next;
  },

  async approveAllPendingRequests(ownerId) {
    const follows = await ensureSeeded(ownerId);
    let approvedCount = 0;

    const next = follows.map((f) => {
      if (f.followingId === ownerId && f.status === 'pending') {
        approvedCount += 1;
        return { ...f, status: 'accepted' as const };
      }
      return f;
    });

    if (approvedCount > 0) {
      await writeFollowsRaw(next);
    }
    return { follows: next, approvedCount };
  },

  // DEMO: Kullanıcı hesabını gizliye aldığında takip isteği onaylama/reddetme
  // akışını test edebilmesi için henüz takipçi olmayan 2 mock demo kullanıcıdan
  // bekleyen (pending) takip isteği oluşturur.
  async seedDemoIncomingRequests(ownerId) {
    const follows = await ensureSeeded(ownerId);
    const alreadyPendingCount = follows.filter(
      (f) => f.followingId === ownerId && f.status === 'pending',
    ).length;

    if (alreadyPendingCount >= 2) {
      return { follows, addedCount: 0 };
    }

    const candidates = MOCK_USERS.filter(
      (u) =>
        u.id !== ownerId &&
        !follows.some((f) => f.followerId === u.id && f.followingId === ownerId),
    ).slice(0, 2 - alreadyPendingCount);

    if (candidates.length === 0) {
      return { follows, addedCount: 0 };
    }

    const added: Follow[] = candidates.map((u) => ({
      followerId: u.id,
      followingId: ownerId,
      status: 'pending',
    }));

    const next = [...follows, ...added];
    await writeFollowsRaw(next);
    return { follows: next, addedCount: added.length };
  },
};
