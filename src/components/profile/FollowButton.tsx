import { useState } from 'react';
import { Alert, Pressable, StyleSheet } from 'react-native';
import { AppText } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';
import { getFollowStatus, useFollowStore } from '@/store/followStore';
import { colors, fonts, radius } from '@/theme';
import type { User } from '@/types/models';

type Props = {
  targetUser: Pick<User, 'id' | 'username' | 'isPrivate'>;
  compact?: boolean;
  onChanged?: () => void;
};

// Herkese açık hesapta anında takip, gizli hesapta istek gönder / geri çek,
// takipten çıkarken onay penceresi gösterir. Kendi profilinde render edilmez.
export function FollowButton({ targetUser, compact = false, onChanged }: Props) {
  const viewerId = useAuthStore((s) => s.user?.id);
  const follows = useFollowStore((s) => s.follows);
  const followUser = useFollowStore((s) => s.followUser);
  const unfollowUser = useFollowStore((s) => s.unfollowUser);
  const [busy, setBusy] = useState(false);

  if (!viewerId || viewerId === targetUser.id) return null;

  const status = getFollowStatus(follows, viewerId, targetUser.id);

  async function runAction(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      onChanged?.();
    } catch (err) {
      Alert.alert(
        'İşlem başarısız',
        err instanceof Error && err.message ? err.message : 'Bağlantını kontrol edip tekrar dene.',
      );
    } finally {
      setBusy(false);
    }
  }

  function handlePress() {
    if (!viewerId || busy) return;

    if (status === 'none') {
      runAction(() => followUser(viewerId, targetUser));
      return;
    }

    if (status === 'pending') {
      runAction(() => unfollowUser(viewerId, targetUser.id));
      return;
    }

    Alert.alert(
      'Takipten çık',
      `@${targetUser.username} hesabını takipten çıkmak istiyor musun?`,
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Takipten çık',
          style: 'destructive',
          onPress: () => runAction(() => unfollowUser(viewerId, targetUser.id)),
        },
      ],
    );
  }

  const label =
    status === 'accepted'
      ? 'Takip ediliyor'
      : status === 'pending'
        ? 'İstek gönderildi'
        : 'Takip et';

  return (
    <Pressable
      onPress={handlePress}
      disabled={busy}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compact : styles.regular,
        status === 'none' && styles.primary,
        status === 'pending' && styles.pending,
        status === 'accepted' && styles.accepted,
        (pressed || busy) && { opacity: 0.72 },
      ]}
    >
      <AppText
        variant="caption"
        style={[
          styles.label,
          compact && styles.labelCompact,
          status === 'none' ? styles.labelPrimary : styles.labelSecondary,
        ]}
        numberOfLines={1}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  regular: {
    height: 44,
    paddingHorizontal: 22,
  },
  compact: {
    height: 34,
    paddingHorizontal: 14,
  },
  primary: {
    backgroundColor: colors.black,
  },
  pending: {
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
  },
  accepted: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  label: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
  },
  labelCompact: {
    fontSize: 12,
  },
  labelPrimary: {
    color: colors.white,
  },
  labelSecondary: {
    color: colors.black,
  },
});
