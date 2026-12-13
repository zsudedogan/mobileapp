import { useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { PollWidget } from '@/components/story/PollWidget';
import { AppText, Avatar, Button } from '@/components/ui';
import {
  MAX_OVERLAY_TEXT_LENGTH,
  MAX_POLL_OPTION_LENGTH,
  MAX_POLL_OPTIONS,
  MAX_POLL_QUESTION_LENGTH,
  MIN_POLL_OPTIONS,
  storyService,
} from '@/services/storyService';
import { useAuthStore } from '@/store/authStore';
import { useCreateStoryStore } from '@/store/createStoryStore';
import { useStoryStore } from '@/store/storyStore';
import { colors, fonts, radius, spacing } from '@/theme';
import type { PollResult } from '@/types/models';

type StoryErrors = {
  image?: string;
  overlayText?: string;
  pollQuestion?: string;
  pollOptions?: string;
  form?: string;
};

// Create > Story bölümü: tek fotoğraf + üst yazı + isteğe bağlı 2–4 seçenekli anket + önizleme.
export function StoryCreator() {
  const user = useAuthStore((s) => s.user);
  const loadRings = useStoryStore((s) => s.loadRings);

  const imageUri = useCreateStoryStore((s) => s.imageUri);
  const overlayText = useCreateStoryStore((s) => s.overlayText);
  const includePoll = useCreateStoryStore((s) => s.includePoll);
  const pollQuestion = useCreateStoryStore((s) => s.pollQuestion);
  const pollOptions = useCreateStoryStore((s) => s.pollOptions);
  const previewing = useCreateStoryStore((s) => s.previewing);

  const setImageUri = useCreateStoryStore((s) => s.setImageUri);
  const setOverlayText = useCreateStoryStore((s) => s.setOverlayText);
  const setIncludePoll = useCreateStoryStore((s) => s.setIncludePoll);
  const setPollQuestion = useCreateStoryStore((s) => s.setPollQuestion);
  const setPollOption = useCreateStoryStore((s) => s.setPollOption);
  const addPollOption = useCreateStoryStore((s) => s.addPollOption);
  const removePollOption = useCreateStoryStore((s) => s.removePollOption);
  const setPreviewing = useCreateStoryStore((s) => s.setPreviewing);
  const resetStoryDraft = useCreateStoryStore((s) => s.resetStoryDraft);

  const [errors, setErrors] = useState<StoryErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  function clearError(field: keyof StoryErrors) {
    if (errors[field] || errors.form) {
      setErrors((prev) => ({ ...prev, [field]: undefined, form: undefined }));
    }
  }

  async function handlePickPhoto() {
    clearError('image');
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setErrors((prev) => ({
          ...prev,
          image: 'Galeriden fotoğraf seçebilmek için izin gerekiyor. Ayarlar’dan Expo Go için izin verebilirsin.',
        }));
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        setImageUri(result.assets[0].uri);
      }
    } catch {
      setErrors((prev) => ({ ...prev, image: 'Fotoğraf seçilirken bir sorun oluştu.' }));
    }
  }

  async function handleTakePhoto() {
    clearError('image');
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setErrors((prev) => ({
          ...prev,
          image: 'Fotoğraf çekebilmek için kamera izni gerekiyor. Ayarlar’dan Expo Go için kamera izni verebilirsin.',
        }));
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        setImageUri(result.assets[0].uri);
      }
    } catch {
      setErrors((prev) => ({ ...prev, image: 'Kamera açılırken bir sorun oluştu. Fiziksel cihazda dene.' }));
    }
  }

  function validate(): boolean {
    const next: StoryErrors = {};
    if (!imageUri) {
      next.image = 'Story için bir fotoğraf seçmelisin.';
    }
    if (overlayText.trim().length > MAX_OVERLAY_TEXT_LENGTH) {
      next.overlayText = `Üst yazı en fazla ${MAX_OVERLAY_TEXT_LENGTH} karakter olabilir.`;
    }
    if (includePoll) {
      const q = pollQuestion.trim();
      if (!q) next.pollQuestion = 'Anket sorusunu yaz.';
      else if (q.length > MAX_POLL_QUESTION_LENGTH) {
        next.pollQuestion = `Anket sorusu en fazla ${MAX_POLL_QUESTION_LENGTH} karakter olabilir.`;
      }

      const cleanedOpts = pollOptions.map((o) => o.trim());
      if (cleanedOpts.length < MIN_POLL_OPTIONS || cleanedOpts.length > MAX_POLL_OPTIONS) {
        next.pollOptions = `Ankette ${MIN_POLL_OPTIONS}–${MAX_POLL_OPTIONS} seçenek olmalı.`;
      } else if (cleanedOpts.some((o) => !o)) {
        next.pollOptions = 'Boş seçenek bırakılamaz; tüm seçenekleri doldur veya fazlayı sil.';
      } else if (cleanedOpts.some((o) => o.length > MAX_POLL_OPTION_LENGTH)) {
        next.pollOptions = `Her seçenek en fazla ${MAX_POLL_OPTION_LENGTH} karakter olabilir.`;
      }
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleOpenPreview() {
    if (validate()) {
      setPreviewing(true);
    }
  }

  async function handlePublish() {
    if (!user || !imageUri || submitting || submittingRef.current) return;
    if (!validate()) {
      setPreviewing(false);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await storyService.createStory({
        authorId: user.id,
        imageUri,
        overlayText: overlayText.trim() || undefined,
        poll: includePoll
          ? {
              question: pollQuestion.trim(),
              options: pollOptions.map((o) => o.trim()),
            }
          : undefined,
      });

      await loadRings(user.id);
      resetStoryDraft();
      setErrors({});
      router.replace('/(tabs)');
    } catch (err) {
      setPreviewing(false);
      setErrors({
        form: err instanceof Error && err.message ? err.message : 'Story paylaşılırken bir sorun oluştu.',
      });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  // Önizleme görünümü
  if (previewing && imageUri && user) {
    const previewPollResult: PollResult | null = includePoll
      ? {
          pollId: 'preview',
          question: pollQuestion.trim(),
          options: pollOptions.map((label, idx) => ({
            id: `preview_${idx}`,
            label: label.trim(),
            voteCount: 0,
            percentage: 0,
          })),
          totalVotes: 0,
          userVotedOptionId: null,
          isOwner: false,
        }
      : null;

    return (
      <View style={styles.stack}>
        <AppText variant="caption" muted>Story önizlemesi · 24 saat boyunca görünür</AppText>

        <View style={styles.previewCanvas}>
          <Image source={{ uri: imageUri }} style={styles.previewPhoto} contentFit="cover" />

          {/* Üst bilgi şeridi */}
          <View style={styles.previewTopOverlay}>
            <View style={styles.previewProgressTrack}>
              <View style={styles.previewProgressFill} />
            </View>
            <View style={styles.previewUserRow}>
              <Avatar uri={user.avatarUrl} name={user.displayName || user.username} size={30} />
              <AppText variant="caption" style={styles.previewUsername}>@{user.username}</AppText>
              <AppText variant="caption" style={styles.previewTime}>Az önce</AppText>
            </View>
          </View>

          {/* Alt yazı ve anket kartı */}
          <View style={styles.previewBottomOverlay}>
            {overlayText.trim() ? (
              <View style={styles.overlayTextPill}>
                <AppText variant="body" style={styles.overlayTextValue}>
                  {overlayText.trim()}
                </AppText>
              </View>
            ) : null}

            {previewPollResult ? <PollWidget result={previewPollResult} preview /> : null}
          </View>
        </View>

        <View style={styles.previewButtons}>
          <View style={{ flex: 1 }}>
            <Button label="Düzenle" variant="secondary" onPress={() => setPreviewing(false)} disabled={submitting} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label={submitting ? 'Paylaşılıyor…' : 'Paylaş'} onPress={handlePublish} disabled={submitting} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.stack}>
      {/* 1. Tek fotoğraf seçimi */}
      <View style={styles.section}>
        <AppText variant="caption" muted>Story fotoğrafı (zorunlu)</AppText>

        <View style={styles.photoRow}>
          <Pressable
            onPress={handlePickPhoto}
            disabled={submitting}
            style={({ pressed }) => [styles.photoBtn, pressed && { opacity: 0.78 }]}
          >
            <Ionicons name="images-outline" size={18} color={colors.black} />
            <AppText variant="caption" style={styles.photoBtnText}>Galeriden seç</AppText>
          </Pressable>
          <Pressable
            onPress={handleTakePhoto}
            disabled={submitting}
            style={({ pressed }) => [styles.photoBtn, pressed && { opacity: 0.78 }]}
          >
            <Ionicons name="camera-outline" size={18} color={colors.black} />
            <AppText variant="caption" style={styles.photoBtnText}>Kamerayla çek</AppText>
          </Pressable>
        </View>

        {imageUri ? (
          <View style={styles.thumbWrap}>
            <Image source={{ uri: imageUri }} style={styles.thumbImage} contentFit="cover" />
            <Pressable
              onPress={() => setImageUri(null)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Fotoğrafı kaldır"
              style={styles.removeThumb}
            >
              <Ionicons name="close" size={15} color={colors.white} />
            </Pressable>
          </View>
        ) : null}

        {errors.image ? <AppText variant="caption" style={styles.errorText}>{errors.image}</AppText> : null}
      </View>

      {/* 2. Fotoğraf üstü yazı */}
      <View style={styles.section}>
        <View style={styles.labelRow}>
          <AppText variant="caption" muted>Fotoğraf üzerine yazı (isteğe bağlı)</AppText>
          <AppText variant="caption" muted>{overlayText.length}/{MAX_OVERLAY_TEXT_LENGTH}</AppText>
        </View>
        <View style={[styles.textBox, !!errors.overlayText && styles.boxInvalid]}>
          <TextInput
            value={overlayText}
            onChangeText={(value) => {
              setOverlayText(value);
              clearError('overlayText');
            }}
            placeholder="Kısa bir not ekle…"
            placeholderTextColor={colors.brownSoft}
            multiline
            maxLength={MAX_OVERLAY_TEXT_LENGTH}
            textAlignVertical="top"
            style={styles.textInput}
          />
        </View>
        {errors.overlayText ? <AppText variant="caption" style={styles.errorText}>{errors.overlayText}</AppText> : null}
      </View>

      {/* 3. İsteğe bağlı anket */}
      <View style={styles.pollCard}>
        <View style={styles.pollSwitchRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="heading" style={{ fontSize: 16 }}>Anket ekle</AppText>
            <AppText variant="caption" muted>2–4 seçenekle takipçilerinin fikrini al</AppText>
          </View>
          <Switch
            value={includePoll}
            onValueChange={(value) => {
              setIncludePoll(value);
              clearError('pollQuestion');
              clearError('pollOptions');
            }}
            trackColor={{ false: colors.beigeDeep, true: colors.black }}
            thumbColor={colors.white}
          />
        </View>

        {includePoll ? (
          <View style={styles.pollFields}>
            <View style={styles.section}>
              <View style={styles.labelRow}>
                <AppText variant="caption" muted>Anket sorusu</AppText>
                <AppText variant="caption" muted>{pollQuestion.length}/{MAX_POLL_QUESTION_LENGTH}</AppText>
              </View>
              <TextInput
                value={pollQuestion}
                onChangeText={(value) => {
                  setPollQuestion(value);
                  clearError('pollQuestion');
                }}
                placeholder="Örn. Bu çantayı hangi kombinle kullanmalıyım?"
                placeholderTextColor={colors.brownSoft}
                maxLength={MAX_POLL_QUESTION_LENGTH}
                style={[styles.singleInput, !!errors.pollQuestion && styles.boxInvalid]}
              />
              {errors.pollQuestion ? (
                <AppText variant="caption" style={styles.errorText}>{errors.pollQuestion}</AppText>
              ) : null}
            </View>

            <View style={styles.section}>
              <View style={styles.labelRow}>
                <AppText variant="caption" muted>Seçenekler ({pollOptions.length}/{MAX_POLL_OPTIONS})</AppText>
                <AppText variant="caption" muted>En çok {MAX_POLL_OPTION_LENGTH} karakter</AppText>
              </View>

              {pollOptions.map((opt, index) => (
                <View key={index} style={styles.optionRow}>
                  <TextInput
                    value={opt}
                    onChangeText={(value) => {
                      setPollOption(index, value);
                      clearError('pollOptions');
                    }}
                    placeholder={`Seçenek ${index + 1}`}
                    placeholderTextColor={colors.brownSoft}
                    maxLength={MAX_POLL_OPTION_LENGTH}
                    style={[styles.singleInput, { flex: 1 }, !!errors.pollOptions && !opt.trim() && styles.boxInvalid]}
                  />
                  {pollOptions.length > MIN_POLL_OPTIONS ? (
                    <Pressable
                      onPress={() => {
                        removePollOption(index);
                        clearError('pollOptions');
                      }}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel="Seçeneği sil"
                      style={styles.deleteOptionBtn}
                    >
                      <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                    </Pressable>
                  ) : null}
                </View>
              ))}

              {pollOptions.length < MAX_POLL_OPTIONS ? (
                <Pressable
                  onPress={addPollOption}
                  style={({ pressed }) => [styles.addOptionBtn, pressed && { opacity: 0.72 }]}
                >
                  <Ionicons name="add" size={16} color={colors.brown} />
                  <AppText variant="caption" style={styles.addOptionText}>Seçenek ekle</AppText>
                </Pressable>
              ) : null}

              {errors.pollOptions ? (
                <AppText variant="caption" style={styles.errorText}>{errors.pollOptions}</AppText>
              ) : null}
            </View>
          </View>
        ) : null}
      </View>

      {errors.form ? <AppText variant="caption" style={styles.errorText}>{errors.form}</AppText> : null}

      <View style={styles.actionButtons}>
        <View style={{ flex: 1 }}>
          <Button label="Önizle" variant="secondary" onPress={handleOpenPreview} disabled={submitting} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label={submitting ? 'Paylaşılıyor…' : 'Paylaş'} onPress={handlePublish} disabled={submitting} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: spacing.lg,
  },
  section: {
    gap: spacing.sm,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  photoRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  photoBtn: {
    flex: 1,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  photoBtnText: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 13,
  },
  thumbWrap: {
    width: 112,
    aspectRatio: 9 / 16,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.border,
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  removeThumb: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(17, 17, 17, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBox: {
    minHeight: 74,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  textInput: {
    flex: 1,
    minHeight: 52,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.black,
  },
  pollCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  pollSwitchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  pollFields: {
    gap: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  singleInput: {
    height: 46,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cream,
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.black,
  },
  boxInvalid: {
    borderColor: colors.danger,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  deleteOptionBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.beige,
  },
  addOptionBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
  },
  addOptionText: {
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
    fontSize: 12,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  errorText: {
    color: colors.danger,
  },
  previewCanvas: {
    width: '100%',
    aspectRatio: 9 / 15,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.black,
    justifyContent: 'space-between',
  },
  previewPhoto: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  previewTopOverlay: {
    padding: spacing.md,
    gap: spacing.sm,
    backgroundColor: 'rgba(17, 17, 17, 0.35)',
  },
  previewProgressTrack: {
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
    overflow: 'hidden',
  },
  previewProgressFill: {
    width: '45%',
    height: '100%',
    backgroundColor: colors.white,
  },
  previewUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  previewUsername: {
    color: colors.white,
    fontFamily: fonts.bodyMedium,
  },
  previewTime: {
    color: 'rgba(255, 255, 255, 0.78)',
    fontSize: 12,
  },
  previewBottomOverlay: {
    padding: spacing.md,
    gap: spacing.sm + 2,
    backgroundColor: 'rgba(17, 17, 17, 0.25)',
  },
  overlayTextPill: {
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    backgroundColor: 'rgba(17, 17, 17, 0.62)',
  },
  overlayTextValue: {
    color: colors.white,
    textAlign: 'center',
  },
  previewButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
