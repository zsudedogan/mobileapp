import AsyncStorage from '@react-native-async-storage/async-storage';
import { buildMockFollowsForViewer, MOCK_USERS } from '@/data/mock';
import type { Follow, User } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// DEMO KULLANICI SERVİSİ: Mock kullanıcıları ve bu cihazda oluşturulan yerel
// demo hesapları birleştirir. Backend gelince yalnızca bu dosya değişir.
// ─────────────────────────────────────────────────────────────────────────────
const ACCOUNTS_KEY = 'mock:accounts';

type StoredAccount = { user: User };

async function loadLocalUsers(): Promise<User[]> {
  try {
    const raw = await AsyncStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as StoredAccount[]).map((item) => item.user).filter(Boolean);
  } catch {
    return [];
  }
}

export interface UserService {
  getUserById(id: string): Promise<User | null>;
  getUsersByIds(ids: string[]): Promise<Record<string, User>>;
  getFollowsForViewer(viewerId: string): Promise<Follow[]>;
}

export const userService: UserService = {
  async getUserById(id) {
    const fromMock = MOCK_USERS.find((u) => u.id === id);
    if (fromMock) return fromMock;

    const localUsers = await loadLocalUsers();
    return localUsers.find((u) => u.id === id) ?? null;
  },

  async getUsersByIds(ids) {
    const uniqueIds = Array.from(new Set(ids));
    const localUsers = await loadLocalUsers();
    const all = [...MOCK_USERS, ...localUsers];
    const map: Record<string, User> = {};

    for (const id of uniqueIds) {
      const found = all.find((u) => u.id === id);
      if (found) map[id] = found;
    }
    return map;
  },

  async getFollowsForViewer(viewerId) {
    return buildMockFollowsForViewer(viewerId);
  },
};
