import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PostCard } from '@/components/feed/PostCard';
import { AppText, Button } from '@/components/ui';
import { WeatherCard } from '@/components/weather/WeatherCard';
import { APP_NAME } from '@/config/app';
import { useAuthStore } from '@/store/authStore';
import { applyPostInteractions, useFeedStore } from '@/store/feedStore';
import { useFollowStore } from '@/store/followStore';
import { colors, fonts, radius, spacing } from '@/theme';
import type { FeedPost } from '@/types/models';

export default function HomeScreen() {
  const user = useAuthStore((s) => s.user);
  const viewerId = user?.id;

  const basePosts = useFeedStore((s) => s.basePosts);
  const likedByUser = useFeedStore((s) => s.likedByUser);
  const addedComments = useFeedStore((s) => s.addedComments);
  const nextCursor = useFeedStore((s) => s.nextCursor);
  const loading = useFeedStore((s) => s.loading);
  const loadingMore = useFeedStore((s) => s.loadingMore);
  const refreshing = useFeedStore((s) => s.refreshing);
  const error = useFeedStore((s) => s.error);
  const loadFeed = useFeedStore((s) => s.loadFeed);
  const loadMoreFeed = useFeedStore((s) => s.loadMoreFeed);
  const toggleLike = useFeedStore((s) => s.toggleLike);

  const follows = useFollowStore((s) => s.follows);
  const loadedForViewerId = useFollowStore((s) => s.loadedForViewerId);
  const loadFollows = useFollowStore((s) => s.loadFollows);

  const [weatherRefreshKey, setWeatherRefreshKey] = useState(0);

  useEffect(() => {
    if (viewerId && loadedForViewerId !== viewerId) {
      loadFollows(viewerId);
    }
  }, [viewerId, loadedForViewerId, loadFollows]);

  useEffect(() => {
    if (viewerId) {
      loadFeed(viewerId);
    }
  }, [viewerId, follows, loadFeed]);

  const posts = useMemo(
    () => basePosts.map((post) => applyPostInteractions(post, viewerId, likedByUser, addedComments)),
    [basePosts, viewerId, likedByUser, addedComments],
  );

  const onRefresh = useCallback(() => {
    setWeatherRefreshKey((k) => k + 1);
    if (viewerId) {
      loadFeed(viewerId, { refresh: true });
    }
  }, [viewerId, loadFeed]);

  const handleEndReached = useCallback(() => {
    if (viewerId && nextCursor && !loading && !loadingMore) {
      loadMoreFeed(viewerId);
    }
  }, [viewerId, nextCursor, loading, loadingMore, loadMoreFeed]);

  const handleToggleLike = useCallback(
    (postId: string) => {
      if (!viewerId) return;
      toggleLike(postId, viewerId).catch((err) => {
        Alert.alert(
          'Beğeni güncellenemedi',
          err instanceof Error && err.message ? err.message : 'Lütfen tekrar dene.',
        );
      });
    },
    [viewerId, toggleLike],
  );

  const renderItem = useCallback(
    ({ item }: { item: FeedPost }) => (
      <PostCard
        post={item}
        onPress={() => router.push({ pathname: '/post/[id]', params: { id: item.id } })}
        onToggleLike={() => handleToggleLike(item.id)}
      />
    ),
    [handleToggleLike],
  );

  const header = useMemo(
    () => (
      <View style={styles.headerBlock}>
        <View style={styles.topBar}>
          <View style={{ gap: 2 }}>
            <AppText variant="display">{APP_NAME}</AppText>
            <AppText variant="quote" muted>Bugün ne giysem?</AppText>
          </View>

          <View style={styles.topActions}>
            <Pressable
              onPress={() => router.push('/(tabs)/stylist')}
              accessibilityRole="button"
              accessibilityLabel="AI Stylist’i aç"
              style={({ pressed }) => [styles.aiButton, pressed && styles.newPostPressed]}
            >
              <Ionicons name="sparkles-outline" size={18} color={colors.brown} />
            </Pressable>

            <Pressable
              onPress={() => router.push('/(tabs)/create')}
              accessibilityRole="button"
              accessibilityLabel="Yeni gönderi oluştur"
              style={({ pressed }) => [styles.newPostButton, pressed && styles.newPostPressed]}
            >
              <Ionicons name="add" size={18} color={colors.white} />
              <AppText variant="caption" style={styles.newPostLabel}>Yeni</AppText>
            </Pressable>
          </View>
        </View>

        <WeatherCard refreshKey={weatherRefreshKey} />

        {/* Story akışı yeni Supabase altyapısına Adım 11'de taşınacak */}
        <View style={styles.storyNoticeCard}>
          <View style={styles.storyNoticeIcon}>
            <Ionicons name="aperture-outline" size={18} color={colors.brown} />
          </View>
          <View style={styles.storyNoticeBody}>
            <AppText variant="caption" style={styles.storyNoticeTitle}>
              Story’ler yeni altyapıya taşınıyor
            </AppText>
            <AppText variant="caption" muted style={styles.storyNoticeDesc}>
              24 saatlik story ve anketler Adım 11’de gerçek bulut desteğiyle açılacak.
            </AppText>
          </View>
          <View style={styles.storyNoticeBadge}>
            <AppText variant="caption" style={styles.storyNoticeBadgeText}>Adım 11</AppText>
          </View>
        </View>

        <View style={styles.feedHeadingRow}>
          <AppText variant="heading">Akış</AppText>
        </View>
      </View>
    ),
    [weatherRefreshKey],
  );

  const emptyComponent = useMemo(() => {
    if (loading) {
      return (
        <View style={styles.stateBox}>
          <ActivityIndicator color={colors.brown} />
          <AppText variant="caption" muted>Kombinler yükleniyor…</AppText>
        </View>
      );
    }

    if (error) {
      return (
        <View style={styles.stateBox}>
          <Ionicons name="alert-circle-outline" size={26} color={colors.brown} />
          <AppText variant="heading">Akış yüklenemedi</AppText>
          <AppText variant="caption" muted style={styles.centerText}>{error}</AppText>
          {viewerId ? (
            <View style={{ marginTop: spacing.xs }}>
              <Button label="Tekrar dene" variant="secondary" onPress={() => loadFeed(viewerId)} />
            </View>
          ) : null}
        </View>
      );
    }

    return (
      <View style={styles.stateBox}>
        <Ionicons name="sparkles-outline" size={26} color={colors.brown} />
        <AppText variant="heading">Henüz kombin yok</AppText>
        <AppText variant="caption" muted style={styles.centerText}>
          Takip ettiğin kişilerin kombinleri ve kendi paylaşımların burada görünecek.
        </AppText>
      </View>
    );
  }, [loading, error, viewerId, loadFeed]);

  const footerComponent = useMemo(() => {
    if (!loadingMore) return null;
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator size="small" color={colors.brown} />
        <AppText variant="caption" muted>Daha fazla kombin yükleniyor…</AppText>
      </View>
    );
  }, [loadingMore]);

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListEmptyComponent={emptyComponent}
        ListFooterComponent={footerComponent}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.4}
        contentContainerStyle={styles.listContent}
        ItemSeparatorComponent={() => <View style={{ height: spacing.lg }} />}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.brown}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  headerBlock: {
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  aiButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newPostButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
  },
  newPostPressed: {
    opacity: 0.8,
  },
  newPostLabel: {
    color: colors.white,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
  },
  feedHeadingRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  stateBox: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  centerText: {
    textAlign: 'center',
  },
  footerLoader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  storyNoticeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 4,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.beigeDeep,
  },
  storyNoticeIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.beige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyNoticeBody: {
    flex: 1,
    gap: 2,
  },
  storyNoticeTitle: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 13,
    lineHeight: 17,
  },
  storyNoticeDesc: {
    fontSize: 12,
    lineHeight: 16,
  },
  storyNoticeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
  },
  storyNoticeBadgeText: {
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
    fontSize: 11,
    lineHeight: 15,
  },
});
