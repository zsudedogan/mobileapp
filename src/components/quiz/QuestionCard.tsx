import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';

type Props = {
  label: string;
  hint?: string;
  selected: boolean;
  onPress: () => void;
};

// Büyük dokunma alanlı, emojisiz, sade tipografik test seçeneği kartı.
export function QuestionCard({ label, hint, selected, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={hint ? `${label}, ${hint}` : label}
      style={({ pressed }) => [
        styles.card,
        selected && styles.cardSelected,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.textWrap}>
        <AppText variant="body" style={[styles.label, selected && styles.labelSelected]}>
          {label}
        </AppText>
        {hint ? (
          <AppText variant="caption" muted style={styles.hint}>
            {hint}
          </AppText>
        ) : null}
      </View>

      <View style={[styles.indicator, selected && styles.indicatorSelected]}>
        {selected ? <Ionicons name="checkmark" size={14} color={colors.white} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: 14,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardSelected: {
    backgroundColor: colors.beige,
    borderColor: colors.black,
  },
  cardPressed: {
    opacity: 0.82,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  label: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    lineHeight: 21,
    color: colors.black,
  },
  labelSelected: {
    color: colors.black,
  },
  hint: {
    fontSize: 12,
    lineHeight: 16,
  },
  indicator: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.beigeDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicatorSelected: {
    backgroundColor: colors.black,
    borderColor: colors.black,
  },
});
