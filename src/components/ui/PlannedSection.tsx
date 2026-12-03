import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from './AppText';
import { colors, radius, spacing } from '@/theme';

type Props = { icon: keyof typeof Ionicons.glyphMap; title: string; description: string; step: number };

// Henüz geliştirilmemiş bölümlerin yer tutucusu. Çalışıyormuş gibi görünmez,
// hangi adımda ekleneceğini açıkça söyler.
export function PlannedSection({ icon, title, description, step }: Props) {
  return (
    <View style={styles.box}>
      <Ionicons name={icon} size={24} color={colors.brown} />
      <AppText variant="heading">{title}</AppText>
      <AppText variant="caption" muted style={{ textAlign: 'center' }}>{description}</AppText>
      <AppText variant="caption" style={styles.badge}>Adım {step}'te eklenecek</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center', gap: spacing.sm, padding: spacing.lg,
    borderRadius: radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.beigeDeep,
    backgroundColor: colors.white,
  },
  badge: { marginTop: spacing.xs, paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.beige, overflow: 'hidden' },
});
