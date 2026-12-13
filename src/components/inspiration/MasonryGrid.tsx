import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { AppText } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';

export type MasonryItem = {
  id: string;
  imageUrl: string;
  cacheKey?: string;
  aspectRatio: number;
  title?: string;
  badge?: string;
};

type Props<T extends MasonryItem> = {
  items: T[];
  onPressItem?: (item: T) => void;
  gap?: number;
};

// Genel amaçlı, 2 sütunlu dengeli masonry ızgara bileşeni (ek kütüphane gerektirmez).
// Hem gönderi detayındaki İlham alanında hem Explore kombin keşfinde kullanılır.
export function MasonryGrid<T extends MasonryItem>({
  items,
  onPressItem,
  gap = spacing.sm + 2,
}: Props<T>) {
  const { leftColumn, rightColumn } = useMemo(() => {
    const left: T[] = [];
    const right: T[] = [];
    let leftHeight = 0;
    let rightHeight = 0;

    for (const item of items) {
      const safeRatio = item.aspectRatio > 0.3 && item.aspectRatio < 3 ? item.aspectRatio : 0.8;
      // Göreli yükseklik = 1 / (genişlik / yükseklik), başlık varsa küçük sabit eklenir.
      const weight = 1 / safeRatio + (item.title ? 0.18 : 0);

      if (leftHeight <= rightHeight) {
        left.push(item);
        leftHeight += weight;
      } else {
        right.push(item);
        rightHeight += weight;
      }
    }

    return { leftColumn: left, rightColumn: right };
  }, [items]);

  const renderColumn = (columnItems: T[]) => (
    <View style={[styles.column, { gap }]}>
      {columnItems.map((item) => {
        const safeRatio = item.aspectRatio > 0.3 && item.aspectRatio < 3 ? item.aspectRatio : 0.8;
        return (
          <Pressable
            key={item.id}
            onPress={() => onPressItem?.(item)}
            disabled={!onPressItem}
            accessibilityRole="button"
            accessibilityLabel={item.title ?? item.badge ?? 'Görseli aç'}
            style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
          >
            <View style={[styles.imageWrap, { aspectRatio: safeRatio }]}>
              <Image
                source={{ uri: item.imageUrl, cacheKey: item.cacheKey }}
                style={styles.image}
                contentFit="cover"
                transition={200}
                cachePolicy="memory-disk"
              />
              {item.badge ? (
                <View pointerEvents="none" style={styles.badgePill}>
                  <AppText variant="caption" style={styles.badgeText} numberOfLines={1}>
                    {item.badge}
                  </AppText>
                </View>
              ) : null}
            </View>
            {item.title ? (
              <AppText variant="caption" muted numberOfLines={2} style={styles.caption}>
                {item.title}
              </AppText>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={[styles.row, { gap }]}>
      {renderColumn(leftColumn)}
      {renderColumn(rightColumn)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  column: {
    flex: 1,
  },
  card: {
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  cardPressed: {
    opacity: 0.85,
  },
  imageWrap: {
    width: '100%',
    backgroundColor: colors.beige,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  badgePill: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    maxWidth: '88%',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(246, 241, 232, 0.92)',
  },
  badgeText: {
    fontSize: 10,
    lineHeight: 14,
    fontFamily: fonts.bodyMedium,
    color: colors.black,
  },
  caption: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.sm,
    fontSize: 12,
    lineHeight: 16,
  },
});
