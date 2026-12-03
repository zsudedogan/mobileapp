import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// DEMO KİMLİK DOĞRULAMA: hesaplar yalnızca bu telefonda saklanır, gerçek bir
// sunucu yok. Şifreler şifrelenmeden tutulur, bu yüzden gerçek şifrelerini kullanma.
// Backend (ör. Supabase Auth) eklenince yalnızca bu dosya değişir; ekranlar ve
// store aynı kalır.
// ─────────────────────────────────────────────────────────────────────────────

export type SignUpInput = { email: string; username: string; password: string };
export type SignInInput = { identifier: string; password: string }; // e-posta veya kullanıcı adı

export interface AuthService {
  signUp(input: SignUpInput): Promise<User>;
  signIn(input: SignInInput): Promise<User>;
}

export type AuthErrorField = 'identifier' | 'email' | 'username' | 'password' | 'form';

export class AuthError extends Error {
  constructor(public field: AuthErrorField, message: string) {
    super(message);
  }
}

type StoredAccount = { user: User; email: string; password: string };
const ACCOUNTS_KEY = 'mock:accounts';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function loadAccounts(): Promise<StoredAccount[]> {
  try {
    const raw = await AsyncStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredAccount[]) : [];
  } catch {
    return [];
  }
}

export const authService: AuthService = {
  async signUp({ email, username, password }) {
    await wait(300);
    const accounts = await loadAccounts();
    const mail = email.trim().toLowerCase();
    const name = username.trim().toLowerCase();

    if (accounts.some((a) => a.email === mail)) throw new AuthError('email', 'Bu e-posta ile zaten bir hesap var.');
    if (accounts.some((a) => a.user.username === name)) throw new AuthError('username', 'Bu kullanıcı adı alınmış.');

    const user: User = {
      id: `u_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
      username: name,
      displayName: name,
      isPrivate: false,
    };
    await AsyncStorage.setItem(ACCOUNTS_KEY, JSON.stringify([...accounts, { user, email: mail, password }]));
    return user;
  },

  async signIn({ identifier, password }) {
    await wait(300);
    const id = identifier.trim().toLowerCase();
    const account = (await loadAccounts()).find((a) => a.email === id || a.user.username === id);
    if (!account) throw new AuthError('identifier', 'Bu bilgilerle kayıtlı bir hesap bulunamadı.');
    if (account.password !== password) throw new AuthError('password', 'Şifre yanlış.');
    return account.user;
  },
};
