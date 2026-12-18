import { useCallback, useEffect, useMemo, useState } from 'react';
import {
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
import { MasonryGrid } from '@/components/inspiration/MasonryGrid';
import { AppText } from '@/components/ui';
import {
  InspirationItem,
  InspirationSection as InspirationSectionData,
  inspirationService,
} from '@/services/inspirationService';
import { useAuthStore } from '@/store/authStore';
import { colors, fonts, radius, spacing } from '@/theme';
import type { PostType } from '@/types/models';

type Props = {
  queryText: string;
  postType?: PostType;
  excludePostId?: string;
  heading?: string;
};

type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; sections: InspirationSectionData[] };

// Gönderi detayında (ve isteğe bağlı stilist yanıtı altında) "İlham" öneri bölümü.
// Yatay konu çipleri + 2 sütunlu masonry ızgara + tam ekran önizleme ve kaynak atfı.
export function InspirationSection({
  queryText,
  postType,
  excludePostId,
  heading = 'Kombin İlhamı',
}: Props) {
  const viewerId = useAuthStore((s) => s.user?.id);
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<InspirationItem | null>(null);

  const loadInspiration = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const sections = await inspirationService.getInspiration({
        text: queryText,
        postType,
        excludePostId,
        viewerId,
      });
      setState({ status: 'ready', sections });
      setSelectedId(sections[0]?.id ?? null);
    } catch {
      setState({ status: 'error' });
    }
  }, [queryText, postType, excludePostId, viewerId]);

  useEffect(() => {
    loadInspiration();
  }, [loadInspiration]);

  const activeSection = useMemo(() => {
    if (state.status !== 'ready') return null;
    return state.sections.find((s) => s.id === selectedId) ?? state.sections[0] ?? null;
  }, [state, selectedId]);

  const isDemoSource = activeSection?.source === 'demo';

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <AppText variant="heading">{heading}</AppText>
        <View style={styles.sourceTag}>
          <Ionicons
            name={isDemoSource ? 'construct-outline' : 'sparkles-outline'}
            size={11}
            color={colors.brown}
          />
          <AppText variant="caption" style={styles.sourceTagText}>
            {isDemoSource ? 'Demo' : 'Stilo Seçkisi'}
          </AppText>
        </View>
      </View>

      {state.status === 'loading' ? (
        <View style={styles.skeletonStack}>
          <View style={styles.skeletonChipsRow}>
            <View style={[styles.skeletonChip, { width: 132 }]} />
            <View style={[styles.skeletonChip, { width: 112 }]} />
            <View style={[styles.skeletonChip, { width: 120 }]} />
          </View>
          <View style={styles.skeletonGrid}>
            <View style={styles.skeletonCol}>
              <View style={[styles.skeletonCard, { aspectRatio: 0.72 }]} />
              <View style={[styles.skeletonCard, { aspectRatio: 0.96 }]} />
            </View>
            <View style={styles.skeletonCol}>
              <View style={[styles.skeletonCard, { aspectRatio: 0.92 }]} />
              <View style={[styles.skeletonCard, { aspectRatio: 0.68 }]} />
            </View>
          </View>
        </View>
      ) : state.status === 'error' ? (
        <View style={styles.stateBox}>
          <Ionicons name="cloud-offline-outline" size={24} color={colors.brown} />
          <AppText variant="caption" muted style={{ textAlign: 'center' }}>
            İlham görselleri şu an yüklenemedi.
          </AppText>
          <Pressable
            onPress={loadInspiration}
            style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.75 }]}
          >
            <AppText variant="caption" style={styles.retryText}>Tekrar dene</AppText>
          </Pressable>
        </View>
      ) : !activeSection || activeSection.items.length === 0 ? (
        <View style={styles.stateBox}>
          <Ionicons name="sparkles-outline" size={24} color={colors.brown} />
          <AppText variant="caption" muted style={{ textAlign: 'center' }}>
            Bu konu için gösterilecek ilham görseli bulunamadı.
          </AppText>
        </View>
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {state.sections.map((section) => {
              const active = section.id === activeSection.id;
              return (
                <Pressable
                  key={section.id}
                  onPress={() => setSelectedId(section.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [
                    styles.chip,
                    active && styles.chipActive,
                    pressed && { opacity: 0.78 },
                  ]}
                >
                  <AppText
                    variant="caption"
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {section.title}
                  </AppText>
                </Pressable>
              );
            })}
          </ScrollView>

          <MasonryGrid
            items={activeSection.items}
            onPressItem={(item) => setPreviewItem(item)}
          />
        </>
      )}

      <AppText variant="caption" muted style={styles.disclaimer}>
        {isDemoSource
          ? 'Örnek ilham görselleri (demo). Pinterest bağlantısı yoktur.'
          : 'Görseller Stilo topluluk kombin seçkisinden derlenir. Pinterest bağlantısı yoktur.'}
      </AppText>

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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sourceTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
  },
  sourceTagText: {
    fontSize: 11,
    lineHeight: 15,
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
  },
  chipsRow: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.black,
    borderColor: colors.black,
  },
  chipText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.textMuted,
  },
  chipTextActive: {
    color: colors.white,
  },
  disclaimer: {
    fontSize: 12,
    textAlign: 'center',
    paddingTop: spacing.xs,
  },
  skeletonStack: {
    gap: spacing.md,
  },
  skeletonChipsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  skeletonChip: {
    height: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
  },
  skeletonGrid: {
    flexDirection: 'row',
    gap: spacing.sm + 2,
  },
  skeletonCol: {
    flex: 1,
    gap: spacing.sm + 2,
  },
  skeletonCard: {
    width: '100%',
    borderRadius: radius.md,
    backgroundColor: colors.beige,
  },
  stateBox: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  retryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
  },
  retryText: {
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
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
    color: 'rgba(255, 255, 255, 0.7)',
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
