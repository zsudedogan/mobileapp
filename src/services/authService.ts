import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { AuthError, mapSupabaseAuthError } from '@/services/authErrors';
import { getAvatarPublicUrl } from '@/services/storageService';
import type { User } from '@/types/models';
import { validateEmail, validatePassword, validateUsername } from '@/utils/validation';

// ─────────────────────────────────────────────────────────────────────────────
// GERÇEK KİMLİK DOĞRULAMA SERVİSİ (Supabase Auth + public.profiles)
//
// GÜVENLİK KARARLARI:
// 1) Giriş yalnızca E-POSTA + ŞİFRE ile yapılır (account enumeration / PII koruması).
// 2) E-posta doğrulama Expo Go uyumluluğu için 6 haneli OTP (verifyOtp type: 'signup')
//    ile yapılır; derin bağlantı (deep link) gerektirmez.
// 3) Doğrulanmamış bir oturum (email_confirmed_at boşsa) giriş yapmış sayılmaz.
// ─────────────────────────────────────────────────────────────────────────────

export { AuthError } from '@/services/authErrors';
export type { AuthErrorCode, AuthErrorField } from '@/services/authErrors';

export type SignUpInput = { email: string; username: string; password: string };
export type SignInInput = { email: string; password: string };
export type VerifyEmailOtpInput = { email: string; token: string };

export type SignUpResult =
  | { status: 'authenticated'; user: User }
  | { status: 'confirmation_required'; email: string };

export interface AuthService {
  signUp(input: SignUpInput): Promise<SignUpResult>;
  verifyEmailOtp(input: VerifyEmailOtpInput): Promise<User>;
  resendEmailOtp(email: string): Promise<void>;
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

function isAuthUserConfirmed(authUser: { email_confirmed_at?: string | null; confirmed_at?: string | null }): boolean {
  return Boolean(authUser.email_confirmed_at || authUser.confirmed_at);
}

function mapProfileRowToUser(row: ProfileRow): User {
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

async function fetchProfileById(userId: string): Promise<User | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, bio, avatar_path, is_private, joined_at')
    .eq('id', userId)
    .maybeSingle<ProfileRow>();

  if (error || !data) return null;
  return mapProfileRowToUser(data);
}

// Kayıt veya doğrulama sonrası trigger'ın oluşturduğu profilin okunması (kısa yeniden deneme korumalı).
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

    // Supabase'de Confirm email açıkken aynı e-posta ile tekrar kayıt denenirse
    // güvenlik gereği identities boş dizi dönebilir.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new AuthError('email', 'Bu e-posta ile zaten bir hesap var.');
    }

    // Confirm email açıksa session null döner (veya email_confirmed_at boştur) → OTP doğrulamasına geç.
    if (!data.session || !data.user || !isAuthUserConfirmed(data.user)) {
      return { status: 'confirmation_required', email: cleanEmail };
    }

    const profile = await fetchProfileWithRetry(data.user.id);
    if (!profile) {
      throw new AuthError(
        'form',
        'Profil oluşturulamadı. 001_profiles_and_auth.sql migrasyonunun çalıştırıldığını kontrol et.',
      );
    }

    return { status: 'authenticated', user: profile };
  },

  async verifyEmailOtp({ email, token }) {
    assertConfigured();

    const cleanEmail = email.trim().toLowerCase();
    const cleanToken = token.replace(/\s+/g, '');

    const emailErr = validateEmail(cleanEmail);
    if (emailErr) throw new AuthError('email', emailErr);
    if (!/^\d{6,8}$/.test(cleanToken)) {
      throw new AuthError('code', 'E-postana gelen 6 haneli doğrulama kodunu eksiksiz yaz.');
    }

    const { data, error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type: 'signup',
    });

    if (error || !data.user || !data.session) {
      throw mapSupabaseAuthError(error);
    }

    const profile = await fetchProfileWithRetry(data.user.id);
    if (!profile) {
      throw new AuthError('form', 'E-posta doğrulandı ancak profil bilgisi alınamadı. Giriş yapmayı dene.');
    }

    return profile;
  },

  async resendEmailOtp(email) {
    assertConfigured();

    const cleanEmail = email.trim().toLowerCase();
    const emailErr = validateEmail(cleanEmail);
    if (emailErr) throw new AuthError('email', emailErr);

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
    });

    if (error) {
      throw mapSupabaseAuthError(error);
    }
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

    // Oturum gelse bile e-posta doğrulanmamışsa içeri alma, oturumu kapat ve doğrulamaya yönlendir.
    if (!isAuthUserConfirmed(data.user)) {
      await supabase.auth.signOut();
      throw new AuthError(
        'email',
        'E-posta adresin henüz doğrulanmamış. E-postana gelen 6 haneli kodu gir.',
        'EMAIL_NOT_CONFIRMED',
      );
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
    const authUser = data.session?.user;
    if (error || !authUser) return null;

    // Doğrulanmamış oturum uygulama içine giremez.
    if (!isAuthUserConfirmed(authUser)) {
      return null;
    }

    return fetchProfileById(authUser.id);
  },

  onAuthStateChange(callback) {
    if (!isSupabaseConfigured) return () => {};

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const authUser = session?.user;
      if (!authUser || !isAuthUserConfirmed(authUser)) {
        callback(null);
        return;
      }

      // Supabase önerisi: auth callback içinde doğrudan await etmek yerine
      // profil sorgusunu mikro-görevde çalıştır (deadlock önleme).
      const userId = authUser.id;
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
