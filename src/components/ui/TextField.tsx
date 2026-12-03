import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from './AppText';
import { colors, fonts, radius, spacing } from '@/theme';

type Props = TextInputProps & { label: string; error?: string };

// secureTextEntry verilirse şifre göster/gizle düğmesi otomatik eklenir.
export function TextField({ label, error, secureTextEntry, onFocus, onBlur, ...rest }: Props) {
  const [hidden, setHidden] = useState(!!secureTextEntry);
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ gap: 6 }}>
      <AppText variant="caption" muted>{label}</AppText>
      <View style={[styles.field, focused && styles.focused, !!error && styles.invalid]}>
        <TextInput
          {...rest}
          secureTextEntry={hidden}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          placeholderTextColor={colors.brownSoft}
          style={styles.input}
        />
        {secureTextEntry ? (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={12} accessibilityLabel={hidden ? 'Şifreyi göster' : 'Şifreyi gizle'}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
      {error ? <AppText variant="caption" style={{ color: colors.danger }}>{error}</AppText> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row', alignItems: 'center', height: 52, paddingHorizontal: spacing.md,
    borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white,
  },
  focused: { borderColor: colors.black },
  invalid: { borderColor: colors.danger },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.black },
});
