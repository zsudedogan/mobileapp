import { useState } from 'react';
import { Link } from 'expo-router';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { AppText, Button, TextField } from '@/components/ui';
import { AuthError } from '@/services/authService';
import { useAuthStore } from '@/store/authStore';
import { colors } from '@/theme';

type Errors = { identifier?: string; password?: string; form?: string };

export default function LoginScreen() {
  const signIn = useAuthStore((s) => s.signIn);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    const next: Errors = {};
    if (!identifier.trim()) next.identifier = 'E-posta veya kullanıcı adını yaz.';
    if (!password) next.password = 'Şifreni yaz.';
    setErrors(next);
    if (Object.keys(next).length) return;

    setLoading(true);
    try {
      await signIn({ identifier, password }); // başarılı olunca yönlendirme otomatik olur
    } catch (e) {
      setErrors(e instanceof AuthError ? { [e.field]: e.message } : { form: 'Bir sorun oluştu. Tekrar dene.' });
      setLoading(false);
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
      subtitle="Kombinlerini paylaşmak için giriş yap."
      footer={
        <>
          <AppText muted>Hesabın yok mu?</AppText>
          <Link href="/signup"><AppText style={{ color: colors.brown }} variant="heading">Üye ol</AppText></Link>
        </>
      }
    >
      <TextField
        label="E-posta veya kullanıcı adı"
        value={identifier}
        onChangeText={(value) => {
          setIdentifier(value);
          clearFieldError('identifier');
        }}
        error={errors.identifier}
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
