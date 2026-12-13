import { useState } from 'react';
import {
  FlatList,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { AppText } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';

type Props = {
  imageUrls: string[];
  imagePaths?: string[];
  onPress?: () => void;
};

// Gönderi fotoğrafları için tutarlı 4:5 (cover) görüntüleyici.
// Birden fazla fotoğraf varsa yatay sayfalama, nokta göstergesi ve küçük sayaç gösterir.
// Kısa ömürlü imzalı URL'ler yenilense bile expo-image önbelleği sabit Storage yolunu (cacheKey) kullanır.
export function PostImageCarousel({ imageUrls, imagePaths, onPress }: Props) {
  const [width, setWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);

  if (imageUrls.length === 0) return null;

  if (imageUrls.length === 1) {
    const singleImage = (
      <View style={styles.singleWrapper}>
        <Image
          source={{ uri: imageUrls[0], cacheKey: imagePaths?.[0] }}
          style={styles.fill}
          contentFit="cover"
          transition={220}
          cachePolicy="memory-disk"
        />
      </View>
    );

    return onPress ? (
      <Pressable onPress={onPress} style={({ pressed }) => pressed && styles.pressed}>
        {singleImage}
      </Pressable>
    ) : (
      singleImage
    );
  }

  function handleLayout(event: LayoutChangeEvent) {
    const nextWidth = Math.round(event.nativeEvent.layout.width);
    if (nextWidth > 0 && nextWidth !== width) {
      setWidth(nextWidth);
    }
  }

  function handleScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!width) return;
    const offsetX = event.nativeEvent.contentOffset.x;
    const nextIndex = Math.round(offsetX / width);
    const clamped = Math.max(0, Math.min(imageUrls.length - 1, nextIndex));
    if (clamped !== activeIndex) {
      setActiveIndex(clamped);
    }
  }

  const height = width > 0 ? Math.round((width * 5) / 4) : 0;

  return (
    <View style={styles.carouselContainer} onLayout={handleLayout}>
      <View style={styles.viewport}>
        {width > 0 ? (
          <FlatList
            data={imageUrls}
            horizontal
            pagingEnabled
            bounces={false}
            showsHorizontalScrollIndicator={false}
            keyExtractor={(uri, index) => imagePaths?.[index] ?? `${uri}_${index}`}
            onScroll={handleScroll}
            scrollEventThrottle={16}
            getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
            renderItem={({ item, index }) => {
              const slide = (
                <Image
                  source={{ uri: item, cacheKey: imagePaths?.[index] }}
                  style={{ width, height }}
                  contentFit="cover"
                  transition={200}
                  cachePolicy="memory-disk"
                />
              );

              return onPress ? (
                <Pressable onPress={onPress} style={({ pressed }) => pressed && styles.pressed}>
                  {slide}
                </Pressable>
              ) : (
                slide
              );
            }}
          />
        ) : null}

        {/* Sağ üstte sade fotoğraf sayacı */}
        <View pointerEvents="none" style={styles.counterBadge}>
          <AppText variant="caption" style={styles.counterText}>
            {activeIndex + 1} / {imageUrls.length}
          </AppText>
        </View>
      </View>

      {/* Alt nokta göstergesi */}
      <View style={styles.dotsRow}>
        {imageUrls.map((_, index) => (
          <View
            key={index}
            style={[styles.dot, index === activeIndex && styles.dotActive]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  singleWrapper: {
    width: '100%',
    aspectRatio: 4 / 5,
    backgroundColor: colors.beige,
  },
  fill: {
    width: '100%',
    height: '100%',
  },
  pressed: {
    opacity: 0.94,
  },
  carouselContainer: {
    width: '100%',
  },
  viewport: {
    width: '100%',
    aspectRatio: 4 / 5,
    backgroundColor: colors.beige,
    overflow: 'hidden',
  },
  counterBadge: {
    position: 'absolute',
    top: spacing.sm + 4,
    right: spacing.sm + 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(17, 17, 17, 0.65)',
  },
  counterText: {
    color: colors.white,
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    lineHeight: 15,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: spacing.sm + 2,
    paddingBottom: 2,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.beigeDeep,
  },
  dotActive: {
    width: 16,
    backgroundColor: colors.black,
  },
});
