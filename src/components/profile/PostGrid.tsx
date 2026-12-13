import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '@/components/ui';
import { colors, radius, spacing } from '@/theme';
import type { FeedPost } from '@/types/models';

type Props = {
  posts: FeedPost[];
  emptyTitle?: string;
  emptyDescription?: string;
};

// Profil gönderileri için 3 sütunlu sade, görsel odaklı ızgara.
export function PostGrid({
  posts,
  emptyTitle = 'Henüz gönderi yok',
  emptyDescription = 'Paylaşılan kombinler burada ızgara halinde görünecek.',
}: Props) {
  if (posts.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Ionicons name="images-outline" size={26} color={colors.brown} />
        <AppText variant="heading">{emptyTitle}</AppText>
        <AppText variant="caption" muted style={styles.emptyText}>
          {emptyDescription}
        </AppText>
      </View>
    );
  }

  return (
    <View style={styles.grid}>
      {posts.map((post) => {
        const uri = post.imageUrls[0];
        return (
          <Pressable
            key={post.id}
            onPress={() => router.push({ pathname: '/post/[id]', params: { id: post.id } })}
            accessibilityRole="button"
            accessibilityLabel="Gönderi detayına git"
            style={({ pressed }) => [styles.tile, pressed && { opacity: 0.85 }]}
          >
            {uri ? (
              <Image
                source={{ uri, cacheKey: post.imagePaths?.[0] }}
                style={styles.image}
                contentFit="cover"
                transition={180}
                cachePolicy="memory-disk"
              />
            ) : (
              <View style={styles.placeholder}>
                <Ionicons name="image-outline" size={20} color={colors.brownSoft} />
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  tile: {
    width: '32.3%',
    aspectRatio: 1,
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: colors.beige,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyText: {
    textAlign: 'center',
  },
});
