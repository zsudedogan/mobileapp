// ─────────────────────────────────────────────────────────────────────────────
// SUPABASE AUTH HATA ÇEVİRİCİ (Türkçe, kullanıcı dostu mesajlar)
// ─────────────────────────────────────────────────────────────────────────────

export type AuthErrorField = 'email' | 'username' | 'password' | 'form';

export class AuthError extends Error {
  constructor(public field: AuthErrorField, message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

type ErrorLike = {
  message?: string;
  code?: string;
  status?: number;
};

export function mapSupabaseAuthError(error: unknown): AuthError {
  if (error instanceof AuthError) return error;

  const err = (error ?? {}) as ErrorLike;
  const msg = (err.message ?? '').toLowerCase();
  const code = (err.code ?? '').toLowerCase();

  // Ağ / bağlantı sorunları
  if (
    msg.includes('network request failed') ||
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('timeout') ||
    code === 'fetch_error'
  ) {
    return new AuthError('form', 'İnternet bağlantısı kurulamadı. Bağlantını kontrol edip tekrar dene.');
  }

  // Geçersiz API anahtarı / yanlış .env
  if (msg.includes('invalid api key') || msg.includes('no api key found')) {
    return new AuthError(
      'form',
      'Supabase API anahtarı geçersiz. ~/fashion-app/.env dosyasındaki EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_ANON_KEY değerlerini kontrol edip npx expo start --tunnel -c ile yeniden başlat.',
    );
  }

  // Mevcut e-posta
  if (
    msg.includes('user already registered') ||
    msg.includes('already been registered') ||
    code === 'user_already_exists' ||
    code === 'email_exists'
  ) {
    return new AuthError('email', 'Bu e-posta ile zaten bir hesap var.');
  }

  // Kullanıcı adı çakışması veya geçersiz kullanıcı adı (DB trigger / unique index)
  if (
    code === '23505' ||
    msg.includes('profiles_username_lower_uidx') ||
    msg.includes('duplicate key') ||
    msg.includes('username_taken')
  ) {
    return new AuthError('username', 'Bu kullanıcı adı alınmış.');
  }

  if (msg.includes('invalid_username') || msg.includes('profiles_username_format_chk')) {
    return new AuthError(
      'username',
      'Kullanıcı adı 3–20 karakter olmalı; harf, rakam, nokta ve alt çizgi kullanabilirsin.',
    );
  }

  // Yanlış e-posta veya şifre
  if (
    msg.includes('invalid login credentials') ||
    code === 'invalid_credentials'
  ) {
    return new AuthError('form', 'E-posta veya şifre yanlış.');
  }

  // E-posta onayı açık bırakıldıysa anlaşılır uyarı
  if (msg.includes('email not confirmed') || code === 'email_not_confirmed') {
    return new AuthError(
      'email',
      'E-posta adresin henüz onaylanmamış. Gelen kutunu kontrol et (veya geliştirme ortamında Supabase panelinden Confirm email ayarını kapat).',
    );
  }

  // Geçersiz e-posta
  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return new AuthError('email', 'Geçerli bir e-posta adresi yaz.');
  }

  // Zayıf / kısa şifre
  if (msg.includes('password') && (msg.includes('least') || msg.includes('weak') || msg.includes('short'))) {
    return new AuthError('password', 'Şifre en az 6 karakter olmalı.');
  }

  // Hız sınırı (rate limit)
  if (err.status === 429 || msg.includes('rate limit') || msg.includes('too many requests')) {
    return new AuthError('form', 'Çok fazla deneme yapıldı. Lütfen biraz bekleyip tekrar dene.');
  }

  // Trigger'dan gelen genel veritabanı hatası (ör. yarış durumunda unique çakışma)
  if (msg.includes('database error saving new user')) {
    return new AuthError('username', 'Hesap kaydedilemedi. Bu kullanıcı adı alınmış olabilir, başka bir kullanıcı adı dene.');
  }

  return new AuthError('form', 'İşlem tamamlanamadı. Lütfen tekrar dene.');
}
