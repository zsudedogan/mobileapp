import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';

// Gizli hesapta onaylı takipçi olmayan kullanıcıya ızgara yerine gösterilen durum.
export function PrivateAccountNotice() {
  return (
    <View style={styles.box}>
      <View style={styles.iconCircle}>
        <Ionicons name="lock-closed-outline" size={24} color={colors.brown} />
      </View>
      <AppText variant="heading">Bu hesap gizli</AppText>
      <AppText variant="caption" muted style={styles.text}>
        Bu hesap gizli. Gönderileri görmek için takip isteği gönder.
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.beige,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  text: {
    textAlign: 'center',
  },
});
