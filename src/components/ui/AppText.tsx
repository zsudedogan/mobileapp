import { Text, TextProps } from 'react-native';
import { colors, textStyles, TextVariant } from '@/theme';

type Props = TextProps & { variant?: TextVariant; muted?: boolean };

// Tüm metinler bu bileşenden geçer: yazı tipi ve renk tek yerden yönetilir.
export function AppText({ variant = 'body', muted, style, ...rest }: Props) {
  return <Text {...rest} style={[textStyles[variant], { color: muted ? colors.textMuted : colors.black }, style]} />;
}
