import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FollowButton, PostGrid, PrivateAccountNotice, ProfileHeader } from '@/components/profile';
import { AppText } from '@/components/ui';
import { postService } from '@/services/postService';
import { ProfileStats, userService } from '@/services/userService';
import { useAuthStore } from '@/store/authStore';
import { useFollowStore } from '@/store/followStore';
import { colors, fonts, radius, spacing } from '@/theme';
import type { FeedPost, User } from '@/types/models';
import { canViewPosts } from '@/utils/visibility';

export default function UserProfileScreen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  const rawUsername = Array.isArray(username) ? username[0] : username;

  const currentUser = useAuthStore((s) => s.user);
  const viewerId = currentUser?.id;

  const follows = useFollowStore((s) => s.follows);
  const loadedForViewerId = useFollowStore((s) => s.loadedForViewerId);
  const loadFollows = useFollowStore((s) => s.loadFollows);

  const [targetUser, setTargetUser] = useState<User | null>(null);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [stats, setStats] = useState<ProfileStats>({ postCount: 0, followerCount: 0, followingCount: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (viewerId && loadedForViewerId !== viewerId) {
      loadFollows(viewerId);
    }
  }, [viewerId, loadedForViewerId, loadFollows]);

  useEffect(() => {
    let active = true;
    if (!rawUsername) {
      setLoading(false);
      return;
    }

    setLoading(true);
    userService
      .getUserByUsername(rawUsername)
      .then((found) => {
        if (active) setTargetUser(found);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [rawUsername]);

  const isOwnProfile = Boolean(currentUser && targetUser && currentUser.id === targetUser.id);
  const resolvedUser = isOwnProfile && currentUser ? currentUser : targetUser;

  const canSeePosts = useMemo(() => {
    if (!resolvedUser) return false;
    return canViewPosts(currentUser, resolvedUser, follows);
  }, [currentUser, resolvedUser, follows]);

  useEffect(() => {
    let active = true;
    if (!resolvedUser || !canSeePosts) {
      setPosts([]);
      return;
    }

    postService.getPostsByAuthor(resolvedUser.id, viewerId).then((list) => {
      if (active) setPosts(list);
    });

    return () => {
      active = false;
    };
  }, [resolvedUser, viewerId, canSeePosts, follows]);

  useEffect(() => {
    let active = true;
    if (!resolvedUser) return;

    userService.getProfileStats(resolvedUser.id).then((res) => {
      if (active) setStats(res);
    });

    return () => {
      active = false;
    };
  }, [resolvedUser, follows]);

  const followerCount = stats.followerCount;
  const followingCount = stats.followingCount;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Geri dön"
          style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.65 }]}
        >
          <Ionicons name="arrow-back" size={22} color={colors.black} />
        </Pressable>
        <AppText variant="heading" numberOfLines={1} style={styles.headerTitle}>
          {resolvedUser ? `@${resolvedUser.username}` : 'Profil'}
        </AppText>
        <View style={styles.headerSpacer} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.brown} />
          <AppText variant="caption" muted>Profil yükleniyor…</AppText>
        </View>
      ) : !resolvedUser ? (
        <View style={styles.centered}>
          <Ionicons name="person-outline" size={28} color={colors.brown} />
          <AppText variant="heading">Kullanıcı bulunamadı</AppText>
          <AppText variant="caption" muted style={{ textAlign: 'center' }}>
            Bu hesap mevcut değil veya kullanıcı adı değişmiş olabilir.
          </AppText>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <ProfileHeader
            user={resolvedUser}
            postCount={canSeePosts ? posts.length : 0}
            followerCount={followerCount}
            followingCount={followingCount}
            onPressFollowers={() =>
              router.push({ pathname: '/follows/[type]', params: { type: 'followers', userId: resolvedUser.id } })
            }
            onPressFollowing={() =>
              router.push({ pathname: '/follows/[type]', params: { type: 'following', userId: resolvedUser.id } })
            }
            actions={
              isOwnProfile ? (
                <Pressable
                  onPress={() => router.push('/profile/edit')}
                  style={({ pressed }) => [styles.editButton, pressed && { opacity: 0.78 }]}
                >
                  <AppText variant="caption" style={styles.editButtonText}>Profili düzenle</AppText>
                </Pressable>
              ) : (
                <View style={styles.followWrap}>
                  <FollowButton targetUser={resolvedUser} />
                </View>
              )
            }
          />

          <View style={styles.divider} />

          {canSeePosts ? (
            <PostGrid
              posts={posts}
              emptyTitle="Henüz gönderi yok"
              emptyDescription={`@${resolvedUser.username} henüz bir kombin paylaşmadı.`}
            />
          ) : (
            <PrivateAccountNotice />
          )}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
  },
  headerSpacer: {
    width: 36,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  followWrap: {
    flex: 1,
  },
  editButton: {
    flex: 1,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editButtonText: {
    color: colors.white,
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
});
