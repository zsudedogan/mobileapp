import { useState } from 'react';
import { Link, router } from 'expo-router';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { AppText, Button, TextField } from '@/components/ui';
import { AuthError } from '@/services/authService';
import { useAuthStore } from '@/store/authStore';
import { colors } from '@/theme';
import { validateEmail, validatePassword, validateUsername } from '@/utils/validation';

type Errors = { email?: string; username?: string; password?: string; form?: string };

export default function SignUpScreen() {
  const signUp = useAuthStore((s) => s.signUp);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    const next: Errors = {
      email: validateEmail(email),
      username: validateUsername(username),
      password: validatePassword(password),
    };
    setErrors(next);
    if (next.email || next.username || next.password) return;

    setLoading(true);
    try {
      const result = await signUp({ email, username, password });
      if (result.status === 'confirmation_required') {
        setLoading(false);
        router.push({
          pathname: '/(auth)/verify-email',
          params: { email: result.email, from: 'signup' },
        });
      }
      // status === 'authenticated' ise Stack.Protected otomatik (tabs) ekranına geçirir.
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
      title="Hesap oluştur"
      subtitle="Kombinlerini paylaş, fikir al, ilham bul."
      footer={
        <>
          <AppText muted>Zaten hesabın var mı?</AppText>
          <Link href="/login"><AppText style={{ color: colors.brown }} variant="heading">Giriş yap</AppText></Link>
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
        label="Kullanıcı adı"
        value={username}
        onChangeText={(value) => {
          setUsername(value);
          clearFieldError('username');
        }}
        error={errors.username}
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
      <Button label={loading ? 'Hesap oluşturuluyor…' : 'Üye ol'} onPress={onSubmit} disabled={loading} />
    </AuthLayout>
  );
}
