import { ComponentRef, useEffect, useRef } from 'react';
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
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '@/components/ui';
import { STYLIST_SAMPLE_QUESTIONS } from '@/config/ai';
import { StylistMessage, useStylistStore } from '@/store/stylistStore';
import { colors, fonts, radius, spacing } from '@/theme';

export default function StylistScreen() {
  const messages = useStylistStore((s) => s.messages);
  const draftInput = useStylistStore((s) => s.draftInput);
  const sending = useStylistStore((s) => s.sending);
  const setDraftInput = useStylistStore((s) => s.setDraftInput);
  const sendMessage = useStylistStore((s) => s.sendMessage);
  const clearHistory = useStylistStore((s) => s.clearHistory);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    if (messages.length > 0 || sending) {
      const timer = setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [messages.length, sending]);

  function handleSend() {
    if (!draftInput.trim() || sending) return;
    sendMessage(draftInput);
  }

  function handleConfirmClear() {
    if (messages.length === 0 || sending) return;
    Alert.alert(
      'Sohbeti temizle',
      'Tüm stilist sohbet geçmişin silinecek. Devam etmek istiyor musun?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Temizle',
          style: 'destructive',
          onPress: () => clearHistory(),
        },
      ],
    );
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      {/* Üst başlık + Sohbeti temizle */}
      <View style={styles.topBar}>
        <View style={styles.titleRow}>
          <Ionicons name="sparkles-outline" size={22} color={colors.brown} />
          <AppText variant="display" style={styles.pageTitle}>AI Stylist</AppText>
        </View>

        {messages.length > 0 ? (
          <Pressable
            onPress={handleConfirmClear}
            disabled={sending}
            hitSlop={8}
            accessibilityRole="button"
            style={({ pressed }) => [styles.clearBtn, pressed && { opacity: 0.7 }]}
          >
            <AppText variant="caption" style={styles.clearText}>Sohbeti temizle</AppText>
          </Pressable>
        ) : null}
      </View>

      {/* Kalıcı, dürüst Demo bandı */}
      <View style={styles.demoBanner}>
        <Ionicons name="information-circle-outline" size={16} color={colors.brown} style={{ marginTop: 1 }} />
        <AppText variant="caption" muted style={styles.demoBannerText}>
          Demo: yanıtlar hazır stil kurallarına dayanır, yapay zekâ henüz bağlı değil.
        </AppText>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {messages.length === 0 ? (
            <View style={styles.emptyState}>
              <View style={styles.welcomeCard}>
                <View style={styles.welcomeIcon}>
                  <Ionicons name="sparkles-outline" size={24} color={colors.brown} />
                </View>
                <AppText variant="title" style={styles.welcomeTitle}>
                  Bugün ne kombinliyoruz?
                </AppText>
                <AppText variant="caption" muted style={styles.welcomeSubtitle}>
                  Parça kombinleme, ayakkabı, aksesuar, renk uyumu veya bugünkü hava durumuna göre giyim için sorabilirsin.
                </AppText>
              </View>

              <View style={styles.sampleSection}>
                <AppText variant="caption" muted>Örnek sorular</AppText>
                <View style={styles.sampleChips}>
                  {STYLIST_SAMPLE_QUESTIONS.map((q) => (
                    <Pressable
                      key={q}
                      onPress={() => sendMessage(q)}
                      disabled={sending}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.sampleChip, pressed && { opacity: 0.75 }]}
                    >
                      <AppText variant="caption" style={styles.sampleChipText}>{q}</AppText>
                      <Ionicons name="arrow-forward" size={14} color={colors.brownSoft} />
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.messageList}>
              {messages.map((msg) => (
                <MessageBubble
                  key={msg.id}
                  message={msg}
                  onSelectSuggestion={(suggestion) => sendMessage(suggestion)}
                  disabled={sending}
                />
              ))}

              {sending ? (
                <View style={styles.typingBubble}>
                  <ActivityIndicator size="small" color={colors.brown} />
                  <AppText variant="caption" muted>Stilist yazıyor…</AppText>
                </View>
              ) : null}
            </View>
          )}
        </ScrollView>

        {/* Alt yazma alanı */}
        <View style={styles.composer}>
          {/* Devre dışı fotoğraf analizi alanı (çalışıyormuş gibi davranmaz) */}
          <View style={styles.disabledPhotoRow}>
            <View style={styles.disabledPhotoPill} accessibilityState={{ disabled: true }}>
              <Ionicons name="camera-outline" size={15} color={colors.brownSoft} />
              <AppText variant="caption" style={styles.disabledPhotoText}>
                Fotoğraf ekle · Fotoğraf analizi yakında
              </AppText>
            </View>
          </View>

          <View style={styles.inputRow}>
            <TextInput
              value={draftInput}
              onChangeText={(text) => setDraftInput(text)}
              placeholder="Kombin sorunu yaz…"
              placeholderTextColor={colors.brownSoft}
              multiline
              maxLength={400}
              style={styles.input}
            />
            <Pressable
              onPress={handleSend}
              disabled={!draftInput.trim() || sending}
              accessibilityRole="button"
              accessibilityLabel="Soruyu gönder"
              style={({ pressed }) => [
                styles.sendButton,
                (!draftInput.trim() || sending) && styles.sendButtonDisabled,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Ionicons name="arrow-up" size={18} color={colors.white} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function MessageBubble({
  message,
  onSelectSuggestion,
  disabled,
}: {
  message: StylistMessage;
  onSelectSuggestion: (text: string) => void;
  disabled: boolean;
}) {
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <View style={styles.userRow}>
        <View style={styles.userBubble}>
          <AppText variant="body" style={styles.userText}>{message.text}</AppText>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.stylistRow}>
      <View style={styles.stylistBubble}>
        <View style={styles.stylistHeader}>
          <Ionicons name="sparkles" size={12} color={colors.brown} />
          <AppText variant="caption" style={styles.stylistLabel}>
            {message.source === 'ai' ? 'AI Stylist' : 'Stilist · Demo'}
          </AppText>
        </View>
        <AppText variant="body" style={styles.stylistText}>{message.text}</AppText>
      </View>

      {message.suggestions && message.suggestions.length > 0 ? (
        <View style={styles.suggestionsWrap}>
          {message.suggestions.map((item) => (
            <Pressable
              key={item}
              onPress={() => onSelectSuggestion(item)}
              disabled={disabled}
              style={({ pressed }) => [styles.suggestionChip, pressed && { opacity: 0.72 }]}
            >
              <AppText variant="caption" style={styles.suggestionChipText}>{item}</AppText>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pageTitle: {
    fontSize: 32,
    lineHeight: 36,
  },
  clearBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  clearText: {
    fontSize: 12,
    fontFamily: fonts.bodyMedium,
    color: colors.textMuted,
  },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 9,
    borderRadius: radius.md,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
  },
  demoBannerText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
  },
  emptyState: {
    gap: spacing.lg,
    paddingTop: spacing.sm,
  },
  welcomeCard: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  welcomeIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.beige,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  welcomeTitle: {
    textAlign: 'center',
  },
  welcomeSubtitle: {
    textAlign: 'center',
  },
  sampleSection: {
    gap: spacing.sm,
  },
  sampleChips: {
    gap: spacing.sm,
  },
  sampleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sampleChipText: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 13,
  },
  messageList: {
    gap: spacing.md,
  },
  userRow: {
    alignItems: 'flex-end',
  },
  userBubble: {
    maxWidth: '84%',
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    borderRadius: radius.lg,
    borderBottomRightRadius: radius.sm,
    backgroundColor: colors.black,
  },
  userText: {
    color: colors.white,
    fontSize: 14,
    lineHeight: 20,
  },
  stylistRow: {
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  stylistBubble: {
    maxWidth: '92%',
    padding: spacing.md,
    borderRadius: radius.lg,
    borderBottomLeftRadius: radius.sm,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
  },
  stylistHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stylistLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    color: colors.brown,
  },
  stylistText: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.black,
  },
  suggestionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    maxWidth: '94%',
  },
  suggestionChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
  },
  suggestionChipText: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
  },
  typingBubble: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  composer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm + 2,
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.cream,
  },
  disabledPhotoRow: {
    flexDirection: 'row',
  },
  disabledPhotoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.beigeDeep,
    opacity: 0.72,
  },
  disabledPhotoText: {
    fontSize: 11,
    lineHeight: 15,
    color: colors.textMuted,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.black,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.35,
  },
});
