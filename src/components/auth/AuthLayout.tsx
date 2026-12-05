import { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui';
import { APP_NAME } from '@/config/app';
import { colors, spacing } from '@/theme';

type Props = { title: string; subtitle: string; children: ReactNode; footer: ReactNode };

// Giriş ve kayıt ekranlarının ortak çerçevesi (klavye açılınca içerik yukarı kayar).
export function AuthLayout({ title, subtitle, children, footer }: Props) {
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <AppText variant="quote" muted>{APP_NAME}</AppText>
          <View style={{ gap: 6 }}>
            <AppText variant="display">{title}</AppText>
            <AppText muted>{subtitle}</AppText>
          </View>
          <View style={{ gap: spacing.md }}>{children}</View>
          <View style={styles.footer}>{footer}</View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.cream },
  content: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.lg, gap: spacing.xl },
  footer: { marginTop: 'auto', flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: spacing.md },
});
