import AsyncStorage from '@react-native-async-storage/async-storage';
import { MOCK_USERS } from '@/data/mock';
import { followService } from '@/services/followService';
import type { Follow, User } from '@/types/models';
import { validateUsername } from '@/utils/validation';

// ─────────────────────────────────────────────────────────────────────────────
// DEMO KULLANICI SERVİSİ: Mock kullanıcıları ve bu cihazda oluşturulan yerel
// demo hesapları yönetir. Backend gelince yalnızca bu dosya değişir.
// ─────────────────────────────────────────────────────────────────────────────
const ACCOUNTS_KEY = 'mock:accounts';

type StoredAccount = { user: User; email: string; password: string };

export type ProfileErrorField = 'displayName' | 'username' | 'bio' | 'form';

export class ProfileError extends Error {
  constructor(public field: ProfileErrorField, message: string) {
    super(message);
  }
}

export type UpdateProfileInput = {
  displayName?: string;
  username?: string;
  bio?: string;
  avatarUrl?: string;
  isPrivate?: boolean;
};

async function loadLocalAccounts(): Promise<StoredAccount[]> {
  try {
    const raw = await AsyncStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

async function saveLocalAccounts(accounts: StoredAccount[]): Promise<void> {
  await AsyncStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export interface UserService {
  getUserById(id: string): Promise<User | null>;
  getUserByUsername(username: string): Promise<User | null>;
  getUsersByIds(ids: string[]): Promise<Record<string, User>>;
  getFollowsForViewer(viewerId: string): Promise<Follow[]>;
  searchUsers(query: string, viewerId?: string): Promise<User[]>;
  getSuggestedUsers(viewerId: string): Promise<User[]>;
  updateProfile(userId: string, patch: UpdateProfileInput): Promise<User>;
}

// Türkçe karakter ve büyük/küçük harf duyarsız arama için katlama yardımcısı.
function foldTurkish(text: string): string {
  return text
    .replace(/İ/g, 'i')
    .replace(/I/g, 'i')
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .trim();
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const userService: UserService = {
  async getUserById(id) {
    const fromMock = MOCK_USERS.find((u) => u.id === id);
    if (fromMock) return fromMock;

    const accounts = await loadLocalAccounts();
    return accounts.find((a) => a.user?.id === id)?.user ?? null;
  },

  async getUserByUsername(username) {
    const normalized = username.trim().toLowerCase();
    const fromMock = MOCK_USERS.find((u) => u.username.toLowerCase() === normalized);
    if (fromMock) return fromMock;

    const accounts = await loadLocalAccounts();
    return accounts.find((a) => a.user?.username.toLowerCase() === normalized)?.user ?? null;
  },

  async getUsersByIds(ids) {
    const uniqueIds = Array.from(new Set(ids));
    const localUsers = (await loadLocalAccounts()).map((a) => a.user).filter(Boolean);
    const all = [...MOCK_USERS, ...localUsers];
    const map: Record<string, User> = {};

    for (const id of uniqueIds) {
      const found = all.find((u) => u.id === id);
      if (found) map[id] = found;
    }
    return map;
  },

  async getFollowsForViewer(viewerId) {
    return followService.getAllFollows(viewerId);
  },

  async searchUsers(query, viewerId) {
    const needle = foldTurkish(query);
    if (!needle) return [];

    await wait(140);
    const localUsers = (await loadLocalAccounts()).map((a) => a.user).filter(Boolean);
    const seenIds = new Set<string>();
    const allUsers: User[] = [];

    for (const u of [...localUsers, ...MOCK_USERS]) {
      if (!seenIds.has(u.id)) {
        seenIds.add(u.id);
        allUsers.push(u);
      }
    }

    const matches = allUsers.filter((u) => {
      const usernameFolded = foldTurkish(u.username);
      const displayFolded = foldTurkish(u.displayName);
      return usernameFolded.includes(needle) || displayFolded.includes(needle);
    });

    // Önce kullanıcı adı/görünen adı arananla başlayanlar; kendi hesabın eşleşirse görünür kalır.
    return matches.sort((a, b) => {
      if (viewerId && a.id === viewerId) return -1;
      if (viewerId && b.id === viewerId) return 1;
      const aStarts =
        foldTurkish(a.username).startsWith(needle) || foldTurkish(a.displayName).startsWith(needle);
      const bStarts =
        foldTurkish(b.username).startsWith(needle) || foldTurkish(b.displayName).startsWith(needle);
      if (aStarts !== bStarts) return aStarts ? -1 : 1;
      return a.username.localeCompare(b.username, 'tr');
    });
  },

  async getSuggestedUsers(viewerId) {
    await wait(140);
    const [follows, localAccounts] = await Promise.all([
      followService.getAllFollows(viewerId),
      loadLocalAccounts(),
    ]);

    const acceptedFollowingIds = new Set(
      follows
        .filter((f) => f.followerId === viewerId && f.status === 'accepted')
        .map((f) => f.followingId),
    );

    const seenIds = new Set<string>();
    const candidates: User[] = [];
    for (const u of [...MOCK_USERS, ...localAccounts.map((a) => a.user).filter(Boolean)]) {
      if (u.id === viewerId) continue;
      if (acceptedFollowingIds.has(u.id)) continue;
      if (seenIds.has(u.id)) continue;
      seenIds.add(u.id);
      candidates.push(u);
    }

    // Yeni katılanlar (joinedAt en yeni) önce gelir.
    return candidates.sort((a, b) => {
      const timeA = a.joinedAt ? new Date(a.joinedAt).getTime() : 0;
      const timeB = b.joinedAt ? new Date(b.joinedAt).getTime() : 0;
      if (timeA !== timeB) return timeB - timeA;
      return a.username.localeCompare(b.username, 'tr');
    });
  },

  async updateProfile(userId, patch) {
    const accounts = await loadLocalAccounts();
    const index = accounts.findIndex((a) => a.user?.id === userId);
    if (index < 0) {
      throw new ProfileError('form', 'Kullanıcı kaydı bulunamadı.');
    }

    const current = accounts[index].user;
    let nextUsername = current.username;

    if (patch.username !== undefined) {
      const candidate = patch.username.trim().toLowerCase();
      const validationError = validateUsername(candidate);
      if (validationError) {
        throw new ProfileError('username', validationError);
      }

      if (candidate !== current.username.toLowerCase()) {
        const takenByMock = MOCK_USERS.some((u) => u.username.toLowerCase() === candidate);
        const takenByLocal = accounts.some(
          (a) => a.user.id !== userId && a.user.username.toLowerCase() === candidate,
        );
        if (takenByMock || takenByLocal) {
          throw new ProfileError('username', 'Bu kullanıcı adı alınmış.');
        }
      }
      nextUsername = candidate;
    }

    let nextDisplayName = current.displayName;
    if (patch.displayName !== undefined) {
      const cleaned = patch.displayName.trim();
      if (!cleaned) {
        throw new ProfileError('displayName', 'Görünen adını yaz.');
      }
      if (cleaned.length > 40) {
        throw new ProfileError('displayName', 'Görünen ad en fazla 40 karakter olabilir.');
      }
      nextDisplayName = cleaned;
    }

    let nextBio = current.bio;
    if (patch.bio !== undefined) {
      const cleanedBio = patch.bio.trim();
      if (cleanedBio.length > 150) {
        throw new ProfileError('bio', 'Biyografi en fazla 150 karakter olabilir.');
      }
      nextBio = cleanedBio || undefined;
    }

    const updatedUser: User = {
      ...current,
      displayName: nextDisplayName,
      username: nextUsername,
      bio: nextBio,
      avatarUrl: patch.avatarUrl !== undefined ? patch.avatarUrl : current.avatarUrl,
      isPrivate: patch.isPrivate !== undefined ? patch.isPrivate : current.isPrivate,
    };

    const nextAccounts = [...accounts];
    nextAccounts[index] = { ...nextAccounts[index], user: updatedUser };
    await saveLocalAccounts(nextAccounts);

    return updatedUser;
  },
};
