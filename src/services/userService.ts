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
  updateProfile(userId: string, patch: UpdateProfileInput): Promise<User>;
}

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
