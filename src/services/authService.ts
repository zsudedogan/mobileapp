import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { AuthError, mapSupabaseAuthError } from '@/services/authErrors';
import type { User } from '@/types/models';
import { validateEmail, validatePassword, validateUsername } from '@/utils/validation';

// ─────────────────────────────────────────────────────────────────────────────
// GERÇEK KİMLİK DOĞRULAMA SERVİSİ (Supabase Auth + public.profiles)
//
// GÜVENLİK KARARI (Giriş yöntemi):
// Giriş yalnızca E-POSTA + ŞİFRE ile yapılır. Kullanıcı adından e-posta
// çözen herkese açık bir RPC bilerek yazılmadı; çünkü bu tür bir uç nokta
// herhangi birinin kullanıcı adlarından gerçek e-posta adreslerini toplamasına
// (account enumeration / PII sızıntısı) yol açar.
// ─────────────────────────────────────────────────────────────────────────────

export { AuthError } from '@/services/authErrors';
export type { AuthErrorField } from '@/services/authErrors';

export type SignUpInput = { email: string; username: string; password: string };
export type SignInInput = { email: string; password: string };

export interface AuthService {
  signUp(input: SignUpInput): Promise<User>;
  signIn(input: SignInInput): Promise<User>;
  signOut(): Promise<void>;
  getCurrentUser(): Promise<User | null>;
  onAuthStateChange(callback: (user: User | null) => void): () => void;
}

type ProfileRow = {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  avatar_path: string | null;
  is_private: boolean;
  joined_at: string;
};

function assertConfigured(): void {
  if (!isSupabaseConfigured) {
    throw new AuthError(
      'form',
      'Supabase ayarları eksik. Proje kökündeki .env dosyasına EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_ANON_KEY ekle, ardından npx expo start -c ile yeniden başlat.',
    );
  }
}

function mapProfileRowToUser(row: ProfileRow): User {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    bio: row.bio ?? undefined,
    // avatar_path'ten genel/imzalı URL çözümü Adım 10b'de storage bucket ile bağlanacak.
    avatarUrl: row.avatar_path && /^https?:\/\//i.test(row.avatar_path) ? row.avatar_path : undefined,
    isPrivate: row.is_private,
    joinedAt: row.joined_at,
  };
}

async function fetchProfileById(userId: string): Promise<User | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, bio, avatar_path, is_private, joined_at')
    .eq('id', userId)
    .maybeSingle<ProfileRow>();

  if (error || !data) return null;
  return mapProfileRowToUser(data);
}

// Kayıt sonrası trigger'ın oluşturduğu profilin okunması (kısa yeniden deneme korumalı).
async function fetchProfileWithRetry(userId: string): Promise<User | null> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const profile = await fetchProfileById(userId);
    if (profile) return profile;
    await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
  }
  return null;
}

export const authService: AuthService = {
  async signUp({ email, username, password }) {
    assertConfigured();

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim().toLowerCase();

    const emailErr = validateEmail(cleanEmail);
    if (emailErr) throw new AuthError('email', emailErr);
    const usernameErr = validateUsername(cleanUsername);
    if (usernameErr) throw new AuthError('username', usernameErr);
    const passwordErr = validatePassword(password);
    if (passwordErr) throw new AuthError('password', passwordErr);

    // Kayıt öncesi yalnızca boolean dönen güvenli RPC ile kullanıcı adı müsaitliğini kontrol et.
    const { data: available, error: rpcError } = await supabase.rpc('is_username_available', {
      candidate: cleanUsername,
    });
    if (rpcError) {
      throw mapSupabaseAuthError(rpcError);
    }
    if (available === false) {
      throw new AuthError('username', 'Bu kullanıcı adı alınmış.');
    }

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          username: cleanUsername,
          display_name: cleanUsername,
        },
      },
    });

    if (error) {
      throw mapSupabaseAuthError(error);
    }

    // Confirm email açıksa session null döner — kullanıcıya net bilgi ver.
    if (!data.session || !data.user) {
      throw new AuthError(
        'email',
        'Hesap oluşturuldu ancak e-posta onayı bekleniyor. Geliştirme için Supabase panelinden Confirm email ayarını kapatabilirsin.',
      );
    }

    const profile = await fetchProfileWithRetry(data.user.id);
    if (!profile) {
      throw new AuthError('form', 'Profil oluşturulamadı. 001_profiles_and_auth.sql migrasyonunun çalıştırıldığını kontrol et.');
    }

    return profile;
  },

  async signIn({ email, password }) {
    assertConfigured();

    const cleanEmail = email.trim().toLowerCase();
    const emailErr = validateEmail(cleanEmail);
    if (emailErr) throw new AuthError('email', emailErr);
    if (!password) throw new AuthError('password', 'Şifreni yaz.');

    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error || !data.user) {
      throw mapSupabaseAuthError(error);
    }

    const profile = await fetchProfileWithRetry(data.user.id);
    if (!profile) {
      throw new AuthError('form', 'Profil bilgisi alınamadı. Tekrar dene.');
    }

    return profile;
  },

  async signOut() {
    if (!isSupabaseConfigured) return;
    await supabase.auth.signOut();
  },

  async getCurrentUser() {
    if (!isSupabaseConfigured) return null;

    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.user) return null;

    return fetchProfileById(data.session.user.id);
  },

  onAuthStateChange(callback) {
    if (!isSupabaseConfigured) return () => {};

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        callback(null);
        return;
      }

      // Supabase önerisi: auth callback içinde doğrudan await etmek yerine
      // profil sorgusunu mikro-görevde çalıştır (deadlock önleme).
      const userId = session.user.id;
      setTimeout(() => {
        fetchProfileById(userId)
          .then((profile) => callback(profile))
          .catch(() => callback(null));
      }, 0);
    });

    return () => {
      data.subscription.unsubscribe();
    };
  },
};
