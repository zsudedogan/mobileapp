import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { StoryCreator } from '@/components/story';
import { AppText, Button } from '@/components/ui';
import { postService } from '@/services/postService';
import { useAuthStore } from '@/store/authStore';
import {
  MAX_CAPTION_LENGTH,
  MAX_POST_IMAGES,
  MAX_QUESTION_LENGTH,
  useCreatePostStore,
} from '@/store/createPostStore';
import { useCreateStoryStore } from '@/store/createStoryStore';
import { useFeedStore } from '@/store/feedStore';
import { colors, fonts, radius, spacing } from '@/theme';
import { getPostTypeConfig, POST_TYPE_CONFIGS } from '@/utils/postType';

type FormErrors = {
  images?: string;
  caption?: string;
  question?: string;
  form?: string;
};

export default function CreateScreen() {
  const user = useAuthStore((s) => s.user);
  const prependPost = useFeedStore((s) => s.prependPost);

  const mode = useCreatePostStore((s) => s.mode);
  const type = useCreatePostStore((s) => s.type);
  const imageUris = useCreatePostStore((s) => s.imageUris);
  const caption = useCreatePostStore((s) => s.caption);
  const question = useCreatePostStore((s) => s.question);

  const setMode = useCreatePostStore((s) => s.setMode);
  const setType = useCreatePostStore((s) => s.setType);
  const addImages = useCreatePostStore((s) => s.addImages);
  const removeImage = useCreatePostStore((s) => s.removeImage);
  const setCaption = useCreatePostStore((s) => s.setCaption);
  const setQuestion = useCreatePostStore((s) => s.setQuestion);
  const resetDraft = useCreatePostStore((s) => s.resetDraft);

  const storyImageUri = useCreateStoryStore((s) => s.imageUri);
  const storyOverlayText = useCreateStoryStore((s) => s.overlayText);
  const storyIncludePoll = useCreateStoryStore((s) => s.includePoll);
  const storyPollQuestion = useCreateStoryStore((s) => s.pollQuestion);
  const resetStoryDraft = useCreateStoryStore((s) => s.resetStoryDraft);

  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [captionFocused, setCaptionFocused] = useState(false);
  const [questionFocused, setQuestionFocused] = useState(false);

  const typeConfig = getPostTypeConfig(type);
  const remainingSlots = MAX_POST_IMAGES - imageUris.length;
  const hasPostDraft = imageUris.length > 0 || caption.trim().length > 0 || question.trim().length > 0 || type !== 'daily_outfit';
  const hasStoryDraft = Boolean(storyImageUri) || storyOverlayText.trim().length > 0 || storyIncludePoll || storyPollQuestion.trim().length > 0;
  const hasDraft = mode === 'post' ? hasPostDraft : hasStoryDraft;

  function clearError(field: keyof FormErrors) {
    if (errors[field] || errors.form) {
      setErrors((prev) => ({ ...prev, [field]: undefined, form: undefined }));
    }
  }

  async function handlePickFromGallery() {
    clearError('images');
    if (remainingSlots <= 0) return;

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setErrors((prev) => ({
          ...prev,
          images: 'Galeriden fotoğraf seçebilmek için izin gerekiyor. Telefon Ayarları’ndan Expo Go için fotoğraf izni verebilirsin.',
        }));
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: remainingSlots,
        quality: 0.85,
      });

      if (!result.canceled && result.assets.length > 0) {
        addImages(result.assets.map((asset) => asset.uri));
      }
    } catch {
      setErrors((prev) => ({
        ...prev,
        images: 'Galeriden fotoğraf alınırken bir sorun oluştu. Tekrar dene.',
      }));
    }
  }

  async function handleTakePhoto() {
    clearError('images');
    if (remainingSlots <= 0) return;

    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setErrors((prev) => ({
          ...prev,
          images: 'Fotoğraf çekebilmek için kamera izni gerekiyor. Telefon Ayarları’ndan Expo Go için kamera izni verebilirsin.',
        }));
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        addImages([result.assets[0].uri]);
      }
    } catch {
      setErrors((prev) => ({
        ...prev,
        images: 'Kamera açılırken bir sorun oluştu. Fiziksel cihazda tekrar dene.',
      }));
    }
  }

  function handleConfirmClear() {
    if (!hasDraft || submitting) return;
    Alert.alert(
      'Taslağı temizle',
      'Seçtiğin fotoğraflar ve yazdığın metinler silinecek. Devam etmek istiyor musun?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Temizle',
          style: 'destructive',
          onPress: () => {
            if (mode === 'post') {
              resetDraft();
              setErrors({});
            } else {
              resetStoryDraft();
            }
          },
        },
      ],
    );
  }

  async function handlePublish() {
    if (!user || submitting) return;

    const nextErrors: FormErrors = {};
    const trimmedCaption = caption.trim();
    const trimmedQuestion = question.trim();

    if (imageUris.length === 0) {
      nextErrors.images = 'Paylaşmak için en az 1 fotoğraf eklemelisin.';
    }
    if (trimmedCaption.length > MAX_CAPTION_LENGTH) {
      nextErrors.caption = `Açıklama en fazla ${MAX_CAPTION_LENGTH} karakter olabilir.`;
    }
    if (typeConfig.requiresQuestion && !trimmedQuestion) {
      nextErrors.question = 'Bu gönderi türünde soru alanını doldurmalısın.';
    } else if (trimmedQuestion.length > MAX_QUESTION_LENGTH) {
      nextErrors.question = `Soru en fazla ${MAX_QUESTION_LENGTH} karakter olabilir.`;
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    setUploadProgress('Fotoğraflar hazırlanıyor…');
    try {
      const created = await postService.createPost({
        author: user,
        type,
        imageUris,
        caption: trimmedCaption,
        question: trimmedQuestion || undefined,
        onProgress: (label) => setUploadProgress(label),
      });

      prependPost(created);
      resetDraft();
      setErrors({});
      router.replace('/(tabs)');
    } catch (err) {
      setErrors({
        form:
          err instanceof Error && err.message
            ? err.message
            : 'Fotoğraflar kaydedilirken veya gönderi paylaşılırken bir sorun oluştu. Taslağın korundu, tekrar deneyebilirsin.',
      });
    } finally {
      setUploadProgress(null);
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Üst başlık + Temizle butonu */}
          <View style={styles.topBar}>
            <View style={{ gap: 2 }}>
              <AppText variant="display" style={styles.pageTitle}>Create</AppText>
              <AppText variant="caption" muted>Kombinini paylaş ya da fikir iste.</AppText>
            </View>

            {hasDraft ? (
              <Pressable
                onPress={handleConfirmClear}
                disabled={submitting}
                hitSlop={8}
                accessibilityRole="button"
                style={({ pressed }) => [styles.clearButton, pressed && { opacity: 0.7 }]}
              >
                <AppText variant="caption" style={styles.clearText}>Temizle</AppText>
              </Pressable>
            ) : null}
          </View>

          {/* Sade "Gönderi | Story" ayırıcısı */}
          <View style={styles.segmentedControl}>
            <Pressable
              onPress={() => setMode('post')}
              style={[styles.segmentItem, mode === 'post' && styles.segmentActive]}
            >
              <AppText
                variant="caption"
                style={[styles.segmentText, mode === 'post' && styles.segmentTextActive]}
              >
                Gönderi
              </AppText>
            </Pressable>
            <Pressable
              onPress={() => setMode('story')}
              style={[styles.segmentItem, mode === 'story' && styles.segmentActive]}
            >
              <AppText
                variant="caption"
                style={[styles.segmentText, mode === 'story' && styles.segmentTextActive]}
              >
                Story
              </AppText>
            </Pressable>
          </View>

          {mode === 'story' ? (
            <StoryCreator />
          ) : (
            <View style={styles.formStack}>
              {/* 1. Gönderi türü seçimi */}
              <View style={styles.section}>
                <AppText variant="caption" muted>Gönderi türü</AppText>
                <View style={styles.typeGrid}>
                  {POST_TYPE_CONFIGS.map((item) => {
                    const selected = item.type === type;
                    return (
                      <Pressable
                        key={item.type}
                        onPress={() => {
                          setType(item.type);
                          clearError('question');
                        }}
                        style={({ pressed }) => [
                          styles.typeCard,
                          selected && styles.typeCardSelected,
                          pressed && { opacity: 0.85 },
                        ]}
                      >
                        <Ionicons
                          name={item.icon}
                          size={18}
                          color={selected ? colors.white : colors.brown}
                        />
                        <AppText
                          variant="caption"
                          style={[styles.typeCardTitle, selected && styles.typeCardTitleSelected]}
                          numberOfLines={2}
                        >
                          {item.createTitle}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
                <AppText variant="caption" muted style={styles.typeHint}>
                  {typeConfig.createHint}
                  {typeConfig.requiresQuestion ? ' · Bu türde soru zorunludur.' : ' · Soru isteğe bağlıdır.'}
                </AppText>
              </View>

              {/* 2. Fotoğraf ekleme (en az 1, en çok 4) */}
              <View style={styles.section}>
                <View style={styles.labelRow}>
                  <AppText variant="caption" muted>Fotoğraflar (zorunlu)</AppText>
                  <AppText variant="caption" muted>{imageUris.length}/{MAX_POST_IMAGES}</AppText>
                </View>

                <View style={styles.photoActionRow}>
                  <Pressable
                    onPress={handlePickFromGallery}
                    disabled={remainingSlots <= 0 || submitting}
                    style={({ pressed }) => [
                      styles.photoActionBtn,
                      (remainingSlots <= 0 || submitting) && styles.disabledBtn,
                      pressed && { opacity: 0.78 },
                    ]}
                  >
                    <Ionicons name="images-outline" size={18} color={colors.black} />
                    <AppText variant="caption" style={styles.photoActionText}>Galeriden seç</AppText>
                  </Pressable>

                  <Pressable
                    onPress={handleTakePhoto}
                    disabled={remainingSlots <= 0 || submitting}
                    style={({ pressed }) => [
                      styles.photoActionBtn,
                      (remainingSlots <= 0 || submitting) && styles.disabledBtn,
                      pressed && { opacity: 0.78 },
                    ]}
                  >
                    <Ionicons name="camera-outline" size={18} color={colors.black} />
                    <AppText variant="caption" style={styles.photoActionText}>Kamerayla çek</AppText>
                  </Pressable>
                </View>

                {imageUris.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.previewStrip}
                  >
                    {imageUris.map((uri, index) => (
                      <View key={`${uri}_${index}`} style={styles.previewItem}>
                        <Image
                          source={{ uri }}
                          style={styles.previewImage}
                          contentFit="cover"
                          transition={150}
                        />
                        <Pressable
                          onPress={() => removeImage(index)}
                          disabled={submitting}
                          hitSlop={6}
                          accessibilityRole="button"
                          accessibilityLabel="Fotoğrafı kaldır"
                          style={styles.removeBadge}
                        >
                          <Ionicons name="close" size={14} color={colors.white} />
                        </Pressable>
                      </View>
                    ))}
                  </ScrollView>
                ) : null}

                {errors.images ? (
                  <AppText variant="caption" style={styles.errorText}>{errors.images}</AppText>
                ) : null}
              </View>

              {/* 3. Açıklama (en çok 500 karakter) */}
              <View style={styles.section}>
                <View style={styles.labelRow}>
                  <AppText variant="caption" muted>Açıklama</AppText>
                  <AppText variant="caption" muted>{caption.length}/{MAX_CAPTION_LENGTH}</AppText>
                </View>
                <View
                  style={[
                    styles.textAreaBox,
                    captionFocused && styles.boxFocused,
                    !!errors.caption && styles.boxInvalid,
                  ]}
                >
                  <TextInput
                    value={caption}
                    onChangeText={(value) => {
                      setCaption(value);
                      clearError('caption');
                    }}
                    onFocus={() => setCaptionFocused(true)}
                    onBlur={() => setCaptionFocused(false)}
                    placeholder="Kombin detaylarını, kumaşları veya planını yaz…"
                    placeholderTextColor={colors.brownSoft}
                    multiline
                    maxLength={MAX_CAPTION_LENGTH}
                    textAlignVertical="top"
                    style={styles.captionInput}
                  />
                </View>
                {errors.caption ? (
                  <AppText variant="caption" style={styles.errorText}>{errors.caption}</AppText>
                ) : null}
              </View>

              {/* 4. Soru (en çok 150 karakter) + örnek soru çipleri */}
              <View style={styles.section}>
                <View style={styles.labelRow}>
                  <AppText variant="caption" muted>
                    {typeConfig.requiresQuestion ? 'Sorun (zorunlu)' : 'Sorun (isteğe bağlı)'}
                  </AppText>
                  <AppText variant="caption" muted>{question.length}/{MAX_QUESTION_LENGTH}</AppText>
                </View>

                <View
                  style={[
                    styles.questionBox,
                    questionFocused && styles.boxFocused,
                    !!errors.question && styles.boxInvalid,
                  ]}
                >
                  <TextInput
                    value={question}
                    onChangeText={(value) => {
                      setQuestion(value);
                      clearError('question');
                    }}
                    onFocus={() => setQuestionFocused(true)}
                    onBlur={() => setQuestionFocused(false)}
                    placeholder="Topluluğa sormak istediğin soruyu yaz…"
                    placeholderTextColor={colors.brownSoft}
                    multiline
                    maxLength={MAX_QUESTION_LENGTH}
                    textAlignVertical="top"
                    style={styles.questionInput}
                  />
                </View>

                {/* Türe göre örnek soru çipleri */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipsRow}
                >
                  {typeConfig.sampleQuestions.map((sample) => (
                    <Pressable
                      key={sample}
                      onPress={() => {
                        setQuestion(sample);
                        clearError('question');
                      }}
                      style={({ pressed }) => [styles.sampleChip, pressed && { opacity: 0.72 }]}
                    >
                      <AppText variant="caption" style={styles.sampleChipText}>{sample}</AppText>
                    </Pressable>
                  ))}
                </ScrollView>

                {errors.question ? (
                  <AppText variant="caption" style={styles.errorText}>{errors.question}</AppText>
                ) : null}
              </View>

              {errors.form ? (
                <View style={styles.formErrorBox}>
                  <AppText variant="caption" style={styles.errorText}>{errors.form}</AppText>
                </View>
              ) : null}

              {submitting && uploadProgress ? (
                <View style={styles.progressBox}>
                  <ActivityIndicator size="small" color={colors.brown} />
                  <AppText variant="caption" style={styles.progressText}>
                    {uploadProgress}
                  </AppText>
                </View>
              ) : null}

              {/* 5. Paylaş */}
              <View style={{ marginTop: spacing.xs }}>
                <Button
                  label={submitting ? 'Paylaşılıyor…' : errors.form ? 'Tekrar dene' : 'Paylaş'}
                  onPress={handlePublish}
                  disabled={submitting}
                />
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  pageTitle: {
    fontSize: 34,
    lineHeight: 38,
  },
  clearButton: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  clearText: {
    fontFamily: fonts.bodyMedium,
    color: colors.textMuted,
    fontSize: 13,
  },
  segmentedControl: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentItem: {
    flex: 1,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    backgroundColor: colors.black,
  },
  segmentText: {
    fontFamily: fonts.bodyMedium,
    color: colors.textMuted,
    fontSize: 13,
  },
  segmentTextActive: {
    color: colors.white,
  },
  formStack: {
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
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  typeCard: {
    width: '48.6%',
    padding: spacing.md - 2,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs + 2,
  },
  typeCardSelected: {
    backgroundColor: colors.black,
    borderColor: colors.black,
  },
  typeCardTitle: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 13,
    lineHeight: 18,
  },
  typeCardTitleSelected: {
    color: colors.white,
  },
  typeHint: {
    fontSize: 12,
  },
  photoActionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  photoActionBtn: {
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
  photoActionText: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 13,
  },
  disabledBtn: {
    opacity: 0.4,
  },
  previewStrip: {
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  previewItem: {
    width: 84,
    height: 105,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.border,
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  removeBadge: {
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
  textAreaBox: {
    minHeight: 104,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  questionBox: {
    minHeight: 74,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  boxFocused: {
    borderColor: colors.black,
  },
  boxInvalid: {
    borderColor: colors.danger,
  },
  captionInput: {
    flex: 1,
    minHeight: 80,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.black,
  },
  questionInput: {
    flex: 1,
    minHeight: 52,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 21,
    color: colors.black,
  },
  chipsRow: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  sampleChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
  },
  sampleChipText: {
    fontSize: 12,
    lineHeight: 16,
    color: colors.brown,
    fontFamily: fonts.bodyMedium,
  },
  errorText: {
    color: colors.danger,
  },
  formErrorBox: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  progressBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
  },
  progressText: {
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
    fontSize: 13,
  },
});
