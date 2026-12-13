import { useState } from 'react';
import { Link, router } from 'expo-router';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { AppText, Button, TextField } from '@/components/ui';
import { AuthError } from '@/services/authService';
import { useAuthStore } from '@/store/authStore';
import { colors } from '@/theme';
import { validateEmail } from '@/utils/validation';

type Errors = { email?: string; password?: string; form?: string };

// Güvenlik kararı (Adım 10a): Giriş yalnızca e-posta + şifre ile yapılır;
// kullanıcı adından e-posta çözen herkese açık bir uç nokta açılmaz (PII koruması).
export default function LoginScreen() {
  const signIn = useAuthStore((s) => s.signIn);
  const setPendingVerificationEmail = useAuthStore((s) => s.setPendingVerificationEmail);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    const next: Errors = {};
    const emailError = validateEmail(email);
    if (emailError) next.email = emailError;
    if (!password) next.password = 'Şifreni yaz.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      await signIn({ email, password }); // başarılı olunca yönlendirme otomatik olur
    } catch (e) {
      setLoading(false);
      if (e instanceof AuthError && e.code === 'EMAIL_NOT_CONFIRMED') {
        const cleanEmail = email.trim().toLowerCase();
        setPendingVerificationEmail(cleanEmail);
        router.push({
          pathname: '/(auth)/verify-email',
          params: { email: cleanEmail, from: 'login' },
        });
        return;
      }
      setErrors(e instanceof AuthError ? { [e.field]: e.message } : { form: 'Bir sorun oluştu. Tekrar dene.' });
    }
  }

  function clearFieldError(field: keyof Errors) {
    if (errors[field] || errors.form) {
      setErrors((prev) => ({ ...prev, [field]: undefined, form: undefined }));
    }
  }

  return (
    <AuthLayout
      title="Tekrar hoş geldin"
      subtitle="Kombinlerini paylaşmak için e-postanla giriş yap."
      footer={
        <>
          <AppText muted>Hesabın yok mu?</AppText>
          <Link href="/signup"><AppText style={{ color: colors.brown }} variant="heading">Üye ol</AppText></Link>
        </>
      }
    >
      <TextField
        label="E-posta"
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          clearFieldError('email');
        }}
        error={errors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="next"
      />
      <TextField
        label="Şifre"
        value={password}
        onChangeText={(value) => {
          setPassword(value);
          clearFieldError('password');
        }}
        error={errors.password}
        secureTextEntry
        autoCapitalize="none"
        returnKeyType="done"
        onSubmitEditing={onSubmit}
      />
      {errors.form ? <AppText variant="caption" style={{ color: colors.danger }}>{errors.form}</AppText> : null}
      <Button label={loading ? 'Giriş yapılıyor…' : 'Giriş yap'} onPress={onSubmit} disabled={loading} />
    </AuthLayout>
  );
}
