import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';

type Props = {
  imageUrls: string[];
  imagePaths?: string[];
  onPress?: () => void;
  onDoubleTap?: () => void;
};

const DOUBLE_TAP_DELAY_MS = 240;

// Gönderi fotoğrafları için tutarlı 4:5 (cover) görüntüleyici.
// Birden fazla fotoğraf varsa yatay sayfalama, nokta göstergesi ve küçük sayaç gösterir.
// Çift dokunma ile beğeni kalp animasyonu destekler; sabit cacheKey ile titremeden yüklenir.
export function PostImageCarousel({ imageUrls, imagePaths, onPress, onDoubleTap }: Props) {
  const [width, setWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const lastTapRef = useRef(0);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heartScale = useRef(new Animated.Value(0)).current;
  const heartOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current) clearTimeout(singleTapTimerRef.current);
    };
  }, []);

  if (imageUrls.length === 0) return null;

  function triggerHeartBurst() {
    heartScale.setValue(0.45);
    heartOpacity.setValue(0.95);
    Animated.parallel([
      Animated.sequence([
        Animated.spring(heartScale, {
          toValue: 1.12,
          friction: 4,
          tension: 120,
          useNativeDriver: true,
        }),
        Animated.timing(heartScale, {
          toValue: 0.96,
          duration: 140,
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.delay(340),
        Animated.timing(heartOpacity, {
          toValue: 0,
          duration: 240,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }

  function handleImageTap() {
    if (!onDoubleTap) {
      onPress?.();
      return;
    }

    const now = Date.now();
    if (now - lastTapRef.current < DOUBLE_TAP_DELAY_MS) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = 0;
      triggerHeartBurst();
      onDoubleTap();
      return;
    }

    lastTapRef.current = now;
    if (onPress) {
      singleTapTimerRef.current = setTimeout(() => {
        singleTapTimerRef.current = null;
        onPress();
      }, DOUBLE_TAP_DELAY_MS);
    }
  }

  const heartOverlay = (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.heartOverlay,
        { opacity: heartOpacity, transform: [{ scale: heartScale }] },
      ]}
    >
      <Ionicons name="heart" size={82} color={colors.white} />
    </Animated.View>
  );

  if (imageUrls.length === 1) {
    const singleImage = (
      <View style={styles.singleWrapper}>
        <Image
          source={{ uri: imageUrls[0], cacheKey: imagePaths?.[0] }}
          style={styles.fill}
          contentFit="cover"
          transition={200}
          cachePolicy="memory-disk"
          recyclingKey={imagePaths?.[0] ?? imageUrls[0]}
        />
        {heartOverlay}
      </View>
    );

    return onPress || onDoubleTap ? (
      <Pressable onPress={handleImageTap} style={({ pressed }) => pressed && styles.pressed}>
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
                  transition={180}
                  cachePolicy="memory-disk"
                  recyclingKey={imagePaths?.[index] ?? item}
                />
              );

              return onPress || onDoubleTap ? (
                <Pressable onPress={handleImageTap} style={({ pressed }) => pressed && styles.pressed}>
                  {slide}
                </Pressable>
              ) : (
                slide
              );
            }}
          />
        ) : null}

        {heartOverlay}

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
    opacity: 0.96,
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
  heartOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 10,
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
