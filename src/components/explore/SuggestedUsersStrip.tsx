import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { FollowButton } from '@/components/profile';
import { AppText, Avatar } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';
import type { User } from '@/types/models';

type Props = {
  users: User[];
  loading: boolean;
  onFollowChanged?: () => void;
};

// Explore ekranındaki yatay kaydırmalı "Önerilen kullanıcılar" şeridi.
// Mevcut FollowButton bileşenini yeniden kullanır (gizli hesapta "İstek gönderildi" dahil).
export function SuggestedUsersStrip({ users, loading, onFollowChanged }: Props) {
  if (loading) {
    return (
      <View style={styles.section}>
        <AppText variant="heading">Önerilen kullanıcılar</AppText>
        <View style={styles.skeletonRow}>
          <View style={styles.skeletonCard} />
          <View style={styles.skeletonCard} />
        </View>
      </View>
    );
  }

  if (users.length === 0) return null;

  return (
    <View style={styles.section}>
      <View style={styles.headerRow}>
        <AppText variant="heading">Önerilen kullanıcılar</AppText>
        <AppText variant="caption" muted>Yeni katılanlar</AppText>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {users.map((user) => (
          <View key={user.id} style={styles.card}>
            <Pressable
              onPress={() => router.push({ pathname: '/user/[username]', params: { username: user.username } })}
              accessibilityRole="button"
              accessibilityLabel={`@${user.username} profiline git`}
              style={({ pressed }) => [styles.cardTop, pressed && { opacity: 0.78 }]}
            >
              <Avatar uri={user.avatarUrl} name={user.displayName || user.username} size={56} />
              <View style={styles.nameWrap}>
                <View style={styles.usernameRow}>
                  <AppText variant="caption" style={styles.username} numberOfLines={1}>
                    @{user.username}
                  </AppText>
                  {user.isPrivate ? (
                    <Ionicons name="lock-closed-outline" size={12} color={colors.brown} />
                  ) : null}
                </View>
                <AppText variant="caption" muted numberOfLines={2} style={styles.bio}>
                  {user.bio || user.displayName}
                </AppText>
              </View>
            </Pressable>

            <FollowButton targetUser={user} compact onChanged={onFollowChanged} />
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm + 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  row: {
    gap: spacing.sm + 2,
    paddingVertical: 2,
  },
  card: {
    width: 162,
    padding: spacing.md - 2,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'space-between',
    gap: spacing.md - 2,
  },
  cardTop: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  nameWrap: {
    width: '100%',
    alignItems: 'center',
    gap: 4,
  },
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    maxWidth: '100%',
  },
  username: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 13,
    flexShrink: 1,
  },
  bio: {
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',
    minHeight: 32,
  },
  skeletonRow: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
  },
  skeletonCard: {
    width: 162,
    height: 174,
    borderRadius: radius.lg,
    backgroundColor: colors.beige,
  },
});
