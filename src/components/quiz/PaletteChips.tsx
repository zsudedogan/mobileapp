import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';
import type { PaletteSwatch } from '@/types/quiz';

type Props = {
  palette: PaletteSwatch[];
};

// Renk adı + küçük dairesel renk örneği çipleri.
export function PaletteChips({ palette }: Props) {
  return (
    <View style={styles.row}>
      {palette.map((swatch) => (
        <View
          key={`${swatch.name}_${swatch.hex}`}
          style={styles.chip}
          accessible
          accessibilityLabel={`Renk: ${swatch.name}`}
        >
          <View style={[styles.dot, { backgroundColor: swatch.hex }]} />
          <AppText variant="caption" style={styles.label}>
            {swatch.name}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  dot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(17, 17, 17, 0.18)',
  },
  label: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    lineHeight: 16,
    color: colors.black,
  },
});
