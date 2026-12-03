import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { AppText } from './AppText';
import { colors, fonts } from '@/theme';

type Props = {
  uri?: string;
  name: string;
  size?: number;
};

// Kullanıcı profil fotoğrafı; görsel yoksa adın ilk harfini minimal dairede gösterir.
export function Avatar({ uri, name, size = 36 }: Props) {
  const initial = (name.trim()[0] ?? '?').toUpperCase();
  const radiusStyle = { width: size, height: size, borderRadius: size / 2 };

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[styles.image, radiusStyle]}
        contentFit="cover"
        transition={180}
        cachePolicy="memory-disk"
      />
    );
  }

  return (
    <View style={[styles.fallback, radiusStyle]}>
      <AppText style={[styles.initial, { fontSize: Math.round(size * 0.42) }]}>{initial}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    backgroundColor: colors.beige,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  fallback: {
    backgroundColor: colors.beige,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.beigeDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
  },
});
