import { memo, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { PostImageCarousel } from '@/components/feed/PostImageCarousel';
import { AppText, Avatar } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';
import type { FeedPost } from '@/types/models';
import { getPostTypeLabel } from '@/utils/postType';
import { formatRelativeTime } from '@/utils/relativeTime';

const CAPTION_TRUNCATE_THRESHOLD = 135;

type Props = {
  post: FeedPost;
  isOwner?: boolean;
  collapsibleCaption?: boolean;
  onPress?: () => void;
  onToggleLike: () => void;
  onPressComment?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
};

// Fotoğraf odaklı, minimalist gönderi kartı.
// Hem Home feed'de hem gönderi detay ekranında yeniden kullanılır.
// Çift tıkla beğeni, uzun metinde "devamını oku" ve gönderi sahibine özel düzenle/sil menüsü içerir.
export const PostCard = memo(function PostCard({
  post,
  isOwner = false,
  collapsibleCaption = true,
  onPress,
  onToggleLike,
  onPressComment,
  onEdit,
  onDelete,
}: Props) {
  const [expanded, setExpanded] = useState(false);

  const timeLabel = formatRelativeTime(post.createdAt);
  const typeLabel = getPostTypeLabel(post.type);
  const isLongCaption = collapsibleCaption && (post.caption?.length ?? 0) > CAPTION_TRUNCATE_THRESHOLD;

  const openAuthorProfile = () => {
    router.push({ pathname: '/user/[username]', params: { username: post.author.username } });
  };

  function handleDoubleTapImage() {
    // Zaten beğeniliyse sadece kalp animasyonu oynar (beğeniyi kaldırmaz, Instagram davranışı).
    if (!post.likedByMe) {
      onToggleLike();
    }
  }

  function handleOpenOwnerMenu() {
    if (!isOwner || (!onEdit && !onDelete)) return;

    const actions: Array<{ text: string; style?: 'cancel' | 'destructive'; onPress?: () => void }> = [];
    if (onEdit) {
      actions.push({ text: 'Gönderiyi düzenle', onPress: onEdit });
    }
    if (onDelete) {
      actions.push({
        text: 'Gönderiyi sil',
        style: 'destructive',
        onPress: () => {
          Alert.alert(
            'Gönderiyi sil',
            'Bu gönderi ve fotoğrafları kalıcı olarak silinecek. Devam etmek istiyor musun?',
            [
              { text: 'Vazgeç', style: 'cancel' },
              { text: 'Sil', style: 'destructive', onPress: onDelete },
            ],
          );
        },
      });
    }
    actions.push({ text: 'Vazgeç', style: 'cancel' });

    Alert.alert('Gönderi seçenekleri', undefined, actions);
  }

  const textBlock = (
    <View style={styles.body}>
      {post.caption ? (
        <View style={styles.captionWrap}>
          <AppText
            variant="body"
            numberOfLines={isLongCaption && !expanded ? 3 : undefined}
          >
            {post.caption}
          </AppText>
          {isLongCaption ? (
            <Pressable
              onPress={() => setExpanded((v) => !v)}
              hitSlop={6}
              accessibilityRole="button"
              style={({ pressed }) => pressed && { opacity: 0.65 }}
            >
              <AppText variant="caption" style={styles.readMoreText}>
                {expanded ? 'Daha az göster' : 'Devamını oku'}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}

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
      {/* Üst başlık: yazar avatarı ve kullanıcı adı, zaman, tür etiketi ve sahipse ••• menüsü */}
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

        <View style={styles.headerRight}>
          <View style={styles.typeBadge}>
            <AppText variant="caption" style={styles.typeLabel} numberOfLines={1}>
              {typeLabel}
            </AppText>
          </View>

          {isOwner && (onEdit || onDelete) ? (
            <Pressable
              onPress={handleOpenOwnerMenu}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Gönderi seçenekleri"
              style={({ pressed }) => [styles.menuBtn, pressed && { opacity: 0.65 }]}
            >
              <Ionicons name="ellipsis-horizontal" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* Büyük kombin görselleri (tek veya çoklu yatay kaydırma + çift dokunma ile beğeni) */}
      <PostImageCarousel
        imageUrls={post.imageUrls}
        imagePaths={post.imagePaths}
        onPress={onPress}
        onDoubleTap={handleDoubleTapImage}
      />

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
});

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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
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
  menuBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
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
  captionWrap: {
    gap: 4,
  },
  readMoreText: {
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
    fontSize: 12,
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
