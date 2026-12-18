import { ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { OutfitCard, OutfitInspirationState } from '@/components/quiz';
import { AppText, Button } from '@/components/ui';
import { InspirationItem, inspirationService } from '@/services/inspirationService';
import { formatWeatherSummary, MOOD_LABELS } from '@/services/quiz';
import { useAuthStore } from '@/store/authStore';
import { useQuizStore } from '@/store/quizStore';
import { useStylistStore } from '@/store/stylistStore';
import { colors, fonts, radius, spacing } from '@/theme';
import type { OutfitRecommendation } from '@/types/quiz';

const MAX_IMAGES_PER_OUTFIT = 4;

// Aynı ilham sorgusu aynı oturumda tekrar çağrılmaz (bellek içi önbellek).
const resultInspirationCache = new Map<
  string,
  { items: InspirationItem[]; source: 'curated' | 'demo' }
>();

export default function QuizResultScreen() {
  const viewerId = useAuthStore((s) => s.user?.id);
  const activeResult = useQuizStore((s) => s.activeResult ?? s.history[0] ?? null);
  const loadingAlternatives = useQuizStore((s) => s.loadingAlternatives);
  const loadMoreAlternatives = useQuizStore((s) => s.loadMoreAlternatives);

  const [inspirationByRecId, setInspirationByRecId] = useState<
    Record<string, OutfitInspirationState>
  >({});
  const [previewItem, setPreviewItem] = useState<InspirationItem | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const recommendations = useMemo(
    () => activeResult?.recommendations ?? [],
    [activeResult],
  );

  // 3 öneri için mevcut InspirationProvider'dan paralel + önbellekli görsel çekimi
  useEffect(() => {
    if (recommendations.length === 0) return;

    let cancelled = false;

    const initial: Record<string, OutfitInspirationState> = {};
    for (const rec of recommendations) {
      const cacheKey = `${viewerId ?? 'anon'}|${rec.inspirationQuery}`;
      const cached = resultInspirationCache.get(cacheKey);
      initial[rec.id] = cached
        ? { status: 'ready', items: cached.items, source: cached.source }
        : { status: 'loading' };
    }
    setInspirationByRecId(initial);

    // Aynı sorgu birden fazla kartta geçerse tek ağ isteğiyle paylaşılır
    const inflightByQuery = new Map<
      string,
      Promise<{ items: InspirationItem[]; source: 'curated' | 'demo' }>
    >();

    const fetchForRec = async (rec: OutfitRecommendation) => {
      const cacheKey = `${viewerId ?? 'anon'}|${rec.inspirationQuery}`;
      const cached = resultInspirationCache.get(cacheKey);
      if (cached) return cached;

      let pending = inflightByQuery.get(cacheKey);
      if (!pending) {
        pending = inspirationService
          .getInspiration({ text: rec.inspirationQuery, viewerId })
          .then((sections) => {
            const firstSection = sections[0];
            const items = (firstSection?.items ?? []).slice(0, MAX_IMAGES_PER_OUTFIT);
            const source = firstSection?.source ?? 'demo';
            const value = { items, source };
            resultInspirationCache.set(cacheKey, value);
            return value;
          });
        inflightByQuery.set(cacheKey, pending);
      }
      return pending;
    };

    Promise.all(
      recommendations.map(async (rec) => {
        try {
          const result = await fetchForRec(rec);
          if (cancelled) return;
          setInspirationByRecId((prev) => ({
            ...prev,
            [rec.id]: {
              status: 'ready',
              items: result.items,
              source: result.source,
            },
          }));
        } catch {
          if (cancelled) return;
          setInspirationByRecId((prev) => ({
            ...prev,
            [rec.id]: { status: 'error' },
          }));
        }
      }),
    );

    return () => {
      cancelled = true;
    };
  }, [recommendations, viewerId]);

  const handleCloseToHome = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  }, []);

  const handleAskStylist = useCallback((rec: OutfitRecommendation) => {
    const piecesSummary = rec.pieces.map((p) => p.label).join(', ');
    const prompt = `"${rec.name}" kombini (${piecesSummary}) için ayakkabı, çanta veya aksesuar dokunuşları önerebilir misin?`;
    useStylistStore.getState().setDraftInput(prompt, null);
    router.navigate('/(tabs)/stylist');
  }, []);

  const handleShowMore = useCallback(async () => {
    const updated = await loadMoreAlternatives();
    if (updated) {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [loadMoreAlternatives]);

  const inspirationSource = useMemo<'curated' | 'demo'>(() => {
    const values = Object.values(inspirationByRecId);
    if (values.some((v) => v.status === 'ready' && v.source === 'curated')) {
      return 'curated';
    }
    return 'demo';
  }, [inspirationByRecId]);

  if (!activeResult) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <View style={styles.topBar}>
          <Pressable
            onPress={handleCloseToHome}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Ana sayfaya dön"
            style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.65 }]}
          >
            <Ionicons name="close" size={22} color={colors.black} />
          </Pressable>
          <AppText variant="caption" style={styles.topTitle}>
            KOMBİN SONUÇLARI
          </AppText>
          <View style={styles.iconBtn} />
        </View>

        <View style={styles.emptyState}>
          <Ionicons name="sparkles-outline" size={28} color={colors.brown} />
          <AppText variant="heading">Henüz tamamlanmış bir test yok</AppText>
          <AppText variant="caption" muted style={{ textAlign: 'center' }}>
            5 kısa soruyu yanıtlayarak bugüne özel 3 kombin önerisi alabilirsin.
          </AppText>
          <Button label="Testi çöz" onPress={() => router.replace('/quiz/play')} />
        </View>
      </SafeAreaView>
    );
  }

  const moodLabel = MOOD_LABELS[activeResult.answers.mood];
  const weatherLine = formatWeatherSummary(activeResult.weather);

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      {/* Üst çubuk: Kapatınca Home'a döner */}
      <View style={styles.topBar}>
        <Pressable
          onPress={handleCloseToHome}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Ana sayfaya dön"
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.65 }]}
        >
          <Ionicons name="arrow-back" size={21} color={colors.black} />
        </Pressable>

        <AppText variant="caption" style={styles.topTitle}>
          BUGÜNÜN KOMBİNLERİ
        </AppText>

        <Pressable
          onPress={handleCloseToHome}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Sonuçları kapat ve ana sayfaya dön"
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.65 }]}
        >
          <Ionicons name="close" size={22} color={colors.black} />
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Özet başlık: Ruh hali + Hava durumu */}
        <View style={styles.summaryCard}>
          <AppText variant="display" style={styles.summaryTitle}>
            Senin için 3 kombin
          </AppText>
          <AppText variant="caption" style={styles.summaryMeta}>
            Bugünün ruh halin: <AppText variant="caption" style={styles.summaryStrong}>{moodLabel}</AppText>
            {' · '}
            {weatherLine}
          </AppText>
          <AppText variant="caption" muted style={styles.summarySubNote}>
            Öneriler seçtiğin yanıtlar ve hava durumu kurallarına göre oluşturuldu.
          </AppText>
        </View>

        {/* 3 Kombin Kartı (dikey, ferah, küçük ekranda taşma yapmaz) */}
        {loadingAlternatives ? (
          <View style={styles.loadingMoreBox}>
            <ActivityIndicator color={colors.brown} />
            <AppText variant="caption" muted>
              Başka kombinler hazırlanıyor…
            </AppText>
          </View>
        ) : (
          <View style={styles.cardsStack}>
            {recommendations.map((rec) => (
              <OutfitCard
                key={rec.id}
                recommendation={rec}
                weather={activeResult.weather}
                inspiration={inspirationByRecId[rec.id] ?? { status: 'loading' }}
                onPressImage={(item) => setPreviewItem(item)}
                onAskStylist={handleAskStylist}
              />
            ))}
          </View>
        )}

        {/* Alt aksiyon butonları */}
        <View style={styles.bottomActions}>
          <Button
            label="Başka kombinler göster"
            variant="secondary"
            loading={loadingAlternatives}
            onPress={handleShowMore}
          />
          <Button
            label="Testi yeniden çöz"
            onPress={() => router.replace('/quiz/play')}
          />
        </View>

        {/* Dürüst kaynak & Pinterest bağlantısı yoktur notu */}
        <AppText variant="caption" muted style={styles.sourceDisclaimer}>
          {inspirationSource === 'demo'
            ? 'Örnek ilham görselleri (demo). Pinterest bağlantısı yoktur.'
            : 'Görseller Stilo topluluk kombin seçkisinden derlenir. Pinterest bağlantısı yoktur.'}
        </AppText>
      </ScrollView>

      {/* Tam ekran görsel önizleme + kaynak atfı + varsa gönderiye git */}
      <Modal
        visible={previewItem !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewItem(null)}
      >
        <View style={styles.modalBackdrop}>
          <SafeAreaView style={styles.modalSafe}>
            <View style={styles.modalTopBar}>
              <View style={styles.modalSpacer} />
              <Pressable
                onPress={() => setPreviewItem(null)}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel="Önizlemeyi kapat"
                style={({ pressed }) => [styles.modalCloseBtn, pressed && { opacity: 0.75 }]}
              >
                <Ionicons name="close" size={24} color={colors.white} />
              </Pressable>
            </View>

            {previewItem ? (
              <View style={styles.modalBody}>
                <Image
                  source={{ uri: previewItem.imageUrl, cacheKey: previewItem.cacheKey }}
                  style={styles.modalImage}
                  contentFit="contain"
                  transition={160}
                  cachePolicy="memory-disk"
                />
                <View style={styles.modalCaptionBlock}>
                  {previewItem.title ? (
                    <AppText variant="heading" style={styles.modalTitle}>
                      {previewItem.title}
                    </AppText>
                  ) : null}
                  <AppText variant="caption" style={styles.modalSub}>
                    {previewItem.credit ?? 'Örnek ilham görseli (demo)'}
                  </AppText>

                  {previewItem.sourcePostId ? (
                    <Pressable
                      onPress={() => {
                        const targetId = previewItem.sourcePostId!;
                        setPreviewItem(null);
                        router.push({ pathname: '/post/[id]', params: { id: targetId } });
                      }}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.viewPostBtn, pressed && { opacity: 0.8 }]}
                    >
                      <AppText variant="caption" style={styles.viewPostBtnText}>
                        Kombini incele
                      </AppText>
                      <Ionicons name="arrow-forward" size={14} color={colors.black} />
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : null}
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.cream,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    letterSpacing: 1.2,
    color: colors.brown,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  summaryCard: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
    gap: spacing.xs + 2,
  },
  summaryTitle: {
    fontSize: 30,
    lineHeight: 35,
  },
  summaryMeta: {
    fontSize: 13,
    lineHeight: 19,
    color: colors.black,
  },
  summaryStrong: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.black,
  },
  summarySubNote: {
    fontSize: 11,
    lineHeight: 16,
    marginTop: 2,
  },
  loadingMoreBox: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  cardsStack: {
    gap: spacing.lg,
  },
  bottomActions: {
    gap: spacing.sm + 2,
  },
  sourceDisclaimer: {
    fontSize: 12,
    textAlign: 'center',
    paddingTop: spacing.xs,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 17, 17, 0.94)',
  },
  modalSafe: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  modalTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  modalSpacer: {
    width: 36,
  },
  modalCloseBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.md,
    paddingBottom: spacing.lg,
  },
  modalImage: {
    width: '100%',
    flex: 1,
    borderRadius: radius.md,
  },
  modalCaptionBlock: {
    gap: 6,
    alignItems: 'center',
  },
  modalTitle: {
    color: colors.white,
    textAlign: 'center',
    fontSize: 16,
  },
  modalSub: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 12,
  },
  viewPostBtn: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
  },
  viewPostBtnText: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 13,
  },
});
