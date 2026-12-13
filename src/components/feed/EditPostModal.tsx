import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Button } from '@/components/ui';
import { MAX_CAPTION_LENGTH, MAX_QUESTION_LENGTH } from '@/store/createPostStore';
import { colors, fonts, radius, spacing } from '@/theme';
import type { FeedPost } from '@/types/models';
import { getPostTypeConfig } from '@/utils/postType';

type Props = {
  post: FeedPost | null;
  onClose: () => void;
  onSave: (postId: string, updates: { caption: string; question?: string }) => Promise<void>;
};

// Kendi gönderisinin açıklamasını ve sorusunu düzenleme penceresi (fotoğraflar sabit kalır).
export function EditPostModal({ post, onClose, onSave }: Props) {
  const [caption, setCaption] = useState('');
  const [question, setQuestion] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (post) {
      setCaption(post.caption ?? '');
      setQuestion(post.question ?? '');
      setError(null);
      setSaving(false);
    }
  }, [post]);

  if (!post) return null;

  const typeConfig = getPostTypeConfig(post.type);

  async function handleSave() {
    if (!post || saving) return;
    const trimmedCaption = caption.trim();
    const trimmedQuestion = question.trim();

    if (trimmedCaption.length > MAX_CAPTION_LENGTH) {
      setError(`Açıklama en fazla ${MAX_CAPTION_LENGTH} karakter olabilir.`);
      return;
    }
    if (typeConfig.requiresQuestion && !trimmedQuestion) {
      setError('Bu gönderi türünde soru alanı boş bırakılamaz.');
      return;
    }
    if (trimmedQuestion.length > MAX_QUESTION_LENGTH) {
      setError(`Soru en fazla ${MAX_QUESTION_LENGTH} karakter olabilir.`);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(post.id, {
        caption: trimmedCaption,
        question: trimmedQuestion || undefined,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Gönderi güncellenemedi. Tekrar dene.',
      );
      setSaving(false);
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <AppText variant="heading">Gönderiyi düzenle</AppText>
            <Pressable onPress={onClose} disabled={saving} hitSlop={10}>
              <Ionicons name="close" size={22} color={colors.black} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <AppText variant="caption" muted>
              Açıklama ve soru metnini güncelleyebilirsin; gönderi fotoğrafları değişmez.
            </AppText>

            <View style={styles.field}>
              <View style={styles.labelRow}>
                <AppText variant="caption" muted>Açıklama</AppText>
                <AppText variant="caption" muted>{caption.length}/{MAX_CAPTION_LENGTH}</AppText>
              </View>
              <TextInput
                value={caption}
                onChangeText={(v) => {
                  setCaption(v);
                  if (error) setError(null);
                }}
                placeholder="Kombin detaylarını yaz…"
                placeholderTextColor={colors.brownSoft}
                multiline
                maxLength={MAX_CAPTION_LENGTH}
                textAlignVertical="top"
                style={styles.textArea}
              />
            </View>

            <View style={styles.field}>
              <View style={styles.labelRow}>
                <AppText variant="caption" muted>
                  {typeConfig.requiresQuestion ? 'Soru (zorunlu)' : 'Soru (isteğe bağlı)'}
                </AppText>
                <AppText variant="caption" muted>{question.length}/{MAX_QUESTION_LENGTH}</AppText>
              </View>
              <TextInput
                value={question}
                onChangeText={(v) => {
                  setQuestion(v);
                  if (error) setError(null);
                }}
                placeholder="Topluluğa sormak istediğin soru…"
                placeholderTextColor={colors.brownSoft}
                multiline
                maxLength={MAX_QUESTION_LENGTH}
                textAlignVertical="top"
                style={styles.questionInput}
              />
            </View>

            {error ? <AppText variant="caption" style={styles.errorText}>{error}</AppText> : null}

            <View style={styles.actions}>
              <View style={{ flex: 1 }}>
                <Button label="Vazgeç" variant="secondary" onPress={onClose} disabled={saving} />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label={saving ? 'Kaydediliyor…' : 'Kaydet'}
                  onPress={handleSave}
                  disabled={saving}
                />
              </View>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 17, 17, 0.52)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    maxHeight: '82%',
    borderRadius: radius.lg,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  body: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  field: {
    gap: spacing.xs + 2,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  textArea: {
    minHeight: 96,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 21,
    color: colors.black,
  },
  questionInput: {
    minHeight: 68,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 20,
    color: colors.black,
  },
  errorText: {
    color: colors.danger,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
