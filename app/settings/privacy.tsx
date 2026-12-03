import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Button } from '@/components/ui';
import { userService } from '@/services/userService';
import { useAuthStore } from '@/store/authStore';
import { useFeedStore } from '@/store/feedStore';
import { getPendingIncomingIds, useFollowStore } from '@/store/followStore';
import { colors, fonts, radius, spacing } from '@/theme';

export default function PrivacySettingsScreen() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const signOut = useAuthStore((s) => s.signOut);
  const syncAuthorProfile = useFeedStore((s) => s.syncAuthorProfile);

  const follows = useFollowStore((s) => s.follows);
  const loadedForViewerId = useFollowStore((s) => s.loadedForViewerId);
  const loadFollows = useFollowStore((s) => s.loadFollows);
  const approveAllPending = useFollowStore((s) => s.approveAllPending);
  const seedDemoRequests = useFollowStore((s) => s.seedDemoRequests);

  const [updating, setUpdating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (user?.id && loadedForViewerId !== user.id) {
      loadFollows(user.id);
    }
  }, [user?.id, loadedForViewerId, loadFollows]);

  const pendingCount = useMemo(
    () => (user ? getPendingIncomingIds(follows, user.id).length : 0),
    [follows, user],
  );

  if (!user) return null;

  async function handleTogglePrivate(nextPrivate: boolean) {
    if (!user || updating) return;
    setUpdating(true);
    setStatusMessage(null);

    try {
      const updated = await userService.updateProfile(user.id, { isPrivate: nextPrivate });
      setUser(updated);
      syncAuthorProfile(updated);

      if (nextPrivate) {
        // DEMO: Hesap gizliye alındığında takip isteği akışının test edilebilmesi
        // için 2 mock demo kullanıcıdan bekleyen takip isteği oluşturulur.
        const added = await seedDemoRequests(user.id);
        setStatusMessage(
          added > 0
            ? `Hesabın gizliye alındı. Demo olarak ${added} takip isteği oluşturuldu; aşağıdan yönetebilirsin.`
            : 'Hesabın artık gizli. Paylaşımlarını yalnızca onaylı takipçilerin görebilir.',
        );
      } else {
        const approved = await approveAllPending(user.id);
        setStatusMessage(
          approved > 0
            ? `Hesabın herkese açıldı ve bekleyen ${approved} takip isteği otomatik olarak onaylandı.`
            : 'Hesabın artık herkese açık.',
        );
      }
    } catch {
      setStatusMessage('Gizlilik ayarı güncellenemedi. Tekrar dene.');
    } finally {
      setUpdating(false);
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
        <AppText variant="title" style={styles.headerTitle}>Gizlilik</AppText>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.switchRow}>
            <View style={styles.switchMeta}>
              <AppText variant="heading">Gizli hesap</AppText>
              <AppText variant="caption" muted>
                {user.isPrivate ? 'Yalnızca onaylı takipçilerin görür' : 'Herkes profilini ve gönderilerini görür'}
              </AppText>
            </View>
            <Switch
              value={user.isPrivate}
              onValueChange={handleTogglePrivate}
              disabled={updating}
              trackColor={{ false: colors.beigeDeep, true: colors.black }}
              thumbColor={colors.white}
            />
          </View>

          <View style={styles.divider} />

          <AppText variant="caption" muted style={styles.description}>
            Gizli hesapta kombin paylaşımlarını ve listelerini yalnızca onayladığın takipçiler görebilir.
            Hesabını gizliden tekrar herkese açtığında, bekleyen tüm takip istekleri otomatik olarak onaylanır.
          </AppText>
        </View>

        {statusMessage ? (
          <View style={styles.infoBanner}>
            <Ionicons name="information-circle-outline" size={17} color={colors.brown} style={{ marginTop: 1 }} />
            <AppText variant="caption" muted style={{ flex: 1 }}>
              {statusMessage}
            </AppText>
          </View>
        ) : null}

        {/* Takip istekleri yönetimi */}
        <Pressable
          onPress={() => router.push('/settings/follow-requests')}
          style={({ pressed }) => [styles.menuRow, pressed && { opacity: 0.78 }]}
        >
          <View style={styles.menuLeft}>
            <Ionicons name="person-add-outline" size={20} color={colors.brown} />
            <View style={{ gap: 2 }}>
              <AppText variant="heading" style={styles.menuTitle}>Takip istekleri</AppText>
              <AppText variant="caption" muted>
                Bekleyen istekleri onayla veya reddet
              </AppText>
            </View>
          </View>

          <View style={styles.menuRight}>
            {pendingCount > 0 ? (
              <View style={styles.countBadge}>
                <AppText variant="caption" style={styles.countBadgeText}>{pendingCount}</AppText>
              </View>
            ) : null}
            <Ionicons name="chevron-forward" size={18} color={colors.brownSoft} />
          </View>
        </Pressable>

        <View style={styles.signOutSection}>
          <Button label="Çıkış yap" variant="secondary" onPress={signOut} />
        </View>
      </ScrollView>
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
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  card: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  switchMeta: {
    flex: 1,
    gap: 2,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
  },
  description: {
    lineHeight: 20,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md - 2,
    borderRadius: radius.md,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md - 2,
    flex: 1,
  },
  menuTitle: {
    fontSize: 16,
  },
  menuRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  countBadge: {
    minWidth: 24,
    height: 24,
    paddingHorizontal: 7,
    borderRadius: 12,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    color: colors.white,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
  },
  signOutSection: {
    marginTop: spacing.lg,
  },
});
