import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { FollowButton, PrivateAccountNotice } from '@/components/profile';
import { AppText, Avatar } from '@/components/ui';
import { userService } from '@/services/userService';
import { useAuthStore } from '@/store/authStore';
import { getFollowerIds, getFollowingIds, useFollowStore } from '@/store/followStore';
import { colors, fonts, radius, spacing } from '@/theme';
import type { User } from '@/types/models';
import { canViewPosts } from '@/utils/visibility';

export default function FollowsListScreen() {
  const { type, userId } = useLocalSearchParams<{ type: string; userId?: string }>();
  const listType = (Array.isArray(type) ? type[0] : type) === 'following' ? 'following' : 'followers';
  const rawUserId = Array.isArray(userId) ? userId[0] : userId;

  const currentUser = useAuthStore((s) => s.user);
  const viewerId = currentUser?.id;
  const targetUserId = rawUserId || viewerId;

  const follows = useFollowStore((s) => s.follows);
  const loadedForViewerId = useFollowStore((s) => s.loadedForViewerId);
  const loadFollows = useFollowStore((s) => s.loadFollows);

  const [owner, setOwner] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (viewerId && loadedForViewerId !== viewerId) {
      loadFollows(viewerId);
    }
  }, [viewerId, loadedForViewerId, loadFollows]);

  useEffect(() => {
    let active = true;
    if (!targetUserId) {
      setLoading(false);
      return;
    }

    userService.getUserById(targetUserId).then((found) => {
      if (active) setOwner(found);
    });

    return () => {
      active = false;
    };
  }, [targetUserId]);

  const resolvedOwner =
    currentUser && owner && currentUser.id === owner.id ? currentUser : owner;

  const canViewList = useMemo(() => {
    if (!resolvedOwner) return true;
    return canViewPosts(currentUser, resolvedOwner, follows);
  }, [currentUser, resolvedOwner, follows]);

  const ids = useMemo(() => {
    if (!targetUserId) return [];
    return listType === 'following'
      ? getFollowingIds(follows, targetUserId)
      : getFollowerIds(follows, targetUserId);
  }, [follows, targetUserId, listType]);

  useEffect(() => {
    let active = true;
    if (!canViewList) {
      setUsers([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    userService
      .getUsersByIds(ids)
      .then((map) => {
        if (!active) return;
        const resolved = ids.map((id) => map[id]).filter((u): u is User => Boolean(u));
        setUsers(resolved);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ids, canViewList]);

  const title = listType === 'following' ? 'Takip edilenler' : 'Takipçiler';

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
        <AppText variant="title" style={styles.headerTitle}>{title}</AppText>
        <View style={styles.headerSpacer} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.brown} />
        </View>
      ) : !canViewList ? (
        <View style={styles.padded}>
          <PrivateAccountNotice />
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm + 2 }} />}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="people-outline" size={26} color={colors.brown} />
              <AppText variant="heading">
                {listType === 'following' ? 'Henüz takip edilen yok' : 'Henüz takipçi yok'}
              </AppText>
              <AppText variant="caption" muted style={{ textAlign: 'center' }}>
                {listType === 'following'
                  ? 'Takip edilen hesaplar burada listelenecek.'
                  : 'Onaylı takipçiler burada listelenecek.'}
              </AppText>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Pressable
                onPress={() => router.push({ pathname: '/user/[username]', params: { username: item.username } })}
                style={({ pressed }) => [styles.userInfo, pressed && { opacity: 0.72 }]}
              >
                <Avatar uri={item.avatarUrl} name={item.displayName || item.username} size={42} />
                <View style={styles.nameBlock}>
                  <AppText variant="caption" style={styles.displayName} numberOfLines={1}>
                    {item.displayName}
                  </AppText>
                  <AppText variant="caption" muted numberOfLines={1}>
                    @{item.username}
                  </AppText>
                </View>
              </Pressable>
              <FollowButton targetUser={item} compact />
            </View>
          )}
        />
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
    textAlign: 'center',
  },
  headerSpacer: {
    width: 36,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  padded: {
    padding: spacing.lg,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  row: {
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
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
    flex: 1,
  },
  nameBlock: {
    flex: 1,
    gap: 1,
  },
  displayName: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 14,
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
});
