import { Pressable, StatusBar, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';

// Story görüntüleyici ekranı — Adım 10d kapsamında mock story akışı kaldırıldı.
// Gerçek Supabase tabanlı 24 saatlik story + anket altyapısı Adım 11'de eklenecek.
export default function StoryViewerScreen() {
  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={styles.centered}>
        <View style={styles.iconCircle}>
          <Ionicons name="aperture-outline" size={28} color={colors.cream} />
        </View>
        <AppText variant="heading" style={styles.title}>
          Story’ler yeni altyapıya taşınıyor
        </AppText>
        <AppText variant="caption" style={styles.subtitle}>
          24 saatlik story ve kombin anketleri Adım 11’de gerçek bulut depolama ve gizlilik
          kurallarıyla birlikte yeniden açılacak.
        </AppText>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          style={({ pressed }) => [styles.backBtn, pressed && { opacity: 0.8 }]}
        >
          <AppText variant="caption" style={styles.backBtnText}>Geri dön</AppText>
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.black,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm + 2,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(246, 241, 232, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  title: {
    color: colors.white,
    textAlign: 'center',
  },
  subtitle: {
    color: colors.beige,
    textAlign: 'center',
    maxWidth: 300,
    lineHeight: 20,
  },
  backBtn: {
    marginTop: spacing.md,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
  },
  backBtnText: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
  },
});
