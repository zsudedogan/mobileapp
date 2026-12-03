// Form doğrulama kuralları. Hata varsa mesaj döner, yoksa undefined.
export const validateEmail = (v: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? undefined : 'Geçerli bir e-posta adresi yaz.';

export const validateUsername = (v: string) =>
  /^[a-z0-9._]{3,20}$/.test(v.trim().toLowerCase())
    ? undefined
    : 'Kullanıcı adı 3–20 karakter olmalı; harf, rakam, nokta ve alt çizgi kullanabilirsin.';

export const validatePassword = (v: string) =>
  v.length >= 6 ? undefined : 'Şifre en az 6 karakter olmalı.';
