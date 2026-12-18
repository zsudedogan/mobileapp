import { ComponentProps, memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MasonryGrid } from '@/components/inspiration';
import { PaletteChips } from '@/components/quiz/PaletteChips';
import { WeatherNote } from '@/components/quiz/WeatherNote';
import { AppText } from '@/components/ui';
import type { InspirationItem } from '@/services/inspirationService';
import { colors, fonts, radius, spacing } from '@/theme';
import type { OutfitPieceLayer, OutfitRecommendation, OutfitRole, WeatherInput } from '@/types/quiz';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type OutfitInspirationState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; items: InspirationItem[]; source: 'curated' | 'demo' };

const LAYER_META: Record<OutfitPieceLayer, { label: string; icon: IconName }> = {
  top: { label: 'Üst', icon: 'shirt-outline' },
  bottom: { label: 'Alt', icon: 'layers-outline' },
  outer: { label: 'Dış katman', icon: 'umbrella-outline' },
  shoes: { label: 'Ayakkabı', icon: 'footsteps-outline' },
  accessory: { label: 'Aksesuar', icon: 'sparkles-outline' },
};

function getRoleBadgeStyle(role: OutfitRole) {
  switch (role) {
    case 'best_match':
      return {
        pill: styles.rolePillBest,
        text: styles.roleTextBest,
      };
    case 'alternative':
      return {
        pill: styles.rolePillAlt,
        text: styles.roleTextAlt,
      };
    case 'bold_choice':
      return {
        pill: styles.rolePillBold,
        text: styles.roleTextBold,
      };
  }
}

type Props = {
  recommendation: OutfitRecommendation;
  weather: WeatherInput;
  inspiration: OutfitInspirationState;
  onPressImage: (item: InspirationItem) => void;
  onAskStylist: (recommendation: OutfitRecommendation) => void;
};

