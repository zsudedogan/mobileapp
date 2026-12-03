import { Pressable, StyleSheet } from 'react-native';
import { AppText } from './AppText';
import { colors, radius } from '@/theme';

type Props = { label: string; onPress?: () => void; variant?: 'primary' | 'secondary'; disabled?: boolean };

// Giriş/kayıt ve gönderi ekranlarında (sonraki adımlar) kullanılacak ortak buton.
export function Button({ label, onPress, variant = 'primary', disabled }: Props) {
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        primary ? styles.primary : styles.secondary,
        (pressed || disabled) && { opacity: disabled ? 0.4 : 0.8 },
      ]}
    >
      <AppText variant="heading" style={{ color: primary ? colors.white : colors.black }}>{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { height: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  primary: { backgroundColor: colors.black },
  secondary: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.black },
});
