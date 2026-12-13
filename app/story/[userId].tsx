import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  GestureResponderEvent,
  Pressable,
  StatusBar,
  StyleSheet,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PollWidget } from '@/components/story';
import { AppText, Avatar } from '@/components/ui';
import { storyService } from '@/services/storyService';
import { useAuthStore } from '@/store/authStore';
import { useStoryStore } from '@/store/storyStore';
import { colors, fonts, radius, spacing } from '@/theme';
import type { Story, User } from '@/types/models';
import { formatRelativeTime } from '@/utils/relativeTime';

const STORY_DURATION_MS = 5000;
const HOLD_THRESHOLD_MS = 220;

export default function StoryViewerScreen() {
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const targetUserId = Array.isArray(userId) ? userId[0] : userId;

  const currentUser = useAuthStore((s) => s.user);
  const viewerId = currentUser?.id;

  const markSeen = useStoryStore((s) => s.markSeen);
  const loadPollResult = useStoryStore((s) => s.loadPollResult);
  const votePoll = useStoryStore((s) => s.votePoll);
  const deleteStory = useStoryStore((s) => s.deleteStory);
  const pollResultsByPollId = useStoryStore((s) => s.pollResultsByPollId);

  const [owner, setOwner] = useState<User | null>(null);
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [voting, setVoting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const progress = useRef(new Animated.Value(0)).current;
  const progressValueRef = useRef(0);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const didHoldRef = useRef(false);
  const closedRef = useRef(false);

  useEffect(() => {
    let active = true;
    if (!targetUserId || !viewerId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    storyService
      .getUserStories(targetUserId, viewerId)
      .then((res) => {
        if (!active) return;
        if (res && res.stories.length > 0) {
          setOwner(res.user);
          setStories(res.stories);
          setCurrentIndex(0);
        } else {
          setOwner(null);
          setStories([]);
        }
      })
      .catch(() => {
        if (active) {
          setOwner(null);
          setStories([]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [targetUserId, viewerId]);

  const currentStory = stories[currentIndex] ?? null;

  const closeViewer = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    router.back();
  }, []);

  const goNext = useCallback(() => {
    if (currentIndex < stories.length - 1) {
      progressValueRef.current = 0;
      progress.setValue(0);
      setCurrentIndex((i) => i + 1);
    } else {
      closeViewer();
    }
  }, [currentIndex, stories.length, progress, closeViewer]);

  const goPrev = useCallback(() => {
    progressValueRef.current = 0;
    progress.setValue(0);
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1);
    } else {
      // İlk story'deyken sola dokunmak mevcut story'yi baştan başlatır.
      setPaused(false);
    }
  }, [currentIndex, progress]);

  // Aktif story değiştiğinde sunucuda görüldü olarak işaretle ve varsa anket sonuçlarını yükle.
  useEffect(() => {
    if (!currentStory || !viewerId) return;

    markSeen(viewerId, currentStory.id);
    if (currentStory.poll) {
      loadPollResult(viewerId, currentStory.poll, currentStory.authorId);
    }
  }, [currentStory, viewerId, markSeen, loadPollResult]);

  // Story indeksi değişince ilerlemeyi sıfırla.
  useEffect(() => {
    progressValueRef.current = 0;
    progress.setValue(0);
  }, [currentIndex, progress]);

  // 5 saniyelik otomatik ilerleme ve duraklatma yönetimi (React Native Animated).
  useEffect(() => {
    if (!currentStory || loading) return;

    if (paused) {
      progress.stopAnimation((val) => {
        progressValueRef.current = val;
      });
      return;
    }

    const remaining = Math.max(80, Math.round((1 - progressValueRef.current) * STORY_DURATION_MS));
    progress.setValue(progressValueRef.current);

    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: remaining,
      useNativeDriver: false,
    });

    anim.start(({ finished }) => {
      if (finished) {
        goNext();
      }
    });

    return () => {
      anim.stop();
    };
  }, [currentStory, loading, paused, progress, goNext]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    };
  }, []);

  function handleTouchPressIn() {
    didHoldRef.current = false;
    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    holdTimerRef.current = setTimeout(() => {
      didHoldRef.current = true;
      setPaused(true);
    }, HOLD_THRESHOLD_MS);
  }

  function handleTouchPressOut(event: GestureResponderEvent) {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }

    if (didHoldRef.current) {
      didHoldRef.current = false;
      setPaused(false);
      return;
    }

    const screenWidth = Dimensions.get('window').width;
    const tapX = event.nativeEvent.pageX;
    if (tapX < screenWidth * 0.33) {
      goPrev();
    } else {
      goNext();
    }
  }

  async function handleVote(optionId: string) {
    if (!viewerId || !currentStory?.poll || voting) return;
    setVoting(true);
    try {
      await votePoll(viewerId, currentStory.id, currentStory.poll.id, optionId);
    } catch (err) {
      Alert.alert(
        'Oy kaydedilemedi',
        err instanceof Error && err.message ? err.message : 'Lütfen tekrar dene.',
      );
    } finally {
      setVoting(false);
    }
  }

  function handleConfirmDeleteStory() {
    if (!currentStory || deleting) return;
    setPaused(true);
    Alert.alert(
      'Story’yi sil',
      'Bu story ve fotoğrafı kalıcı olarak silinecek. Devam etmek istiyor musun?',
      [
        {
          text: 'Vazgeç',
          style: 'cancel',
          onPress: () => setPaused(false),
        },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await deleteStory(currentStory.id, currentStory.imagePath);
              const remaining = stories.filter((s) => s.id !== currentStory.id);
              if (remaining.length === 0) {
                closeViewer();
              } else {
                setStories(remaining);
                setCurrentIndex((idx) => Math.min(idx, remaining.length - 1));
                setPaused(false);
              }
            } catch (err) {
              setPaused(false);
              Alert.alert(
                'Story silinemedi',
                err instanceof Error && err.message ? err.message : 'Lütfen tekrar dene.',
              );
            } finally {
              setDeleting(false);
            }
          },
        },
      ],
    );
  }

  const isOwnStory = Boolean(currentStory && viewerId && currentStory.authorId === viewerId);
  const pollResult = currentStory?.poll ? pollResultsByPollId[currentStory.poll.id] : undefined;

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      {loading ? (
        <SafeAreaView style={styles.centered}>
          <ActivityIndicator color={colors.cream} />
        </SafeAreaView>
      ) : !currentStory || !owner ? (
        <SafeAreaView style={styles.centered}>
          <Ionicons name="lock-closed-outline" size={28} color={colors.beige} />
          <AppText variant="heading" style={styles.emptyTitle}>Story görüntülenemiyor</AppText>
          <AppText variant="caption" style={styles.emptySubtitle}>
            Bu story 24 saatini doldurmuş veya yalnızca onaylı takipçilere açık olabilir.
          </AppText>
          <Pressable onPress={closeViewer} style={styles.closeFallbackBtn}>
            <AppText variant="caption" style={styles.closeFallbackText}>Kapat</AppText>
          </Pressable>
        </SafeAreaView>
      ) : (
        <>
          {/* Tam ekran story fotoğrafı (sabit Storage yolu cacheKey ile) */}
          <Image
            source={{ uri: currentStory.imageUrl, cacheKey: currentStory.imagePath }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={140}
            cachePolicy="memory-disk"
          />

          {/* Sol / sağ dokunma + basılı tutarak duraklatma katmanı */}
          <Pressable
            onPressIn={handleTouchPressIn}
            onPressOut={handleTouchPressOut}
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Story geçiş alanı"
          />

          {/* Üst ilerleme çubukları, kullanıcı bilgisi ve kapatma butonu */}
          <SafeAreaView edges={['top']} pointerEvents="box-none" style={styles.topOverlay}>
            <View style={styles.progressRow}>
              {stories.map((item, idx) => {
                const isDone = idx < currentIndex;
                const isCurrent = idx === currentIndex;
                return (
                  <View key={item.id} style={styles.progressTrack}>
                    {isDone ? (
                      <View style={[styles.progressFill, { width: '100%' }]} />
                    ) : isCurrent ? (
                      <Animated.View
                        style={[
                          styles.progressFill,
                          {
                            width: progress.interpolate({
                              inputRange: [0, 1],
                              outputRange: ['0%', '100%'],
                            }),
                          },
                        ]}
                      />
                    ) : null}
                  </View>
                );
              })}
            </View>

            <View style={styles.headerRow}>
              <Pressable
                onPress={() => {
                  setPaused(true);
                  router.push({ pathname: '/user/[username]', params: { username: owner.username } });
                }}
                style={({ pressed }) => [styles.userRow, pressed && { opacity: 0.78 }]}
              >
                <Avatar uri={owner.avatarUrl} name={owner.displayName || owner.username} size={34} />
                <View style={styles.userMeta}>
                  <AppText variant="caption" style={styles.username} numberOfLines={1}>
                    @{owner.username}
                  </AppText>
                  <AppText variant="caption" style={styles.time}>
                    {formatRelativeTime(currentStory.createdAt)}
                    {paused ? ' · Duraklatıldı' : ''}
                  </AppText>
                </View>
              </Pressable>

              <View style={styles.headerActions}>
                {isOwnStory ? (
                  <Pressable
                    onPress={handleConfirmDeleteStory}
                    disabled={deleting}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="Story’yi sil"
                    style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
                  >
                    <Ionicons name="trash-outline" size={19} color={colors.white} />
                  </Pressable>
                ) : null}

                <Pressable
                  onPress={closeViewer}
                  hitSlop={12}
                  accessibilityRole="button"
                  accessibilityLabel="Story’yi kapat"
                  style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name="close" size={24} color={colors.white} />
                </Pressable>
              </View>
            </View>
          </SafeAreaView>

          {/* Alt katman: fotoğraf üstü yazı + anket kartı */}
          <SafeAreaView edges={['bottom']} pointerEvents="box-none" style={styles.bottomOverlay}>
            <View pointerEvents="box-none" style={styles.bottomStack}>
              {currentStory.overlayText ? (
                <View pointerEvents="none" style={styles.overlayTextPill}>
                  <AppText variant="body" style={styles.overlayText}>
                    {currentStory.overlayText}
                  </AppText>
                </View>
              ) : null}

              {pollResult ? (
                <View
                  onTouchStart={() => setPaused(true)}
                  onTouchEnd={() => setPaused(false)}
                >
                  <PollWidget result={pollResult} onVote={handleVote} voting={voting} />
                </View>
              ) : null}
            </View>
          </SafeAreaView>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.black,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  emptyTitle: {
    color: colors.white,
  },
  emptySubtitle: {
    color: colors.beige,
    textAlign: 'center',
  },
  closeFallbackBtn: {
    marginTop: spacing.md,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
  },
  closeFallbackText: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
    gap: spacing.sm + 4,
    backgroundColor: 'rgba(17, 17, 17, 0.36)',
  },
  progressRow: {
    flexDirection: 'row',
    gap: 5,
  },
  progressTrack: {
    flex: 1,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.white,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    flex: 1,
  },
  userMeta: {
    flex: 1,
  },
  username: {
    fontFamily: fonts.bodyMedium,
    color: colors.white,
    fontSize: 14,
  },
  time: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 12,
    lineHeight: 16,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(17, 17, 17, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    paddingTop: spacing.md,
  },
  bottomStack: {
    gap: spacing.md,
  },
  overlayTextPill: {
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    backgroundColor: 'rgba(17, 17, 17, 0.64)',
  },
  overlayText: {
    color: colors.white,
    textAlign: 'center',
  },
});
