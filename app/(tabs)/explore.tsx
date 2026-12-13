import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { SuggestedUsersStrip } from '@/components/explore';
import { MasonryGrid, MasonryItem } from '@/components/inspiration';
import { FollowButton } from '@/components/profile';
import { AppText, Avatar } from '@/components/ui';
import { postService } from '@/services/postService';
import { userService } from '@/services/userService';
import { useAuthStore } from '@/store/authStore';
import { useFollowStore } from '@/store/followStore';
import { colors, fonts, radius, spacing } from '@/theme';
import type { ExplorePostItem, PostType, User } from '@/types/models';
import { getPostTypeLabel } from '@/utils/postType';

type FilterOption = {
  value: PostType | 'all';
  label: string;
};

const FILTER_OPTIONS: FilterOption[] = [
  { value: 'all', label: 'Tümü' },
  { value: 'daily_outfit', label: 'Günlük kombin' },
  { value: 'outfit_request', label: 'Kombin önerisi' },
  { value: 'styling_question', label: 'Kombinleme sorusu' },
  { value: 'undecided', label: 'Kararsızım' },
];

const PAGE_SIZE = 6;

type ExploreMasonryItem = MasonryItem & {
  postId: string;
};

export default function ExploreScreen() {
  const currentUser = useAuthStore((s) => s.user);
  const viewerId = currentUser?.id;

  const follows = useFollowStore((s) => s.follows);
  const loadedForViewerId = useFollowStore((s) => s.loadedForViewerId);
  const loadFollows = useFollowStore((s) => s.loadFollows);

  // Arama durumu
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [searching, setSearching] = useState(false);

  // Keşif durumu
  const [suggestedUsers, setSuggestedUsers] = useState<User[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(true);

  const [selectedType, setSelectedType] = useState<PostType | 'all'>('all');
  const [exploreItems, setExploreItems] = useState<ExplorePostItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [postsError, setPostsError] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadingMoreRef = useRef(false);

  useEffect(() => {
    if (viewerId && loadedForViewerId !== viewerId) {
      loadFollows(viewerId);
    }
  }, [viewerId, loadedForViewerId, loadFollows]);

  // Arama metni için kısa gecikme (debounce: 240ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 240);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Kullanıcı arama
  useEffect(() => {
    let active = true;
    if (!debouncedQuery) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    userService
      .searchUsers(debouncedQuery, viewerId)
      .then((results) => {
        if (active) setSearchResults(results);
      })
      .finally(() => {
        if (active) setSearching(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedQuery, viewerId]);

  const fetchSuggestions = useCallback(async () => {
    if (!viewerId) return;
    try {
      const users = await userService.getSuggestedUsers(viewerId);
      setSuggestedUsers(users);
    } finally {
      setLoadingSuggestions(false);
    }
  }, [viewerId]);

  const fetchFirstPage = useCallback(
    async (typeFilter: PostType | 'all', opts?: { silent?: boolean }) => {
      if (!viewerId) return;
      if (!opts?.silent) setLoadingPosts(true);
      setPostsError(null);
      try {
        const page = await postService.getExplorePosts(viewerId, {
          type: typeFilter === 'all' ? undefined : typeFilter,
          cursor: null,
          limit: PAGE_SIZE,
        });
        setExploreItems(page.items);
        setNextCursor(page.nextCursor);
      } catch (err) {
        setPostsError(
          err instanceof Error && err.message
            ? err.message
            : 'Keşif gönderileri yüklenirken bir sorun oluştu.',
        );
      } finally {
        setLoadingPosts(false);
      }
    },
    [viewerId],
  );

  // Önerilen kullanıcılar ve keşif akışı takip değişiklikleriyle senkronize kalır.
  useEffect(() => {
    if (!viewerId) return;
    fetchSuggestions();
  }, [viewerId, follows, fetchSuggestions]);

  useEffect(() => {
    if (!viewerId) return;
    fetchFirstPage(selectedType);
  }, [viewerId, selectedType, follows, fetchFirstPage]);

  const handleLoadMore = useCallback(async () => {
    if (!viewerId || !nextCursor || loadingMoreRef.current || loadingPosts) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);

    try {
      const page = await postService.getExplorePosts(viewerId, {
        type: selectedType === 'all' ? undefined : selectedType,
        cursor: nextCursor,
        limit: PAGE_SIZE,
      });
      setExploreItems((prev) => {
        const existingIds = new Set(prev.map((item) => item.post.id));
        const appended = page.items.filter((item) => !existingIds.has(item.post.id));
        return [...prev, ...appended];
      });
      setNextCursor(page.nextCursor);
    } catch {
      // Sessizce dur; kullanıcı tekrar kaydırarak veya butonla yeniden deneyebilir.
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [viewerId, nextCursor, selectedType, loadingPosts]);

  const onRefresh = useCallback(async () => {
    if (!viewerId) return;
    setRefreshing(true);
    try {
      await Promise.all([
        fetchSuggestions(),
        fetchFirstPage(selectedType, { silent: true }),
      ]);
    } finally {
      setRefreshing(false);
    }
  }, [viewerId, selectedType, fetchSuggestions, fetchFirstPage]);

  function handleScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (searchQuery.trim() || !nextCursor || loadingMoreRef.current) return;
    const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
    const distanceFromBottom = contentSize.height - (layoutMeasurement.height + contentOffset.y);
    if (distanceFromBottom < 260) {
      handleLoadMore();
    }
  }

  const masonryItems = useMemo<ExploreMasonryItem[]>(
    () =>
      exploreItems.map((entry) => ({
        id: entry.post.id,
        postId: entry.post.id,
        imageUrl: entry.post.imageUrls[0],
        cacheKey: entry.post.imagePaths?.[0],
        aspectRatio: entry.aspectRatio,
        badge: getPostTypeLabel(entry.post.type),
      })),
    [exploreItems],
  );

  const isSearchingMode = searchQuery.trim().length > 0;

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      {/* Üst başlık ve arama çubuğu */}
      <View style={styles.topArea}>
        <AppText variant="display" style={styles.pageTitle}>Explore</AppText>

        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color={colors.textMuted} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Kullanıcı adı veya isim ara…"
            placeholderTextColor={colors.brownSoft}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            style={styles.searchInput}
          />
          {searchQuery.length > 0 ? (
            <Pressable
              onPress={() => setSearchQuery('')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Aramayı temizle"
            >
              <Ionicons name="close-circle" size={18} color={colors.brownSoft} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {isSearchingMode ? (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {searching ? (
            <View style={styles.stateBox}>
              <ActivityIndicator color={colors.brown} />
              <AppText variant="caption" muted>Kullanıcılar aranıyor…</AppText>
            </View>
          ) : searchResults.length === 0 ? (
            <View style={styles.stateBox}>
              <Ionicons name="search-outline" size={24} color={colors.brown} />
              <AppText variant="heading">Sonuç bulunamadı</AppText>
              <AppText variant="caption" muted style={{ textAlign: 'center' }}>
                “{debouncedQuery || searchQuery.trim()}” için eşleşen bir kullanıcı yok.
              </AppText>
            </View>
          ) : (
            <View style={styles.searchList}>
              {searchResults.map((item) => {
                const isSelf = item.id === viewerId;
                return (
                  <View key={item.id} style={styles.userRow}>
                    <Pressable
                      onPress={() =>
                        router.push({ pathname: '/user/[username]', params: { username: item.username } })
                      }
                      style={({ pressed }) => [styles.userRowMain, pressed && { opacity: 0.72 }]}
                    >
                      <Avatar uri={item.avatarUrl} name={item.displayName || item.username} size={44} />
                      <View style={styles.userMeta}>
                        <View style={styles.userTitleLine}>
                          <AppText variant="caption" style={styles.displayName} numberOfLines={1}>
                            {item.displayName}
                          </AppText>
                          {item.isPrivate ? (
                            <Ionicons name="lock-closed-outline" size={12} color={colors.brown} />
                          ) : null}
                        </View>
                        <AppText variant="caption" muted numberOfLines={1}>
                          @{item.username}
                        </AppText>
                      </View>
                    </Pressable>

                    {isSelf ? (
                      <View style={styles.selfBadge}>
                        <AppText variant="caption" style={styles.selfBadgeText}>Sen</AppText>
                      </View>
                    ) : (
                      <FollowButton targetUser={item} compact />
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          onScroll={handleScroll}
          scrollEventThrottle={120}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.brown}
            />
          }
        >
          {/* Önerilen kullanıcılar */}
          <SuggestedUsersStrip
            users={suggestedUsers}
            loading={loadingSuggestions}
          />

          {/* Kombin keşfi başlığı + tür filtre çipleri */}
          <View style={styles.discoverSection}>
            <View style={styles.discoverHeader}>
              <AppText variant="heading">Kombin keşfi</AppText>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
            >
              {FILTER_OPTIONS.map((opt) => {
                const active = selectedType === opt.value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => setSelectedType(opt.value)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={({ pressed }) => [
                      styles.filterChip,
                      active && styles.filterChipActive,
                      pressed && { opacity: 0.78 },
                    ]}
                  >
                    <AppText
                      variant="caption"
                      style={[styles.filterText, active && styles.filterTextActive]}
                    >
                      {opt.label}
                    </AppText>
                  </Pressable>
                );
              })}
            </ScrollView>

            {loadingPosts ? (
              <View style={styles.skeletonGrid}>
                <View style={styles.skeletonCol}>
                  <View style={[styles.skeletonTile, { aspectRatio: 0.72 }]} />
                  <View style={[styles.skeletonTile, { aspectRatio: 0.96 }]} />
                </View>
                <View style={styles.skeletonCol}>
                  <View style={[styles.skeletonTile, { aspectRatio: 0.94 }]} />
                  <View style={[styles.skeletonTile, { aspectRatio: 0.7 }]} />
                </View>
              </View>
            ) : postsError ? (
              <View style={styles.stateBox}>
                <Ionicons name="alert-circle-outline" size={26} color={colors.brown} />
                <AppText variant="heading">Kombinler yüklenemedi</AppText>
                <AppText variant="caption" muted style={{ textAlign: 'center' }}>
                  {postsError}
                </AppText>
                <Pressable
                  onPress={() => fetchFirstPage(selectedType)}
                  style={({ pressed }) => [styles.loadMoreBtn, pressed && { opacity: 0.75 }]}
                >
                  <AppText variant="caption" style={styles.loadMoreText}>Tekrar dene</AppText>
                </Pressable>
              </View>
            ) : masonryItems.length === 0 ? (
              <View style={styles.stateBox}>
                <Ionicons name="compass-outline" size={26} color={colors.brown} />
                <AppText variant="heading">Gösterilecek kombin yok</AppText>
                <AppText variant="caption" muted style={{ textAlign: 'center' }}>
                  Bu filtrede henüz açık bir kombin bulunamadı.
                </AppText>
              </View>
            ) : (
              <>
                <MasonryGrid
                  items={masonryItems}
                  onPressItem={(item) =>
                    router.push({ pathname: '/post/[id]', params: { id: item.postId } })
                  }
                />

                {loadingMore ? (
                  <View style={styles.loadMoreRow}>
                    <ActivityIndicator size="small" color={colors.brown} />
                    <AppText variant="caption" muted>Daha fazla yükleniyor…</AppText>
                  </View>
                ) : nextCursor ? (
                  <Pressable
                    onPress={handleLoadMore}
                    style={({ pressed }) => [styles.loadMoreBtn, pressed && { opacity: 0.75 }]}
                  >
                    <AppText variant="caption" style={styles.loadMoreText}>Daha fazla göster</AppText>
                  </Pressable>
                ) : null}
              </>
            )}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  topArea: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm + 2,
    gap: spacing.sm + 4,
  },
  pageTitle: {
    fontSize: 34,
    lineHeight: 38,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 46,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.black,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  searchList: {
    gap: spacing.sm + 2,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  userRowMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    flex: 1,
  },
  userMeta: {
    flex: 1,
    gap: 1,
  },
  userTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  displayName: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 14,
    flexShrink: 1,
  },
  selfBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
  },
  selfBadgeText: {
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
    fontSize: 12,
  },
  discoverSection: {
    gap: spacing.md,
  },
  discoverHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  filterRow: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.black,
    borderColor: colors.black,
  },
  filterText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.textMuted,
  },
  filterTextActive: {
    color: colors.white,
  },
  skeletonGrid: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
  },
  skeletonCol: {
    flex: 1,
    gap: spacing.sm + 2,
  },
  skeletonTile: {
    width: '100%',
    borderRadius: radius.md,
    backgroundColor: colors.beige,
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
  loadMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  loadMoreBtn: {
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  loadMoreText: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 13,
  },
});
