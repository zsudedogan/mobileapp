import { ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { InspirationSection } from '@/components/inspiration';
import { AppText, Button } from '@/components/ui';
import {
  ACTIVE_STYLIST_PROVIDER,
  STYLIST_PHOTO_SAMPLE_QUESTIONS,
  STYLIST_SAMPLE_QUESTIONS,
  STYLIST_WEATHER_PROMPT,
} from '@/config/ai';
import { StylistMessage, useStylistStore } from '@/store/stylistStore';
import { colors, fonts, radius, spacing } from '@/theme';

const MAX_INPUT_LENGTH = 1000;

export default function StylistScreen() {
  const messages = useStylistStore((s) => s.messages);
  const draftInput = useStylistStore((s) => s.draftInput);
  const draftPostId = useStylistStore((s) => s.draftPostId);
  const draftImageUri = useStylistStore((s) => s.draftImageUri);
  const sending = useStylistStore((s) => s.sending);
  const providerMode = useStylistStore((s) => s.providerMode);
  const photoConsentGranted = useStylistStore((s) => s.photoConsentGranted);
  const error = useStylistStore((s) => s.error);

  const setDraftInput = useStylistStore((s) => s.setDraftInput);
  const setDraftImageUri = useStylistStore((s) => s.setDraftImageUri);
  const setProviderMode = useStylistStore((s) => s.setProviderMode);
  const setPhotoConsent = useStylistStore((s) => s.setPhotoConsent);
  const sendMessage = useStylistStore((s) => s.sendMessage);
  const retryLastFailed = useStylistStore((s) => s.retryLastFailed);
  const clearHistory = useStylistStore((s) => s.clearHistory);

  const [consentModalVisible, setConsentModalVisible] = useState(false);
  const [expandedInspirationMsgId, setExpandedInspirationMsgId] = useState<string | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const isRemote = providerMode === 'remote';
  const canSwitchToRemote = ACTIVE_STYLIST_PROVIDER === 'remote';

  useEffect(() => {
    if (messages.length > 0 || sending || error) {
      const timer = setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 70);
      return () => clearTimeout(timer);
    }
  }, [messages.length, sending, error]);

  function handleSend() {
    if (sending) return;
    const trimmed = draftInput.trim();
    if (!trimmed) {
      if (draftImageUri) {
        sendMessage('Bu kombine ne eklemeliyim?');
      }
      return;
    }
    sendMessage(trimmed);
  }

  async function pickFromGallery() {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Fotoğraf izni gerekli',
          'Galeriden kombin fotoğrafı seçebilmek için telefon Ayarları’ndan Expo Go için fotoğraf izni verebilirsin.',
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        setDraftImageUri(result.assets[0].uri);
      }
    } catch {
      Alert.alert('Fotoğraf alınamadı', 'Galeriden fotoğraf seçilirken bir sorun oluştu.');
    }
  }

  async function takePhotoWithCamera() {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Kamera izni gerekli',
          'Fotoğraf çekebilmek için telefon Ayarları’ndan Expo Go için kamera izni verebilirsin.',
        );
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        setDraftImageUri(result.assets[0].uri);
      }
    } catch {
      Alert.alert('Kamera açılamadı', 'Fiziksel cihazda tekrar deneyebilirsin.');
    }
  }

  function openPhotoSourceChooser() {
    Alert.alert(
      'Kombin fotoğrafı ekle',
      'Kombin soruna eşlik edecek bir fotoğraf seçebilirsin.',
      [
        { text: 'Galeriden seç', onPress: pickFromGallery },
        { text: 'Kamerayla çek', onPress: takePhotoWithCamera },
        { text: 'Vazgeç', style: 'cancel' },
      ],
    );
  }

  function handlePressAddPhoto() {
    if (sending) return;
    if (isRemote && !photoConsentGranted) {
      setConsentModalVisible(true);
      return;
    }
    openPhotoSourceChooser();
  }

  function handleAcceptPhotoConsent() {
    setPhotoConsent(true);
    setConsentModalVisible(false);
    setTimeout(() => openPhotoSourceChooser(), 120);
  }

  function handleRevokePhotoConsent() {
    Alert.alert(
      'Fotoğraf analizi onayını geri al',
      'Onayı geri alırsan tekrar fotoğraf eklemek istediğinde yeniden onay sorulur.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Onayı geri al',
          style: 'destructive',
          onPress: () => setPhotoConsent(false),
        },
      ],
    );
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
          onPress: () => {
            setExpandedInspirationMsgId(null);
            clearHistory();
          },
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

      {/* Mod durum bandı: Yapay zekâ modu veya Demo modu (dürüst etiketleme) */}
      {isRemote ? (
        <View style={styles.aiBanner}>
          <Ionicons name="sparkles" size={14} color={colors.brown} style={{ marginTop: 1 }} />
          <AppText variant="caption" muted style={styles.bannerText}>
            Yapay zekâ destekli, yanıtlar hatalı olabilir.
          </AppText>
          {photoConsentGranted ? (
            <Pressable
              onPress={handleRevokePhotoConsent}
              hitSlop={6}
              accessibilityRole="button"
              style={({ pressed }) => pressed && { opacity: 0.65 }}
            >
              <AppText variant="caption" style={styles.bannerActionText}>Fotoğraf izni</AppText>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <View style={styles.demoBanner}>
          <Ionicons name="information-circle-outline" size={16} color={colors.brown} style={{ marginTop: 1 }} />
          <AppText variant="caption" muted style={styles.bannerText}>
            Stil rehberi (demo): hazır stil kuralları ve canlı hava durumu verisiyle çalışır.
          </AppText>
          {canSwitchToRemote ? (
            <Pressable
              onPress={() => setProviderMode('remote')}
              hitSlop={6}
              accessibilityRole="button"
              style={({ pressed }) => [styles.switchBackPill, pressed && { opacity: 0.75 }]}
            >
              <AppText variant="caption" style={styles.switchBackText}>AI’a dön</AppText>
            </Pressable>
          ) : null}
        </View>
      )}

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
                  Parça kombinleme, ayakkabı, aksesuar, renk uyumu, ortam seçimi veya bugünkü hava durumuna göre giyim için sorabilirsin.
                </AppText>
              </View>

              <View style={styles.sampleSection}>
                <AppText variant="caption" muted>Hızlı başlangıç</AppText>
                <View style={styles.sampleChips}>
                  {STYLIST_SAMPLE_QUESTIONS.map((q) => {
                    const isWeatherChip = q === STYLIST_WEATHER_PROMPT;
                    return (
                      <Pressable
                        key={q}
                        onPress={() => sendMessage(q)}
                        disabled={sending}
                        accessibilityRole="button"
                        style={({ pressed }) => [
                          styles.sampleChip,
                          isWeatherChip && styles.sampleChipFeatured,
                          pressed && { opacity: 0.78 },
                        ]}
                      >
                        {isWeatherChip ? (
                          <Ionicons name="partly-sunny-outline" size={17} color={colors.brown} />
                        ) : null}
                        <AppText
                          variant="caption"
                          style={[styles.sampleChipText, isWeatherChip && styles.sampleChipFeaturedText]}
                        >
                          {q}
                        </AppText>
                        <Ionicons name="arrow-forward" size={14} color={colors.brownSoft} />
                      </Pressable>
                    );
                  })}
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
                  inspirationOpen={expandedInspirationMsgId === msg.id}
                  onToggleInspiration={() =>
                    setExpandedInspirationMsgId((prev) => (prev === msg.id ? null : msg.id))
                  }
                  disabled={sending}
                />
              ))}

              {sending ? (
                <View style={styles.typingBubble}>
                  <ActivityIndicator size="small" color={colors.brown} />
                  <AppText variant="caption" muted>Stilist yazıyor…</AppText>
                </View>
              ) : null}

              {/* Hız sınırı / ağ / sağlayıcı hata kartı (sessizce demoya düşmez) */}
              {error && !sending ? (
                <View style={styles.errorCard}>
                  <View style={styles.errorHeader}>
                    <Ionicons
                      name={error.code === 'RATE_LIMITED' ? 'time-outline' : 'alert-circle-outline'}
                      size={18}
                      color={colors.brown}
                    />
                    <AppText variant="caption" style={styles.errorTitle}>
                      {error.code === 'RATE_LIMITED' ? 'Günlük limit doldu' : 'Yanıt alınamadı'}
                    </AppText>
                  </View>
                  <AppText variant="caption" muted style={styles.errorBody}>
                    {error.message}
                  </AppText>
                  <View style={styles.errorActions}>
                    {error.retryable ? (
                      <Pressable
                        onPress={retryLastFailed}
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.retryBtn, pressed && { opacity: 0.8 }]}
                      >
                        <Ionicons name="refresh-outline" size={14} color={colors.white} />
                        <AppText variant="caption" style={styles.retryBtnText}>Tekrar dene</AppText>
                      </Pressable>
                    ) : null}

                    {isRemote ? (
                      <Pressable
                        onPress={() => setProviderMode('demo')}
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.demoFallbackBtn, pressed && { opacity: 0.75 }]}
                      >
                        <AppText variant="caption" style={styles.demoFallbackText}>
                          Demo moda geç
                        </AppText>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              ) : null}
            </View>
          )}
        </ScrollView>

        {/* Alt yazma alanı */}
        <View style={styles.composer}>
          {/* Gönderi detayından "Stilistten fikir al" ile gelindiyse bağlam rozeti */}
          {draftPostId && draftInput.trim() ? (
            <View style={styles.postContextBar}>
              <Ionicons name="shirt-outline" size={14} color={colors.brown} />
              <AppText variant="caption" muted style={styles.postContextText} numberOfLines={1}>
                Gönderiden aktarıldı · İstersen düzenleyip gönder
              </AppText>
              <Pressable
                onPress={() => setDraftInput('', null)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Aktarılan soruyu temizle"
              >
                <Ionicons name="close-circle" size={16} color={colors.brownSoft} />
              </Pressable>
            </View>
          ) : null}

          {/* Seçili fotoğraf önizlemesi + hızlı fotoğraflı soru çipleri */}
          {draftImageUri ? (
            <View style={styles.attachmentArea}>
              <View style={styles.thumbRow}>
                <View style={styles.thumbWrap}>
                  <Image source={{ uri: draftImageUri }} style={styles.thumbImg} contentFit="cover" />
                  <Pressable
                    onPress={() => setDraftImageUri(null)}
                    disabled={sending}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel="Fotoğrafı kaldır"
                    style={styles.removeThumbBtn}
                  >
                    <Ionicons name="close" size={13} color={colors.white} />
                  </Pressable>
                </View>
                <View style={styles.thumbMeta}>
                  <AppText variant="caption" style={styles.thumbTitle}>
                    Kombin fotoğrafı eklendi
                  </AppText>
                  <AppText variant="caption" muted style={styles.thumbHint}>
                    {isRemote
                      ? 'Analiz için gönderilir, sunucuda saklanmaz.'
                      : 'Fotoğraf sohbete eklenir; demo modda metin kurallarıyla öneri üretilir.'}
                  </AppText>
                </View>
              </View>

              {!draftInput.trim() ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.photoChipsRow}
                >
                  {STYLIST_PHOTO_SAMPLE_QUESTIONS.map((sample) => (
                    <Pressable
                      key={sample}
                      onPress={() => setDraftInput(sample)}
                      style={({ pressed }) => [styles.photoSampleChip, pressed && { opacity: 0.75 }]}
                    >
                      <AppText variant="caption" style={styles.photoSampleText}>{sample}</AppText>
                    </Pressable>
                  ))}
                </ScrollView>
              ) : null}
            </View>
          ) : null}

          <View style={styles.inputRow}>
            <Pressable
              onPress={handlePressAddPhoto}
              disabled={sending}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Kombin fotoğrafı ekle"
              style={({ pressed }) => [
                styles.photoButton,
                draftImageUri && styles.photoButtonActive,
                sending && styles.sendButtonDisabled,
                pressed && { opacity: 0.75 },
              ]}
            >
              <Ionicons
                name={draftImageUri ? 'image' : 'camera-outline'}
                size={20}
                color={draftImageUri ? colors.white : colors.black}
              />
            </Pressable>

            <TextInput
              value={draftInput}
              onChangeText={(text) => setDraftInput(text, draftPostId)}
              placeholder={
                draftImageUri
                  ? 'Fotoğraf hakkında sorunu yaz…'
                  : 'Kombin sorunu yaz…'
              }
              placeholderTextColor={colors.brownSoft}
              multiline
              maxLength={MAX_INPUT_LENGTH}
              style={styles.input}
            />

            <Pressable
              onPress={handleSend}
              disabled={(!draftInput.trim() && !draftImageUri) || sending}
              accessibilityRole="button"
              accessibilityLabel="Soruyu gönder"
              style={({ pressed }) => [
                styles.sendButton,
                ((!draftInput.trim() && !draftImageUri) || sending) && styles.sendButtonDisabled,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Ionicons name="arrow-up" size={18} color={colors.white} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* İlk kullanım fotoğraf analizi gizlilik onayı penceresi (yalnızca uzak AI modunda) */}
      <Modal
        visible={consentModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setConsentModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalIcon}>
              <Ionicons name="shield-checkmark-outline" size={24} color={colors.brown} />
            </View>
            <AppText variant="heading" style={styles.modalTitle}>
              Fotoğraf analizi gizlilik bildirimi
            </AppText>
            <AppText variant="caption" muted style={styles.modalBody}>
              Seçeceğin fotoğraf kombin önerisi üretmek için yapay zekâ servisine gönderilir. Stilo bu fotoğrafı kendi sunucularında saklamaz ve arşivlemez. Gönderilen görselin işlenmesi yapay zekâ sağlayıcısının kendi gizlilik koşullarına tabidir. Bu onayı dilediğin zaman geri alabilirsin.
            </AppText>

            <View style={styles.modalButtons}>
              <View style={{ flex: 1 }}>
                <Button
                  label="Vazgeç"
                  variant="secondary"
                  onPress={() => setConsentModalVisible(false)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Button
                  label="Devam et"
                  onPress={handleAcceptPhotoConsent}
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function MessageBubble({
  message,
  onSelectSuggestion,
  inspirationOpen,
  onToggleInspiration,
  disabled,
}: {
  message: StylistMessage;
  onSelectSuggestion: (text: string) => void;
  inspirationOpen: boolean;
  onToggleInspiration: () => void;
  disabled: boolean;
}) {
  const isUser = message.role === 'user';

  if (isUser) {
    return (
      <View style={styles.userRow}>
        <View style={styles.userBubble}>
          {message.localImageUri ? (
            <Image
              source={{ uri: message.localImageUri }}
              style={styles.userPhoto}
              contentFit="cover"
            />
          ) : message.hasImage ? (
            <View style={styles.userPhotoBadge}>
              <Ionicons name="image-outline" size={12} color={colors.beige} />
              <AppText variant="caption" style={styles.userPhotoBadgeText}>
                Fotoğraflı soru
              </AppText>
            </View>
          ) : null}
          <AppText variant="body" style={styles.userText}>{message.text}</AppText>
        </View>
      </View>
    );
  }

  const isAi = message.source === 'ai';
  const inspirationQuery = message.inspirationQuery || message.text;

  return (
    <View style={styles.stylistRow}>
      <View style={styles.stylistBubble}>
        <View style={styles.stylistHeader}>
          <View style={[styles.sourcePill, isAi && styles.sourcePillAi]}>
            <Ionicons
              name={isAi ? 'sparkles' : 'construct-outline'}
              size={11}
              color={isAi ? colors.brown : colors.textMuted}
            />
            <AppText variant="caption" style={[styles.stylistLabel, !isAi && styles.demoLabel]}>
              {isAi ? 'Yapay Zekâ · AI Stylist' : 'Stilist · Demo'}
            </AppText>
          </View>
        </View>
        <AppText variant="body" style={styles.stylistText}>{message.text}</AppText>

        {/* Yanıt altında tek dokunuşla Stilo kombin ilhamı */}
        <Pressable
          onPress={onToggleInspiration}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.inspirationToggleBtn,
            inspirationOpen && styles.inspirationToggleBtnActive,
            pressed && { opacity: 0.78 },
          ]}
        >
          <Ionicons
            name={inspirationOpen ? 'images' : 'images-outline'}
            size={14}
            color={inspirationOpen ? colors.white : colors.brown}
          />
          <AppText
            variant="caption"
            style={[
              styles.inspirationToggleText,
              inspirationOpen && styles.inspirationToggleTextActive,
            ]}
          >
            {inspirationOpen ? 'İlham görsellerini gizle' : 'İlham görsellerini gör'}
          </AppText>
          <Ionicons
            name={inspirationOpen ? 'chevron-up' : 'chevron-down'}
            size={13}
            color={inspirationOpen ? colors.white : colors.brownSoft}
          />
        </Pressable>
      </View>

      {inspirationOpen ? (
        <View style={styles.inlineInspirationCard}>
          <InspirationSection
            queryText={inspirationQuery}
            heading="Önerilen kombin ilhamı"
          />
        </View>
      ) : null}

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
  aiBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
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
  bannerText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
  },
  bannerActionText: {
    fontSize: 11,
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
  },
  switchBackPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
  },
  switchBackText: {
    fontSize: 11,
    fontFamily: fonts.bodyMedium,
    color: colors.white,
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
  sampleChipFeatured: {
    backgroundColor: colors.beige,
    borderColor: colors.beigeDeep,
  },
  sampleChipText: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 13,
  },
  sampleChipFeaturedText: {
    color: colors.black,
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
    gap: spacing.sm,
  },
  userPhoto: {
    width: 170,
    aspectRatio: 4 / 5,
    borderRadius: radius.md,
    backgroundColor: colors.brown,
  },
  userPhotoBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  userPhotoBadgeText: {
    color: colors.beige,
    fontSize: 11,
    lineHeight: 14,
  },
  userText: {
    color: colors.white,
    fontSize: 14,
    lineHeight: 20,
  },
  stylistRow: {
    alignItems: 'flex-start',
    gap: spacing.sm,
    width: '100%',
  },
  stylistBubble: {
    maxWidth: '94%',
    padding: spacing.md,
    borderRadius: radius.lg,
    borderBottomLeftRadius: radius.sm,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  stylistHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sourcePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
  },
  sourcePillAi: {
    backgroundColor: colors.beige,
  },
  stylistLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    lineHeight: 14,
    color: colors.brown,
  },
  demoLabel: {
    color: colors.textMuted,
  },
  stylistText: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.black,
  },
  inspirationToggleBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 2,
  },
  inspirationToggleBtnActive: {
    backgroundColor: colors.black,
    borderColor: colors.black,
  },
  inspirationToggleText: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
  },
  inspirationToggleTextActive: {
    color: colors.white,
  },
  inlineInspirationCard: {
    width: '100%',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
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
  errorCard: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
    gap: spacing.sm,
  },
  errorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  errorTitle: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 13,
  },
  errorBody: {
    fontSize: 13,
    lineHeight: 18,
  },
  errorActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: 2,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
  },
  retryBtnText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.white,
  },
  demoFallbackBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
  },
  demoFallbackText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.brown,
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
  postContextBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radius.md,
    backgroundColor: colors.beige,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.beigeDeep,
  },
  postContextText: {
    flex: 1,
    fontSize: 12,
  },
  attachmentArea: {
    gap: spacing.sm,
  },
  thumbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  thumbWrap: {
    width: 52,
    height: 64,
    borderRadius: radius.sm,
    overflow: 'hidden',
    backgroundColor: colors.beige,
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  removeThumbBtn: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(17, 17, 17, 0.78)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbMeta: {
    flex: 1,
    gap: 2,
  },
  thumbTitle: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 13,
  },
  thumbHint: {
    fontSize: 11,
    lineHeight: 15,
  },
  photoChipsRow: {
    gap: spacing.xs + 2,
  },
  photoSampleChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
  },
  photoSampleText: {
    fontSize: 12,
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  photoButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoButtonActive: {
    backgroundColor: colors.brown,
    borderColor: colors.brown,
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 17, 17, 0.55)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
    alignItems: 'center',
  },
  modalIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.beige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    textAlign: 'center',
  },
  modalBody: {
    textAlign: 'center',
    lineHeight: 20,
    fontSize: 13,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
    marginTop: spacing.xs,
  },
});
