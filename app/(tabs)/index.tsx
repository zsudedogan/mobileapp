import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  PanResponder,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PostCard } from '@/components/feed/PostCard';
import { StoryBar } from '@/components/story';
import { AppText, Button } from '@/components/ui';
import { WeatherCard } from '@/components/weather/WeatherCard';
import { APP_NAME } from '@/config/app';
import { useAuthStore } from '@/store/authStore';
import { applyPostInteractions, useFeedStore } from '@/store/feedStore';
import { useFollowStore } from '@/store/followStore';
import { useStoryStore } from '@/store/storyStore';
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

  const storyRings = useStoryStore((s) => s.rings);
  const loadStoryRings = useStoryStore((s) => s.loadRings);

  const [weatherRefreshKey, setWeatherRefreshKey] = useState(0);
  const openingCameraRef = useRef(false);

  const openStoryCamera = useCallback(() => {
    if (openingCameraRef.current) return;
    openingCameraRef.current = true;
    router.push('/camera');
    setTimeout(() => {
      openingCameraRef.current = false;
    }, 500);
  }, []);

  // Sol kenardan sağa kaydırınca Instagram tarzı tam ekran Story kamerasını açar
  // (yatay gönderi kaydırması ve StoryBar ile çakışmaz).
  const edgeSwipeResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_evt, g) =>
          g.dx > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.4,
        onPanResponderRelease: (_evt, g) => {
          if (g.dx > 42 || g.vx > 0.35) {
            openStoryCamera();
          }
        },
      }),
    [openStoryCamera],
  );

  useEffect(() => {
    if (viewerId && loadedForViewerId !== viewerId) {
      loadFollows(viewerId);
    }
  }, [viewerId, loadedForViewerId, loadFollows]);

  useEffect(() => {
    if (viewerId) {
      loadFeed(viewerId);
      loadStoryRings(viewerId);
    }
  }, [viewerId, follows, loadFeed, loadStoryRings]);

  // Story izleyicisinden veya profil/takip değişikliğinden dönünce story halkalarını tazele.
  useFocusEffect(
    useCallback(() => {
      if (viewerId) {
        loadStoryRings(viewerId);
      }
    }, [viewerId, loadStoryRings]),
  );

  const posts = useMemo(
    () => basePosts.map((post) => applyPostInteractions(post, viewerId, likedByUser, addedComments)),
    [basePosts, viewerId, likedByUser, addedComments],
  );

  const onRefresh = useCallback(() => {
    setWeatherRefreshKey((k) => k + 1);
    if (viewerId) {
      loadFeed(viewerId, { refresh: true });
      loadStoryRings(viewerId);
    }
  }, [viewerId, loadFeed, loadStoryRings]);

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
              onPress={openStoryCamera}
              accessibilityRole="button"
              accessibilityLabel="Story kamerasını aç"
              style={({ pressed }) => [styles.aiButton, pressed && styles.newPostPressed]}
            >
              <Ionicons name="camera-outline" size={19} color={colors.black} />
            </Pressable>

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

        <StoryBar rings={storyRings} />

        <View style={styles.feedHeadingRow}>
          <AppText variant="heading">Akış</AppText>
        </View>
      </View>
    ),
    [weatherRefreshKey, storyRings, openStoryCamera],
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

      {/* Instagram tarzı sol kenardan sağa kaydırarak Story kamerasını açma alanı */}
      <View
        {...edgeSwipeResponder.panHandlers}
        style={styles.edgeSwipeZone}
        pointerEvents="box-only"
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
  edgeSwipeZone: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 24,
    zIndex: 20,
  },
});
