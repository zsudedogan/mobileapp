import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '@/components/ui';
import { MOOD_LABELS } from '@/services/quiz';
import { useQuizStore } from '@/store/quizStore';
import { colors, fonts, radius, spacing } from '@/theme';

// Home ekranında hava durumu kartının hemen altında yer alan kompakt Kombin Testi kartı.
// Kendi store dilimini dinler ve React.memo ile sarılıdır; Home'un pull-to-refresh veya
// FlatList kaydırma akışını etkilemez.
export const QuizEntryCard = memo(function QuizEntryCard() {
  const latest = useQuizStore((s) => s.history[0] ?? s.activeResult ?? null);
  const selectLatestResult = useQuizStore((s) => s.selectLatestResult);

  if (!latest) {
    return (
      <Pressable
        onPress={() => router.push('/quiz/play')}
        accessibilityRole="button"
        accessibilityLabel="Kombin testini çöz: Bugün nasıl hissediyorsun?"
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <View style={styles.textBlock}>
          <AppText variant="caption" style={styles.title} numberOfLines={1}>
            Bugün nasıl hissediyorsun?
          </AppText>
          <AppText variant="caption" muted style={styles.subtitle} numberOfLines={1}>
            5 soruda bugünün kombinini bul
          </AppText>
        </View>

        <View style={styles.ctaPill}>
          <AppText variant="caption" style={styles.ctaText}>
            Testi çöz
          </AppText>
          <Ionicons name="arrow-forward" size={13} color={colors.white} />
        </View>
      </Pressable>
    );
  }

  const moodLabel = MOOD_LABELS[latest.answers.mood];
  const shortNames = latest.outfitNames.join(', ');

  return (
    <View style={styles.cardResult}>
      <View style={styles.resultTopRow}>
        <Ionicons name="color-palette-outline" size={16} color={colors.brown} style={{ marginTop: 1 }} />
        <AppText variant="caption" style={styles.resultSummary} numberOfLines={2}>
          <AppText variant="caption" style={styles.resultLabel}>
            Son sonucun: {moodLabel}
          </AppText>
          <AppText variant="caption" muted>{` · ${shortNames}`}</AppText>
        </AppText>
      </View>

      <View style={styles.resultActions}>
        <Pressable
          onPress={() => {
            selectLatestResult();
            router.push('/quiz/result');
          }}
          accessibilityRole="button"
          accessibilityLabel="Son kombin testi sonuçlarını gör"
          style={({ pressed }) => [styles.primaryAction, pressed && styles.pressed]}
        >
          <AppText variant="caption" style={styles.primaryActionText}>
            Sonuçlarını gör
          </AppText>
          <Ionicons name="arrow-forward" size={12} color={colors.white} />
        </Pressable>

        <Pressable
          onPress={() => router.push('/quiz/play')}
          accessibilityRole="button"
          accessibilityLabel="Kombin testini yeniden çöz"
          style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed]}
        >
          <Ionicons name="refresh-outline" size={12} color={colors.brown} />
          <AppText variant="caption" style={styles.secondaryActionText}>
            Testi yeniden çöz
          </AppText>
        </Pressable>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    borderRadius: radius.md,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
  },
  cardResult: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
  },
  pressed: {
    opacity: 0.78,
  },
  textBlock: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  title: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    lineHeight: 17,
    color: colors.black,
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  ctaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
  },
  ctaText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.white,
  },
  resultTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  resultSummary: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  resultLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.black,
  },
  resultActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  primaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
  },
  primaryActionText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.white,
  },
  secondaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.beigeDeep,
  },
  secondaryActionText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    lineHeight: 15,
    color: colors.brown,
  },
});
