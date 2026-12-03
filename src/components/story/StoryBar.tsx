import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Avatar } from '@/components/ui';
import { useCreatePostStore } from '@/store/createPostStore';
import { colors, fonts, spacing } from '@/theme';
import type { StoryRing } from '@/types/models';

type Props = {
  rings: StoryRing[];
};

// Home ekranı üstündeki yatay story halkaları çubuğu.
// İlk sırada kendi story'm (+ kısayoluyla), ardından görülmemişten görülmüşe takip edilenler.
export function StoryBar({ rings }: Props) {
  const setCreateMode = useCreatePostStore((s) => s.setMode);

  function openStoryCreator() {
    setCreateMode('story');
    router.push('/(tabs)/create');
  }

  function handleRingPress(ring: StoryRing) {
    if (ring.isSelf && ring.stories.length === 0) {
      openStoryCreator();
      return;
    }

    router.push({ pathname: '/story/[userId]', params: { userId: ring.user.id } });
  }

  if (rings.length === 0) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {rings.map((ring) => {
        const hasStories = ring.stories.length > 0;
        const ringStyle = !hasStories
          ? styles.ringEmpty
          : ring.hasUnseen
            ? styles.ringUnseen
            : styles.ringSeen;

        return (
          <View key={ring.user.id} style={styles.item}>
            <Pressable
              onPress={() => handleRingPress(ring)}
              accessibilityRole="button"
              accessibilityLabel={
                ring.isSelf
                  ? hasStories
                    ? 'Kendi story’ni izle'
                    : 'Story ekle'
                  : `@${ring.user.username} story’sini izle`
              }
              style={({ pressed }) => [styles.avatarWrap, pressed && { opacity: 0.78 }]}
            >
              <View style={[styles.ring, ringStyle]}>
                <Avatar
                  uri={ring.user.avatarUrl}
                  name={ring.user.displayName || ring.user.username}
                  size={58}
                />
              </View>

              {ring.isSelf ? (
                <Pressable
                  onPress={openStoryCreator}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="Yeni story ekle"
                  style={styles.plusBadge}
                >
                  <Ionicons name="add" size={14} color={colors.white} />
                </Pressable>
              ) : null}
            </Pressable>

            <AppText
              variant="caption"
              muted={!ring.hasUnseen && !ring.isSelf}
              numberOfLines={1}
              style={[styles.label, ring.hasUnseen && styles.labelUnseen]}
            >
              {ring.isSelf ? 'Hikayen' : ring.user.username}
            </AppText>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: spacing.md - 2,
    paddingVertical: 2,
  },
  item: {
    width: 72,
    alignItems: 'center',
    gap: 6,
  },
  avatarWrap: {
    position: 'relative',
  },
  ring: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.cream,
  },
  ringUnseen: {
    borderWidth: 2.5,
    borderColor: colors.brown,
  },
  ringSeen: {
    borderWidth: 1.5,
    borderColor: colors.beigeDeep,
  },
  ringEmpty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.beigeDeep,
  },
  plusBadge: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.black,
    borderWidth: 2,
    borderColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 11,
    lineHeight: 15,
    textAlign: 'center',
    width: '100%',
  },
  labelUnseen: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
  },
});
