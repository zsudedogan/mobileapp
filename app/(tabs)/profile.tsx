import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { PostGrid, ProfileHeader } from '@/components/profile';
import { AppText, Button, Screen } from '@/components/ui';
import { postService } from '@/services/postService';
import { ProfileStats, userService } from '@/services/userService';
import { useAuthStore } from '@/store/authStore';
import { useFeedStore } from '@/store/feedStore';
import {
  getPendingIncomingIds,
  useFollowStore,
} from '@/store/followStore';
import { useStoryStore } from '@/store/storyStore';
import { colors, fonts, radius, spacing } from '@/theme';
import type { FeedPost } from '@/types/models';

export default function ProfileScreen() {
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);

  const feedPostsCount = useFeedStore((s) => s.basePosts.length);
  const follows = useFollowStore((s) => s.follows);
  const loadedForViewerId = useFollowStore((s) => s.loadedForViewerId);
  const loadFollows = useFollowStore((s) => s.loadFollows);
  const storyRings = useStoryStore((s) => s.rings);
  const loadStoryRings = useStoryStore((s) => s.loadRings);

  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [stats, setStats] = useState<ProfileStats>({ postCount: 0, followerCount: 0, followingCount: 0 });

  const myRing = useMemo(() => storyRings.find((r) => r.isSelf), [storyRings]);
  const hasActiveStory = Boolean(myRing && myRing.stories.length > 0);

  const refreshProfileData = useCallback(() => {
    if (!user?.id) return;
    postService.getPostsByAuthor(user.id, user.id).then(setPosts).catch(() => {});
    userService.getProfileStats(user.id).then(setStats).catch(() => {});
    loadStoryRings(user.id);
  }, [user?.id, loadStoryRings]);

  useEffect(() => {
    if (user?.id && loadedForViewerId !== user.id) {
      loadFollows(user.id);
    }
  }, [user?.id, loadedForViewerId, loadFollows]);

  useEffect(() => {
    refreshProfileData();
  }, [refreshProfileData, user?.username, user?.avatarUrl, follows, feedPostsCount]);

  useFocusEffect(
    useCallback(() => {
      refreshProfileData();
    }, [refreshProfileData]),
  );

  const followerCount = stats.followerCount;
  const followingCount = stats.followingCount;
  const pendingRequestCount = useMemo(
    () => (user ? getPendingIncomingIds(follows, user.id).length : 0),
    [follows, user],
  );

  if (!user) return null;

  return (
    <Screen>
      {/* Üst çubuk: başlık + gizlilik ayarları ikonu */}
      <View style={styles.topBar}>
        <AppText variant="display" style={styles.pageTitle}>Profile</AppText>
        <Pressable
          onPress={() => router.push('/settings/privacy')}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Gizlilik ve hesap ayarları"
          style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="settings-outline" size={21} color={colors.black} />
          {pendingRequestCount > 0 ? <View style={styles.badgeDot} /> : null}
        </Pressable>
      </View>

      <ProfileHeader
        user={user}
        postCount={posts.length}
        followerCount={followerCount}
        followingCount={followingCount}
        hasActiveStory={hasActiveStory}
        onPressAddStory={() => router.push('/camera')}
        onPressAvatar={() => {
          if (hasActiveStory) {
            router.push({ pathname: '/story/[userId]', params: { userId: user.id } });
          } else {
            router.push('/camera');
          }
        }}
        onPressFollowers={() =>
          router.push({ pathname: '/follows/[type]', params: { type: 'followers', userId: user.id } })
        }
        onPressFollowing={() =>
          router.push({ pathname: '/follows/[type]', params: { type: 'following', userId: user.id } })
        }
        actions={
          <View style={styles.actionRow}>
            <Pressable
              onPress={() => router.push('/profile/edit')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.editButton, pressed && { opacity: 0.78 }]}
            >
              <AppText variant="caption" style={styles.editButtonText}>Profili düzenle</AppText>
            </Pressable>

            {user.isPrivate || pendingRequestCount > 0 ? (
              <Pressable
                onPress={() => router.push('/settings/follow-requests')}
                accessibilityRole="button"
                style={({ pressed }) => [styles.requestsButton, pressed && { opacity: 0.78 }]}
              >
                <Ionicons name="person-add-outline" size={16} color={colors.brown} />
                <AppText variant="caption" style={styles.requestsButtonText}>
                  İstekler{pendingRequestCount > 0 ? ` (${pendingRequestCount})` : ''}
                </AppText>
              </Pressable>
            ) : null}
          </View>
        }
      />

      <View style={styles.sectionHeader}>
        <AppText variant="heading">Gönderiler</AppText>
      </View>

      <PostGrid
        posts={posts}
        emptyTitle="Henüz kombin paylaşmadın"
        emptyDescription="Alt menüdeki + butonundan ilk kombinini paylaşabilirsin."
      />

      <View style={styles.signOutWrap}>
        <Button label="Çıkış yap" variant="secondary" onPress={signOut} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pageTitle: {
    fontSize: 34,
    lineHeight: 38,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeDot: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.brown,
  },
  actionRow: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.sm,
  },
  editButton: {
    flex: 1,
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  editButtonText: {
    color: colors.white,
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
  },
  requestsButton: {
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
  },
  requestsButtonText: {
    color: colors.brown,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
  },
  sectionHeader: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  signOutWrap: {
    marginTop: spacing.sm,
  },
});
