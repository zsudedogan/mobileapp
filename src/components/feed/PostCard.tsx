import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Avatar } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';
import type { FeedPost } from '@/types/models';
import { getPostTypeLabel } from '@/utils/postType';
import { formatRelativeTime } from '@/utils/relativeTime';

type Props = {
  post: FeedPost;
  onPress?: () => void;
  onToggleLike: () => void;
  onPressComment?: () => void;
};

// Fotoğraf odaklı, minimalist gönderi kartı.
// Hem Home feed'de hem gönderi detay ekranında (onPress olmadan) yeniden kullanılır.
export function PostCard({ post, onPress, onToggleLike, onPressComment }: Props) {
  const imageUri = post.imageUrls[0];
  const timeLabel = formatRelativeTime(post.createdAt);
  const typeLabel = getPostTypeLabel(post.type);

  const openAuthorProfile = () => {
    router.push({ pathname: '/user/[username]', params: { username: post.author.username } });
  };

  const imageBlock = imageUri ? (
    <View style={styles.imageWrapper}>
      <Image
        source={{ uri: imageUri }}
        style={styles.image}
        contentFit="cover"
        transition={220}
        cachePolicy="memory-disk"
      />
    </View>
  ) : null;

  const textBlock = (
    <View style={styles.body}>
      {post.caption ? <AppText variant="body">{post.caption}</AppText> : null}
      {post.question ? (
        <View style={styles.questionBox}>
          <AppText variant="quote" style={styles.questionText}>
            “{post.question}”
          </AppText>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={styles.card}>
      {/* Üst başlık: yazar avatarı ve kullanıcı adı (profiline gider), zaman ve gönderi türü etiketi */}
      <View style={styles.header}>
        <Pressable
          onPress={openAuthorProfile}
          accessibilityRole="button"
          accessibilityLabel={`@${post.author.username} profiline git`}
          style={({ pressed }) => [styles.authorRow, pressed && { opacity: 0.72 }]}
        >
          <Avatar uri={post.author.avatarUrl} name={post.author.displayName || post.author.username} size={36} />
          <View style={styles.authorMeta}>
            <AppText variant="caption" style={styles.username} numberOfLines={1}>
              @{post.author.username}
            </AppText>
            <AppText variant="caption" muted style={styles.time}>
              {timeLabel}
            </AppText>
          </View>
        </Pressable>

        <View style={styles.typeBadge}>
          <AppText variant="caption" style={styles.typeLabel} numberOfLines={1}>
            {typeLabel}
          </AppText>
        </View>
      </View>

      {/* Büyük kombin görseli */}
      {onPress ? (
        <Pressable onPress={onPress} style={({ pressed }) => pressed && styles.imagePressed}>
          {imageBlock}
        </Pressable>
      ) : (
        imageBlock
      )}

      {/* Beğeni ve yorum aksiyonları */}
      <View style={styles.actions}>
        <Pressable
          onPress={onToggleLike}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={post.likedByMe ? 'Beğeniyi kaldır' : 'Beğen'}
          style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
        >
          <Ionicons
            name={post.likedByMe ? 'heart' : 'heart-outline'}
            size={22}
            color={post.likedByMe ? colors.black : colors.textMuted}
          />
          <AppText variant="caption" style={[styles.actionCount, post.likedByMe && styles.actionCountActive]}>
            {post.likeCount}
          </AppText>
        </Pressable>

        <Pressable
          onPress={onPressComment ?? onPress}
          disabled={!onPressComment && !onPress}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Yorumları gör"
          style={({ pressed }) => [styles.actionButton, pressed && styles.actionPressed]}
        >
          <Ionicons name="chatbubble-outline" size={20} color={colors.textMuted} />
          <AppText variant="caption" style={styles.actionCount}>
            {post.commentCount}
          </AppText>
        </Pressable>
      </View>

      {/* Açıklama ve varsa vurgulu soru */}
      {onPress ? (
        <Pressable onPress={onPress}>{textBlock}</Pressable>
      ) : (
        textBlock
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    flex: 1,
  },
  authorMeta: {
    flex: 1,
    gap: 1,
  },
  username: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 14,
  },
  time: {
    fontSize: 12,
    lineHeight: 15,
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
  },
  typeLabel: {
    fontSize: 11,
    lineHeight: 15,
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
  },
  imageWrapper: {
    width: '100%',
    aspectRatio: 4 / 5,
    backgroundColor: colors.beige,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imagePressed: {
    opacity: 0.94,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingTop: 12,
    paddingBottom: 6,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionPressed: {
    opacity: 0.65,
  },
  actionCount: {
    fontFamily: fonts.bodyMedium,
    color: colors.textMuted,
    fontSize: 14,
  },
  actionCountActive: {
    color: colors.black,
  },
  body: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    paddingTop: 4,
    gap: spacing.sm + 2,
  },
  questionBox: {
    paddingLeft: spacing.md - 2,
    paddingVertical: spacing.xs + 2,
    paddingRight: spacing.sm,
    borderLeftWidth: 2,
    borderLeftColor: colors.brown,
    backgroundColor: colors.cream,
    borderTopRightRadius: radius.sm,
    borderBottomRightRadius: radius.sm,
  },
  questionText: {
    color: colors.black,
  },
});
