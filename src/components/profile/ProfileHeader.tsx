import { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Avatar } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';
import type { User } from '@/types/models';

type Props = {
  user: User;
  postCount: number;
  followerCount: number;
  followingCount: number;
  onPressFollowers: () => void;
  onPressFollowing: () => void;
  actions?: ReactNode;
};

// Kendi profilim ve başka kullanıcı profili için ortak minimalist profil başlığı.
export function ProfileHeader({
  user,
  postCount,
  followerCount,
  followingCount,
  onPressFollowers,
  onPressFollowing,
  actions,
}: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.identityRow}>
        <Avatar uri={user.avatarUrl} name={user.displayName || user.username} size={80} />
        <View style={styles.statsRow}>
          <StatItem label="Gönderi" value={postCount} />
          <StatItem label="Takipçi" value={followerCount} onPress={onPressFollowers} />
          <StatItem label="Takip" value={followingCount} onPress={onPressFollowing} />
        </View>
      </View>

      <View style={styles.bioBlock}>
        <View style={styles.nameRow}>
          <AppText variant="title" numberOfLines={1} style={styles.displayName}>
            {user.displayName}
          </AppText>
          {user.isPrivate ? (
            <View style={styles.privatePill}>
              <Ionicons name="lock-closed-outline" size={12} color={colors.brown} />
              <AppText variant="caption" style={styles.privateText}>Gizli</AppText>
            </View>
          ) : null}
        </View>

        <AppText variant="caption" muted>@{user.username}</AppText>

        {user.bio ? (
          <AppText variant="body" style={styles.bio}>
            {user.bio}
          </AppText>
        ) : null}
      </View>

      {actions ? <View style={styles.actions}>{actions}</View> : null}
    </View>
  );
}

function StatItem({ label, value, onPress }: { label: string; value: number; onPress?: () => void }) {
  const content = (
    <View style={styles.statItem}>
      <AppText variant="heading" style={styles.statValue}>{value}</AppText>
      <AppText variant="caption" muted>{label}</AppText>
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable onPress={onPress} hitSlop={8} style={({ pressed }) => pressed && { opacity: 0.65 }}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  statsRow: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontFamily: fonts.bodyMedium,
    fontSize: 18,
    color: colors.black,
  },
  bioBlock: {
    gap: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  displayName: {
    flexShrink: 1,
  },
  privatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
  },
  privateText: {
    fontSize: 11,
    lineHeight: 14,
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
  },
  bio: {
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
