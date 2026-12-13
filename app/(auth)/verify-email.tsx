import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { AppText, Button } from '@/components/ui';
import { AuthError } from '@/services/authService';
import { useAuthStore } from '@/store/authStore';
import { colors, fonts, radius, spacing } from '@/theme';

const RESEND_COOLDOWN_SECONDS = 60;

export default function VerifyEmailScreen() {
  const params = useLocalSearchParams<{ email?: string; from?: string }>();
  const pendingEmail = useAuthStore((s) => s.pendingVerificationEmail);
  const verifyEmailOtp = useAuthStore((s) => s.verifyEmailOtp);
  const resendEmailOtp = useAuthStore((s) => s.resendEmailOtp);
  const setPendingVerificationEmail = useAuthStore((s) => s.setPendingVerificationEmail);

  const paramEmail = Array.isArray(params.email) ? params.email[0] : params.email;
  const from = Array.isArray(params.from) ? params.from[0] : params.from;
  const email = (paramEmail || pendingEmail || '').trim().toLowerCase();

  const [code, setCode] = useState('');
  const [codeFocused, setCodeFocused] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(
    from === 'login'
      ? 'Bu hesabın e-postası henüz doğrulanmamış. Gelen kutundaki kodu girebilir veya aşağıdan yeni kod isteyebilirsin.'
      : null,
  );
  // Kayıttan hemen sonra gelindiyse 60 sn geri sayım başlat; giriş ekranından gelindiyse hemen kod istenebilsin.
  const [cooldown, setCooldown] = useState(from === 'login' ? 0 : RESEND_COOLDOWN_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  function handleCodeChange(value: string) {
    const digitsOnly = value.replace(/\D/g, '').slice(0, 8);
    setCode(digitsOnly);
    if (error) setError(null);
  }

  async function handleVerify() {
    if (submitting) return;
    if (!email) {
      setError('Doğrulanacak e-posta adresi bulunamadı. Lütfen tekrar dene.');
      return;
    }
    if (code.length < 6) {
      setError('E-postana gönderdiğimiz 6 haneli kodu eksiksiz yaz.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setInfoMessage(null);
    try {
      await verifyEmailOtp({ email, token: code });
      // Başarılı olunca authStore user'ı günceller ve Stack.Protected otomatik (tabs)'a geçirir.
    } catch (e) {
      setSubmitting(false);
      setError(e instanceof AuthError ? e.message : 'Kod doğrulanamadı. Tekrar dene.');
    }
  }

  async function handleResend() {
    if (!email || resending || cooldown > 0) return;

    setResending(true);
    setError(null);
    setInfoMessage(null);
    try {
      await resendEmailOtp(email);
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setInfoMessage('Yeni 6 haneli doğrulama kodu e-postana gönderildi. Gelen kutunu ve spam klasörünü kontrol et.');
    } catch (e) {
      setError(e instanceof AuthError ? e.message : 'Kod gönderilemedi. Biraz sonra tekrar dene.');
    } finally {
      setResending(false);
    }
  }

  function handleFixEmail() {
    setPendingVerificationEmail(null);
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(auth)/signup');
    }
  }

  return (
    <AuthLayout
      title="E-postanı doğrula"
      subtitle={
        email
          ? `${email} adresine gönderdiğimiz 6 haneli doğrulama kodunu aşağıya yaz.`
          : 'E-postana gönderdiğimiz 6 haneli doğrulama kodunu aşağıya yaz.'
      }
      footer={
        <Pressable
          onPress={handleFixEmail}
          hitSlop={8}
          accessibilityRole="button"
          style={({ pressed }) => pressed && { opacity: 0.7 }}
        >
          <AppText style={{ color: colors.brown }} variant="heading">
            E-postayı düzelt
          </AppText>
        </Pressable>
      }
    >
      <View style={styles.emailPill}>
        <Ionicons name="mail-outline" size={16} color={colors.brown} />
        <AppText variant="caption" style={styles.emailText} numberOfLines={1}>
          {email || 'E-posta bulunamadı'}
        </AppText>
      </View>

      <View style={styles.fieldGroup}>
        <AppText variant="caption" muted>6 haneli doğrulama kodu</AppText>
        <TextInput
          value={code}
          onChangeText={handleCodeChange}
          onFocus={() => setCodeFocused(true)}
          onBlur={() => setCodeFocused(false)}
          placeholder="000000"
          placeholderTextColor={colors.beigeDeep}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          maxLength={8}
          returnKeyType="done"
          onSubmitEditing={handleVerify}
          style={[
            styles.codeInput,
            codeFocused && styles.codeInputFocused,
            !!error && styles.codeInputError,
          ]}
        />
      </View>

      {infoMessage ? (
        <View style={styles.infoBox}>
          <Ionicons name="checkmark-circle-outline" size={16} color={colors.brown} style={{ marginTop: 1 }} />
          <AppText variant="caption" muted style={styles.infoText}>{infoMessage}</AppText>
        </View>
      ) : null}

      {error ? (
        <AppText variant="caption" style={styles.errorText}>{error}</AppText>
      ) : null}

      <Button
        label={submitting ? 'Doğrulanıyor…' : 'Doğrula ve devam et'}
        onPress={handleVerify}
        disabled={submitting || code.length < 6}
      />

      <Pressable
        onPress={handleResend}
        disabled={resending || cooldown > 0 || !email}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.resendBtn,
          (resending || cooldown > 0 || !email) && styles.resendBtnDisabled,
          pressed && { opacity: 0.75 },
        ]}
      >
        <Ionicons name="refresh-outline" size={15} color={colors.brown} />
        <AppText variant="caption" style={styles.resendText}>
          {resending
            ? 'Kod gönderiliyor…'
            : cooldown > 0
              ? `Kodu yeniden gönder (${cooldown} sn)`
              : 'Kodu yeniden gönder'}
        </AppText>
      </Pressable>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  emailPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
  },
  emailText: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 13,
  },
  fieldGroup: {
    gap: spacing.xs + 2,
  },
  codeInput: {
    height: 58,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    fontFamily: fonts.bodyMedium,
    fontSize: 26,
    letterSpacing: 8,
    textAlign: 'center',
    color: colors.black,
  },
  codeInputFocused: {
    borderColor: colors.black,
  },
  codeInputError: {
    borderColor: colors.danger,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.sm + 4,
    borderRadius: radius.md,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  errorText: {
    color: colors.danger,
  },
  resendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  resendBtnDisabled: {
    opacity: 0.45,
  },
  resendText: {
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
    fontSize: 13,
  },
});