export const OutfitCard = memo(function OutfitCard({
  recommendation,
  weather,
  inspiration,
  onPressImage,
  onAskStylist,
}: Props) {
  const roleStyle = getRoleBadgeStyle(recommendation.role);

  return (
    <View style={styles.card}>
      {/* Rol etiketi + ruh hali */}
      <View style={styles.topMetaRow}>
        <View style={[styles.rolePill, roleStyle.pill]}>
          <AppText variant="caption" style={[styles.roleText, roleStyle.text]}>
            {recommendation.roleLabel}
          </AppText>
        </View>
        <AppText variant="caption" muted style={styles.moodTag}>
          {recommendation.moodTag}
        </AppText>
      </View>

      {/* Başlık + kişisel uyum açıklaması */}
      <View style={styles.headerBlock}>
        <AppText variant="title" style={styles.name}>
          {recommendation.name}
        </AppText>
        <AppText variant="body" style={styles.whyItFits}>
          {recommendation.whyItFits}
        </AppText>
      </View>

      {/* Parça listesi */}
      <View style={styles.piecesBlock}>
        <AppText variant="caption" muted style={styles.sectionLabel}>
          PARÇALAR
        </AppText>
        <View style={styles.piecesList}>
          {recommendation.pieces.map((piece, idx) => {
            const meta = LAYER_META[piece.layer];
            return (
              <View key={`${piece.layer}_${idx}`} style={styles.pieceRow}>
                <View style={styles.pieceIconWrap}>
                  <Ionicons name={meta.icon} size={14} color={colors.brown} />
                </View>
                <View style={styles.pieceTextWrap}>
                  <AppText variant="caption" muted style={styles.pieceLayerLabel}>
                    {meta.label}
                  </AppText>
                  <AppText variant="body" style={styles.pieceValue}>
                    {piece.label}
                  </AppText>
                </View>
              </View>
            );
          })}
        </View>
      </View>

      {/* Renk paleti */}
      <View style={styles.paletteBlock}>
        <AppText variant="caption" muted style={styles.sectionLabel}>
          RENK PALETİ
        </AppText>
        <PaletteChips palette={recommendation.palette} />
      </View>

      {/* Hava durumu uyarlama notu */}
      <WeatherNote
        note={recommendation.weatherNote}
        condition={weather.condition}
        isDay={weather.isDay}
      />

      {/* Görsel ilham (mevcut InspirationProvider + MasonryGrid) */}
      <View style={styles.inspirationBlock}>
        <View style={styles.inspirationHeader}>
          <AppText variant="caption" muted style={styles.sectionLabel}>
            GÖRSEL İLHAM
          </AppText>
          {inspiration.status === 'ready' ? (
            <AppText variant="caption" muted style={styles.sourceMiniText}>
              {inspiration.source === 'demo' ? 'Örnek görseller' : 'Stilo Seçkisi'}
            </AppText>
          ) : null}
        </View>

        {inspiration.status === 'loading' ? (
          <View style={styles.skeletonGrid}>
            <View style={styles.skeletonCol}>
              <View style={[styles.skeletonBox, { aspectRatio: 0.78 }]} />
              <View style={[styles.skeletonBox, { aspectRatio: 0.96 }]} />
            </View>
            <View style={styles.skeletonCol}>
              <View style={[styles.skeletonBox, { aspectRatio: 0.94 }]} />
              <View style={[styles.skeletonBox, { aspectRatio: 0.76 }]} />
            </View>
          </View>
        ) : inspiration.status === 'error' || inspiration.items.length === 0 ? (
          <View style={styles.inspirationFallback}>
            <Ionicons name="image-outline" size={16} color={colors.textMuted} />
            <AppText variant="caption" muted>
              Görseller şu an yüklenemedi.
            </AppText>
          </View>
        ) : (
          <MasonryGrid
            items={inspiration.items}
            onPressItem={onPressImage}
            gap={spacing.sm}
          />
        )}
      </View>

      {/* AI Stylist'e hazır soru aktarımı (otomatik göndermez) */}
      <Pressable
        onPress={() => onAskStylist(recommendation)}
        accessibilityRole="button"
        accessibilityLabel={`${recommendation.name} için stilistten ayrıntı iste`}
        style={({ pressed }) => [styles.stylistBtn, pressed && { opacity: 0.78 }]}
      >
        <Ionicons name="sparkles-outline" size={16} color={colors.brown} />
        <AppText variant="caption" style={styles.stylistBtnText}>
          Stilistten ayrıntı iste
        </AppText>
        <Ionicons name="chevron-forward" size={15} color={colors.brownSoft} />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md + 2,
  },
  topMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rolePill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  rolePillBest: {
    backgroundColor: colors.black,
  },
  rolePillAlt: {
    backgroundColor: colors.beige,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.beigeDeep,
  },
  rolePillBold: {
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.brown,
  },
  roleText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    lineHeight: 15,
  },
  roleTextBest: {
    color: colors.white,
  },
  roleTextAlt: {
    color: colors.brown,
  },
  roleTextBold: {
    color: colors.brown,
  },
  moodTag: {
    fontSize: 12,
  },
  headerBlock: {
    gap: spacing.xs + 2,
  },
  name: {
    fontSize: 26,
    lineHeight: 31,
  },
  whyItFits: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textMuted,
  },
  sectionLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    letterSpacing: 0.9,
  },
  piecesBlock: {
    gap: spacing.sm,
  },
  piecesList: {
    gap: spacing.sm + 2,
  },
  pieceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm + 2,
  },
  pieceIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.cream,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  pieceTextWrap: {
    flex: 1,
    gap: 1,
  },
  pieceLayerLabel: {
    fontSize: 11,
    lineHeight: 14,
  },
  pieceValue: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.black,
  },
  paletteBlock: {
    gap: spacing.sm,
  },
  inspirationBlock: {
    gap: spacing.sm,
  },
  inspirationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sourceMiniText: {
    fontSize: 11,
  },
  skeletonGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  skeletonCol: {
    flex: 1,
    gap: spacing.sm,
  },
  skeletonBox: {
    width: '100%',
    borderRadius: radius.md,
    backgroundColor: colors.beige,
  },
  inspirationFallback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.cream,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  stylistBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
  },
  stylistBtnText: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    color: colors.black,
  },
});
