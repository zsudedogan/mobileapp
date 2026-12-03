import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';
import type { PollResult } from '@/types/models';

type Props = {
  result: PollResult;
  onVote?: (optionId: string) => void;
  preview?: boolean;
  voting?: boolean;
};

// Story üzerinde gösterilen sade anket kartı.
// Oy verildikten sonra veya story sahibi için her seçeneğin yüzdesi ve oy sayısı görünür.
export function PollWidget({ result, onVote, preview = false, voting = false }: Props) {
  const showResults = !preview && (result.isOwner || result.userVotedOptionId !== null);
  const canInteract = !preview && !showResults && !voting && Boolean(onVote);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Ionicons name="stats-chart-outline" size={14} color={colors.brown} />
        <AppText variant="caption" style={styles.eyebrow}>ANKET</AppText>
      </View>

      <AppText variant="heading" style={styles.question}>
        {result.question}
      </AppText>

      <View style={styles.options}>
        {result.options.map((opt) => {
          const isChosen = result.userVotedOptionId === opt.id;

          if (!showResults) {
            return (
              <Pressable
                key={opt.id}
                disabled={!canInteract}
                onPress={() => onVote?.(opt.id)}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.optionButton,
                  pressed && canInteract && styles.optionPressed,
                ]}
              >
                <AppText variant="caption" style={styles.optionLabel} numberOfLines={2}>
                  {opt.label}
                </AppText>
              </Pressable>
            );
          }

          return (
            <View
              key={opt.id}
              style={[styles.resultRow, isChosen && styles.resultRowChosen]}
            >
              <View
                style={[
                  styles.resultFill,
                  isChosen ? styles.resultFillChosen : styles.resultFillDefault,
                  { width: `${Math.max(0, Math.min(100, opt.percentage))}%` },
                ]}
              />
              <View style={styles.resultContent}>
                <View style={styles.resultLabelRow}>
                  {isChosen ? (
                    <Ionicons name="checkmark-circle" size={15} color={colors.black} />
                  ) : null}
                  <AppText
                    variant="caption"
                    style={[styles.optionLabel, isChosen && styles.optionLabelChosen]}
                    numberOfLines={2}
                  >
                    {opt.label}
                  </AppText>
                </View>

                <View style={styles.resultStats}>
                  <AppText variant="caption" style={[styles.percentText, isChosen && styles.optionLabelChosen]}>
                    %{opt.percentage}
                  </AppText>
                  <AppText variant="caption" muted style={styles.countText}>
                    {opt.voteCount}
                  </AppText>
                </View>
              </View>
            </View>
          );
        })}
      </View>

      {showResults ? (
        <View style={styles.footerRow}>
          <AppText variant="caption" muted style={styles.footerText}>
            {result.totalVotes} oy
          </AppText>
          <AppText variant="caption" muted style={styles.footerText}>
            {result.isOwner ? 'Kendi anketin' : 'Oyun kaydedildi'}
          </AppText>
        </View>
      ) : preview ? (
        <AppText variant="caption" muted style={styles.footerText}>
          İzleyiciler bir seçeneğe dokunarak oy verebilir
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(246, 241, 232, 0.95)',
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm + 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  eyebrow: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    letterSpacing: 1,
    color: colors.brown,
  },
  question: {
    fontSize: 16,
    lineHeight: 22,
    color: colors.black,
  },
  options: {
    gap: spacing.sm,
  },
  optionButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionPressed: {
    backgroundColor: colors.beige,
  },
  optionLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    lineHeight: 18,
    color: colors.black,
    flexShrink: 1,
  },
  optionLabelChosen: {
    color: colors.black,
  },
  resultRow: {
    minHeight: 42,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  resultRowChosen: {
    borderColor: colors.black,
    borderWidth: 1.5,
  },
  resultFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
  },
  resultFillDefault: {
    backgroundColor: colors.beige,
  },
  resultFillChosen: {
    backgroundColor: colors.beigeDeep,
  },
  resultContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 10,
  },
  resultLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  resultStats: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  percentText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.brown,
  },
  countText: {
    fontSize: 11,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footerText: {
    fontSize: 11,
  },
});
