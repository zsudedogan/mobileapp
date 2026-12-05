import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Avatar } from '@/components/ui';
import { followService } from '@/services/followService';
import { useAuthStore } from '@/store/authStore';
import { useFollowStore } from '@/store/followStore';
import { colors, fonts, radius, spacing } from '@/theme';
import type { User } from '@/types/models';

export default function FollowRequestsScreen() {
  const user = useAuthStore((s) => s.user);
  const ownerId = user?.id;

  const follows = useFollowStore((s) => s.follows);
  const loadedForViewerId = useFollowStore((s) => s.loadedForViewerId);
  const loadFollows = useFollowStore((s) => s.loadFollows);
  const acceptRequest = useFollowStore((s) => s.acceptRequest);
  const rejectRequest = useFollowStore((s) => s.rejectRequest);

  const [requesters, setRequesters] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (ownerId && loadedForViewerId !== ownerId) {
      loadFollows(ownerId);
    }
  }, [ownerId, loadedForViewerId, loadFollows]);

  useEffect(() => {
    let active = true;
    if (!ownerId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    followService
      .getPendingIncomingUsers(ownerId)
      .then((list) => {
        if (active) setRequesters(list);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [ownerId, follows]);

  async function handleAction(requesterId: string, action: 'accept' | 'reject') {
    if (!ownerId || busyId) return;
    setBusyId(requesterId);
    try {
      if (action === 'accept') {
        await acceptRequest(requesterId, ownerId);
      } else {
        await rejectRequest(requesterId, ownerId);
      }
    } catch (err) {
      Alert.alert(
        'İşlem başarısız',
        err instanceof Error && err.message ? err.message : 'Tekrar dene.',
      );
    } finally {
      setBusyId(null);
    }
  }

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
        <AppText variant="title" style={styles.headerTitle}>Takip istekleri</AppText>
        <View style={styles.headerSpacer} />
      </View>

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.brown} />
        </View>
      ) : (
        <FlatList
          data={requesters}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: spacing.sm + 2 }} />}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="checkmark-circle-outline" size={26} color={colors.brown} />
              <AppText variant="heading">Bekleyen istek yok</AppText>
              <AppText variant="caption" muted style={{ textAlign: 'center' }}>
                {user?.isPrivate
                  ? 'Yeni takip istekleri geldiğinde burada onaylayabilir veya reddedebilirsin.'
                  : 'Hesabın herkese açık olduğu için takip istekleri otomatik onaylanır.'}
              </AppText>
            </View>
          }
          renderItem={({ item }) => {
            const isBusy = busyId === item.id;
            return (
              <View style={styles.card}>
                <Pressable
                  onPress={() => router.push({ pathname: '/user/[username]', params: { username: item.username } })}
                  style={({ pressed }) => [styles.userRow, pressed && { opacity: 0.72 }]}
                >
                  <Avatar uri={item.avatarUrl} name={item.displayName || item.username} size={42} />
                  <View style={styles.userMeta}>
                    <AppText variant="caption" style={styles.displayName} numberOfLines={1}>
                      {item.displayName}
                    </AppText>
                    <AppText variant="caption" muted numberOfLines={1}>
                      @{item.username}
                    </AppText>
                  </View>
                </Pressable>

                <View style={styles.actions}>
                  <Pressable
                    onPress={() => handleAction(item.id, 'accept')}
                    disabled={isBusy}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.acceptButton, (pressed || isBusy) && { opacity: 0.72 }]}
                  >
                    <AppText variant="caption" style={styles.acceptText}>Onayla</AppText>
                  </Pressable>
                  <Pressable
                    onPress={() => handleAction(item.id, 'reject')}
                    disabled={isBusy}
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.rejectButton, (pressed || isBusy) && { opacity: 0.72 }]}
                  >
                    <AppText variant="caption" style={styles.rejectText}>Reddet</AppText>
                  </Pressable>
                </View>
              </View>
            );
          }}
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
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  demoNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.sm + 4,
    borderRadius: radius.md,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
  },
  card: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 4,
  },
  userMeta: {
    flex: 1,
    gap: 1,
  },
  displayName: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 15,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  acceptButton: {
    flex: 1,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptText: {
    color: colors.white,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
  },
  rejectButton: {
    flex: 1,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectText: {
    color: colors.black,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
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
