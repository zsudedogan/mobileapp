import { ComponentRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  KeyboardAvoidingView,
  LayoutChangeEvent,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { CameraType, CameraView, FlashMode, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { PollWidget } from '@/components/story';
import { AppText, Button } from '@/components/ui';
import {
  MAX_OVERLAY_TEXT_LENGTH,
  MAX_POLL_OPTION_LENGTH,
  MAX_POLL_OPTIONS,
  MAX_POLL_QUESTION_LENGTH,
  MIN_POLL_OPTIONS,
  storyService,
} from '@/services/storyService';
import { useAuthStore } from '@/store/authStore';
import { useStoryStore } from '@/store/storyStore';
import { colors, fonts, radius, spacing } from '@/theme';
import type { PollResult } from '@/types/models';
import { cropImageRegion, getImageDimensions } from '@/utils/imageUpload';

const MIN_ZOOM = 1;
const MAX_ZOOM = 3.5;

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function getTouchDistance(
  t1: { pageX: number; pageY: number },
  t2: { pageX: number; pageY: number },
): number {
  return Math.hypot(t2.pageX - t1.pageX, t2.pageY - t1.pageY);
}

// Instagram tarzı tam ekran Story kamerası:
// Home'dan sol kenardan sağa kaydırarak (veya kamera ikonuyla) açılır.
// Fotoğraf çek / galeriden seç → iki parmakla yakınlaştır & sürükleyerek kadrajla →
// üst yazı + isteğe bağlı anket ekle → tam görünen kadrajla Story paylaş.
export default function StoryCameraScreen() {
  const user = useAuthStore((s) => s.user);
  const loadRings = useStoryStore((s) => s.loadRings);

  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [flash, setFlash] = useState<FlashMode>('off');
  const [cameraReady, setCameraReady] = useState(false);
  const [takingPhoto, setTakingPhoto] = useState(false);

  // Çekilen / seçilen fotoğraf ve story düzenleme durumu
  const [capturedUri, setCapturedUri] = useState<string | null>(null);
  const [imgSize, setImgSize] = useState<{ width: number; height: number } | null>(null);
  const [stageSize, setStageSize] = useState(() => {
    const win = Dimensions.get('window');
    return { width: win.width, height: win.height };
  });

  // Fotoğraf yakınlaştırma (pinch) ve konumlandırma (pan) durumu
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [hasInteractedWithPhoto, setHasInteractedWithPhoto] = useState(false);

  const [overlayText, setOverlayText] = useState('');
  const [editingText, setEditingText] = useState(false);
  const [includePoll, setIncludePoll] = useState(false);
  const [editingPoll, setEditingPoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [submitting, setSubmitting] = useState(false);

  const cameraRef = useRef<ComponentRef<typeof CameraView>>(null);
  const submittingRef = useRef(false);

  // Jest hesaplamaları için güncel ref'ler
  const zoomRef = useRef(1);
  const offsetRef = useRef({ x: 0, y: 0 });
  const baseDimsRef = useRef({ baseW: stageSize.width, baseH: stageSize.height, baseScale: 1 });
  const stageRef = useRef(stageSize);
  stageRef.current = stageSize;

  const gestureStartRef = useRef<{
    mode: 'none' | 'pan' | 'pinch';
    startZoom: number;
    startOffset: { x: number; y: number };
    startDist: number;
    startCenter: { x: number; y: number };
  }>({
    mode: 'none',
    startZoom: 1,
    startOffset: { x: 0, y: 0 },
    startDist: 1,
    startCenter: { x: 0, y: 0 },
  });

  // Fotoğraf seçilince gerçek piksel boyutlarını oku ve kadrajı sıfırla
  useEffect(() => {
    let active = true;
    zoomRef.current = 1;
    offsetRef.current = { x: 0, y: 0 };
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setHasInteractedWithPhoto(false);

    if (!capturedUri) {
      setImgSize(null);
      return;
    }

    getImageDimensions(capturedUri)
      .then((dims) => {
        if (active && dims.width > 0 && dims.height > 0) {
          setImgSize(dims);
        }
      })
      .catch(() => {
        if (active) setImgSize(null);
      });

    return () => {
      active = false;
    };
  }, [capturedUri]);

  // Ekranı kaplayan 1.0x başlangıç boyutlarını hesapla
  const baseDims = useMemo(() => {
    const viewW = Math.max(1, stageSize.width);
    const viewH = Math.max(1, stageSize.height);
    if (!imgSize) {
      return { baseW: viewW, baseH: viewH, baseScale: 1 };
    }
    const baseScale = Math.max(viewW / imgSize.width, viewH / imgSize.height);
    return {
      baseW: imgSize.width * baseScale,
      baseH: imgSize.height * baseScale,
      baseScale,
    };
  }, [imgSize, stageSize.width, stageSize.height]);

  baseDimsRef.current = baseDims;

  const clampOffset = useCallback((x: number, y: number, targetZoom: number) => {
    const { baseW, baseH } = baseDimsRef.current;
    const { width: viewW, height: viewH } = stageRef.current;
    const maxX = Math.max(0, (baseW * targetZoom - viewW) / 2);
    const maxY = Math.max(0, (baseH * targetZoom - viewH) / 2);
    return {
      x: clamp(x, -maxX, maxX),
      y: clamp(y, -maxY, maxY),
    };
  }, []);

  const resetPhotoTransform = useCallback(() => {
    zoomRef.current = 1;
    offsetRef.current = { x: 0, y: 0 };
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  const handleStageLayout = useCallback((e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setStageSize({ width, height });
    }
  }, []);

  // Fotoğraf üzerinde tek parmak sürükleme (pan) + iki parmak büyüt/küçült (pinch-to-zoom)
  const photoGestureResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !editingText && !editingPoll,
        onMoveShouldSetPanResponder: (evt, g) =>
          !editingText &&
          !editingPoll &&
          (evt.nativeEvent.touches.length >= 2 || Math.hypot(g.dx, g.dy) > 3),
        onPanResponderGrant: (evt) => {
          const touches = evt.nativeEvent.touches;
          if (touches.length >= 2) {
            const dist = Math.max(1, getTouchDistance(touches[0], touches[1]));
            gestureStartRef.current = {
              mode: 'pinch',
              startZoom: zoomRef.current,
              startOffset: { ...offsetRef.current },
              startDist: dist,
              startCenter: {
                x: (touches[0].pageX + touches[1].pageX) / 2,
                y: (touches[0].pageY + touches[1].pageY) / 2,
              },
            };
          } else if (touches.length === 1) {
            gestureStartRef.current = {
              mode: 'pan',
              startZoom: zoomRef.current,
              startOffset: { ...offsetRef.current },
              startDist: 1,
              startCenter: { x: touches[0].pageX, y: touches[0].pageY },
            };
          }
        },
        onPanResponderMove: (evt) => {
          const touches = evt.nativeEvent.touches;
          if (touches.length >= 2) {
            const dist = Math.max(1, getTouchDistance(touches[0], touches[1]));
            const center = {
              x: (touches[0].pageX + touches[1].pageX) / 2,
              y: (touches[0].pageY + touches[1].pageY) / 2,
            };

            // Tek parmaktan iki parmağa yeni geçildiyse başlangıcı sıfırla (zıplama olmasın)
            if (gestureStartRef.current.mode !== 'pinch') {
              gestureStartRef.current = {
                mode: 'pinch',
                startZoom: zoomRef.current,
                startOffset: { ...offsetRef.current },
                startDist: dist,
                startCenter: center,
              };
              return;
            }

            const ratio = dist / gestureStartRef.current.startDist;
            const nextZoom = clamp(gestureStartRef.current.startZoom * ratio, MIN_ZOOM, MAX_ZOOM);
            const panDx = center.x - gestureStartRef.current.startCenter.x;
            const panDy = center.y - gestureStartRef.current.startCenter.y;
            const nextOffset = clampOffset(
              gestureStartRef.current.startOffset.x + panDx,
              gestureStartRef.current.startOffset.y + panDy,
              nextZoom,
            );

            zoomRef.current = nextZoom;
            offsetRef.current = nextOffset;
            setZoom(nextZoom);
            setOffset(nextOffset);
            setHasInteractedWithPhoto(true);
          } else if (touches.length === 1) {
            const point = { x: touches[0].pageX, y: touches[0].pageY };
            // İki parmaktan tek parmağa yeni düşüldüyse başlangıcı sıfırla
            if (gestureStartRef.current.mode !== 'pan') {
              gestureStartRef.current = {
                mode: 'pan',
                startZoom: zoomRef.current,
                startOffset: { ...offsetRef.current },
                startDist: 1,
                startCenter: point,
              };
              return;
            }

            const dx = point.x - gestureStartRef.current.startCenter.x;
            const dy = point.y - gestureStartRef.current.startCenter.y;
            const nextOffset = clampOffset(
              gestureStartRef.current.startOffset.x + dx,
              gestureStartRef.current.startOffset.y + dy,
              zoomRef.current,
            );

            offsetRef.current = nextOffset;
            setOffset(nextOffset);
            if (Math.hypot(dx, dy) > 6) {
              setHasInteractedWithPhoto(true);
            }
          }
        },
        onPanResponderRelease: () => {
          gestureStartRef.current.mode = 'none';
        },
        onPanResponderTerminate: () => {
          gestureStartRef.current.mode = 'none';
        },
      }),
    [editingText, editingPoll, clampOffset],
  );

  // Kamerada sola kaydırarak Home'a dönüş (Instagram hissi)
  const swipeCloseResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, g) =>
          !capturedUri && g.dx < -18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
        onPanResponderRelease: (_evt, g) => {
          if (g.dx < -65 || g.vx < -0.5) {
            router.back();
          }
        },
      }),
    [capturedUri],
  );

  function cycleFlash() {
    setFlash((prev) => (prev === 'off' ? 'on' : prev === 'on' ? 'auto' : 'off'));
  }

  function toggleFacing() {
    setFacing((prev) => (prev === 'back' ? 'front' : 'back'));
  }

  async function handleTakePhoto() {
    if (!cameraReady || takingPhoto || !cameraRef.current) return;
    setTakingPhoto(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.85,
      });
      if (photo?.uri) {
        setCapturedUri(photo.uri);
      }
    } catch {
      Alert.alert('Fotoğraf çekilemedi', 'Lütfen tekrar dene veya galeriden bir fotoğraf seç.');
    } finally {
      setTakingPhoto(false);
    }
  }

  async function handlePickFromGallery() {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Galeri izni gerekli',
          'Fotoğraf seçebilmek için telefon Ayarları’ndan Expo Go için fotoğraf izni verebilirsin.',
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        setCapturedUri(result.assets[0].uri);
      }
    } catch {
      Alert.alert('Fotoğraf seçilemedi', 'Galeriden fotoğraf alınırken bir sorun oluştu.');
    }
  }

  function handleRetake() {
    if (submitting) return;
    setCapturedUri(null);
    setEditingText(false);
    setEditingPoll(false);
  }

  function handleUpdatePollOption(idx: number, val: string) {
    setPollOptions((prev) => prev.map((item, i) => (i === idx ? val : item)));
  }

  function handleAddPollOption() {
    setPollOptions((prev) => (prev.length < MAX_POLL_OPTIONS ? [...prev, ''] : prev));
  }

  function handleRemovePollOption(idx: number) {
    setPollOptions((prev) =>
      prev.length > MIN_POLL_OPTIONS ? prev.filter((_, i) => i !== idx) : prev,
    );
  }

  function handleSavePollSheet() {
    const q = pollQuestion.trim();
    const cleaned = pollOptions.map((o) => o.trim());
    if (!q) {
      Alert.alert('Anket sorusu eksik', 'Lütfen anket sorusunu yaz.');
      return;
    }
    if (cleaned.some((o) => !o)) {
      Alert.alert('Eksik seçenek', 'Tüm anket seçeneklerini doldur veya fazlayı sil.');
      return;
    }
    setIncludePoll(true);
    setEditingPoll(false);
  }

  function handleRemovePoll() {
    setIncludePoll(false);
    setEditingPoll(false);
    setPollQuestion('');
    setPollOptions(['', '']);
  }

  async function handlePublishStory() {
    if (!user || !capturedUri || submitting || submittingRef.current) return;

    const trimmedOverlay = overlayText.trim();
    if (trimmedOverlay.length > MAX_OVERLAY_TEXT_LENGTH) {
      Alert.alert('Metin çok uzun', `Üst yazı en fazla ${MAX_OVERLAY_TEXT_LENGTH} karakter olabilir.`);
      return;
    }

    let pollPayload: { question: string; options: string[] } | undefined;
    if (includePoll) {
      const q = pollQuestion.trim();
      const opts = pollOptions.map((o) => o.trim());
      if (!q || opts.length < MIN_POLL_OPTIONS || opts.some((o) => !o)) {
        Alert.alert('Anket eksik', 'Anket sorusunu ve seçeneklerini tamamla veya anketi kaldır.');
        return;
      }
      pollPayload = { question: q, options: opts };
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      // Kullanıcı fotoğrafı büyütüp/sürüklediyse tam ekranda gördüğü kadrajı kırpıp paylaş!
      let finalUri = capturedUri;
      const isAdjusted =
        zoomRef.current > 1.01 ||
        Math.abs(offsetRef.current.x) > 2 ||
        Math.abs(offsetRef.current.y) > 2;

      if (imgSize && isAdjusted) {
        const viewW = stageRef.current.width;
        const viewH = stageRef.current.height;
        const totalScale = baseDimsRef.current.baseScale * zoomRef.current;
        const dispW = baseDimsRef.current.baseW * zoomRef.current;
        const dispH = baseDimsRef.current.baseH * zoomRef.current;
        const imgLeft = (viewW - dispW) / 2 + offsetRef.current.x;
        const imgTop = (viewH - dispH) / 2 + offsetRef.current.y;

        const originX = clamp(Math.round(-imgLeft / totalScale), 0, imgSize.width - 1);
        const originY = clamp(Math.round(-imgTop / totalScale), 0, imgSize.height - 1);
        const cropW = clamp(Math.round(viewW / totalScale), 1, imgSize.width - originX);
        const cropH = clamp(Math.round(viewH / totalScale), 1, imgSize.height - originY);

        finalUri = await cropImageRegion(capturedUri, {
          originX,
          originY,
          width: cropW,
          height: cropH,
        });
      }

      await storyService.createStory({
        authorId: user.id,
        imageUri: finalUri,
        overlayText: trimmedOverlay || undefined,
        poll: pollPayload,
      });

      await loadRings(user.id);
      router.replace('/(tabs)');
    } catch (err) {
      Alert.alert(
        'Story paylaşılamadı',
        err instanceof Error && err.message ? err.message : 'Lütfen tekrar dene.',
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  // ── 1) Çekilen / seçilen fotoğrafın anında Story düzenleme & paylaşım görünümü ──
  if (capturedUri) {
    const isAdjusted = zoom > 1.01 || Math.abs(offset.x) > 2 || Math.abs(offset.y) > 2;
    const previewPoll: PollResult | null = includePoll
      ? {
          pollId: 'cam_preview',
          question: pollQuestion.trim(),
          options: pollOptions.map((label, idx) => ({
            id: `opt_${idx}`,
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
      <View style={styles.root} onLayout={handleStageLayout}>
        <StatusBar barStyle="light-content" />

        {/* Yakınlaştırılabilir ve sürüklenebilir fotoğraf katmanı */}
        <View style={styles.photoStage} {...photoGestureResponder.panHandlers}>
          <Image
            source={{ uri: capturedUri }}
            style={{
              width: baseDims.baseW,
              height: baseDims.baseH,
              transform: [
                { translateX: offset.x },
                { translateY: offset.y },
                { scale: zoom },
              ],
            }}
            contentFit="cover"
          />
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
          pointerEvents="box-none"
        >
          {/* Üst düzenleme araçları */}
          <SafeAreaView edges={['top']} style={styles.topOverlay} pointerEvents="box-none">
            <Pressable
              onPress={handleRetake}
              disabled={submitting}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Tekrar çek"
              style={({ pressed }) => [styles.circleBtn, pressed && { opacity: 0.72 }]}
            >
              <Ionicons name="arrow-back" size={22} color={colors.white} />
            </Pressable>

            <View style={styles.editorTools}>
              {isAdjusted ? (
                <Pressable
                  onPress={resetPhotoTransform}
                  disabled={submitting}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.toolPill, pressed && { opacity: 0.78 }]}
                >
                  <Ionicons name="contract-outline" size={15} color={colors.white} />
                  <AppText variant="caption" style={styles.toolPillText}>Sıfırla</AppText>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => {
                  setEditingPoll(false);
                  setEditingText((v) => !v);
                }}
                disabled={submitting}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.toolPill,
                  (editingText || overlayText.trim().length > 0) && styles.toolPillActive,
                  pressed && { opacity: 0.78 },
                ]}
              >
                <AppText variant="caption" style={styles.toolPillText}>Aa</AppText>
              </Pressable>

              <Pressable
                onPress={() => {
                  setEditingText(false);
                  setEditingPoll((v) => !v);
                }}
                disabled={submitting}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.toolPill,
                  (editingPoll || includePoll) && styles.toolPillActive,
                  pressed && { opacity: 0.78 },
                ]}
              >
                <Ionicons name="stats-chart-outline" size={15} color={colors.white} />
                <AppText variant="caption" style={styles.toolPillText}>Anket</AppText>
              </Pressable>
            </View>
          </SafeAreaView>

          {/* İlk açılışta küçük jest ipucu (hareket ettirince kaybolur) */}
          {!hasInteractedWithPhoto && !editingText && !editingPoll ? (
            <View pointerEvents="none" style={styles.hintWrap}>
              <View style={styles.hintPill}>
                <Ionicons name="move-outline" size={13} color={colors.cream} />
                <AppText variant="caption" style={styles.hintText}>
                  İki parmakla büyüt · Sürükleyerek konumla
                </AppText>
              </View>
            </View>
          ) : null}

          {/* Orta alan: metin girişi veya anket formu veya canlı önizleme */}
          <View style={styles.previewMiddle} pointerEvents="box-none">
            {editingText ? (
              <View style={styles.floatingPanel}>
                <View style={styles.panelHeader}>
                  <AppText variant="caption" style={styles.panelTitle}>Fotoğraf üstü yazı</AppText>
                  <AppText variant="caption" muted>
                    {overlayText.length}/{MAX_OVERLAY_TEXT_LENGTH}
                  </AppText>
                </View>
                <TextInput
                  value={overlayText}
                  onChangeText={setOverlayText}
                  placeholder="Kısa bir not yaz…"
                  placeholderTextColor={colors.brownSoft}
                  maxLength={MAX_OVERLAY_TEXT_LENGTH}
                  multiline
                  autoFocus
                  style={styles.panelInput}
                />
                <View style={styles.panelActions}>
                  {overlayText.trim() ? (
                    <Pressable onPress={() => setOverlayText('')} style={styles.panelSecondaryBtn}>
                      <AppText variant="caption" style={styles.panelSecondaryText}>Temizle</AppText>
                    </Pressable>
                  ) : null}
                  <Pressable onPress={() => setEditingText(false)} style={styles.panelPrimaryBtn}>
                    <AppText variant="caption" style={styles.panelPrimaryText}>Tamam</AppText>
                  </Pressable>
                </View>
              </View>
            ) : editingPoll ? (
              <ScrollView
                style={styles.pollSheetScroll}
                contentContainerStyle={styles.floatingPanel}
                keyboardShouldPersistTaps="handled"
              >
                <View style={styles.panelHeader}>
                  <AppText variant="caption" style={styles.panelTitle}>Story anketi (2–4 seçenek)</AppText>
                  <Pressable onPress={() => setEditingPoll(false)} hitSlop={8}>
                    <Ionicons name="close" size={18} color={colors.textMuted} />
                  </Pressable>
                </View>

                <TextInput
                  value={pollQuestion}
                  onChangeText={setPollQuestion}
                  placeholder="Örn. Hangi ayakkabıyı seçeyim?"
                  placeholderTextColor={colors.brownSoft}
                  maxLength={MAX_POLL_QUESTION_LENGTH}
                  style={styles.panelSingleInput}
                />

                {pollOptions.map((opt, idx) => (
                  <View key={idx} style={styles.pollOptionRow}>
                    <TextInput
                      value={opt}
                      onChangeText={(v) => handleUpdatePollOption(idx, v)}
                      placeholder={`Seçenek ${idx + 1}`}
                      placeholderTextColor={colors.brownSoft}
                      maxLength={MAX_POLL_OPTION_LENGTH}
                      style={[styles.panelSingleInput, { flex: 1 }]}
                    />
                    {pollOptions.length > MIN_POLL_OPTIONS ? (
                      <Pressable
                        onPress={() => handleRemovePollOption(idx)}
                        style={styles.trashBtn}
                        hitSlop={6}
                      >
                        <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                      </Pressable>
                    ) : null}
                  </View>
                ))}

                {pollOptions.length < MAX_POLL_OPTIONS ? (
                  <Pressable onPress={handleAddPollOption} style={styles.addOptionPill}>
                    <Ionicons name="add" size={15} color={colors.brown} />
                    <AppText variant="caption" style={styles.addOptionText}>Seçenek ekle</AppText>
                  </Pressable>
                ) : null}

                <View style={styles.panelActions}>
                  {includePoll ? (
                    <Pressable onPress={handleRemovePoll} style={styles.panelSecondaryBtn}>
                      <AppText variant="caption" style={styles.panelSecondaryText}>Anketi kaldır</AppText>
                    </Pressable>
                  ) : null}
                  <Pressable onPress={handleSavePollSheet} style={styles.panelPrimaryBtn}>
                    <AppText variant="caption" style={styles.panelPrimaryText}>Anketi ekle</AppText>
                  </Pressable>
                </View>
              </ScrollView>
            ) : (
              <View style={styles.livePreviewStack} pointerEvents="box-none">
                {overlayText.trim() ? (
                  <Pressable onPress={() => setEditingText(true)} style={styles.overlayTextPill}>
                    <AppText variant="body" style={styles.overlayTextValue}>
                      {overlayText.trim()}
                    </AppText>
                  </Pressable>
                ) : null}

                {previewPoll ? (
                  <Pressable onPress={() => setEditingPoll(true)} style={{ width: '100%' }}>
                    <PollWidget result={previewPoll} preview />
                  </Pressable>
                ) : null}
              </View>
            )}
          </View>

          {/* Alt paylaş çubuğu */}
          <SafeAreaView edges={['bottom']} style={styles.publishFooter} pointerEvents="box-none">
            <Pressable
              onPress={handlePublishStory}
              disabled={submitting}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.publishBtn,
                submitting && { opacity: 0.65 },
                pressed && { opacity: 0.88 },
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={colors.black} />
              ) : (
                <Ionicons name="paper-plane-outline" size={18} color={colors.black} />
              )}
              <AppText variant="caption" style={styles.publishBtnText}>
                {submitting ? 'Paylaşılıyor…' : 'Hikayende paylaş'}
              </AppText>
            </Pressable>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </View>
    );
  }

  // ── 2) Kamera izni henüz verilmemişse sade izin ekranı ──
  if (!permission) {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="light-content" />
        <SafeAreaView style={styles.centered}>
          <ActivityIndicator color={colors.cream} />
        </SafeAreaView>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.root} {...swipeCloseResponder.panHandlers}>
        <StatusBar barStyle="light-content" />
        <SafeAreaView style={styles.permissionWrap}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={12}
            style={styles.closeTopLeft}
            accessibilityRole="button"
            accessibilityLabel="Kapat"
          >
            <Ionicons name="close" size={24} color={colors.white} />
          </Pressable>

          <View style={styles.permissionCard}>
            <View style={styles.permissionIcon}>
              <Ionicons name="camera-outline" size={28} color={colors.cream} />
            </View>
            <AppText variant="heading" style={styles.permTitle}>
              Story için kamera izni
            </AppText>
            <AppText variant="caption" style={styles.permDesc}>
              Anında kombin fotoğrafı çekip 24 saatlik story paylaşabilmek için kameraya erişim gerekiyor. İstersen galeriden de seçebilirsin.
            </AppText>
            <View style={styles.permButtons}>
              <Button label="Kameraya izin ver" onPress={requestPermission} />
              <Button label="Galeriden seç" variant="secondary" onPress={handlePickFromGallery} />
            </View>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  // ── 3) Tam ekran canlı kamera vizörü ──
  const flashIcon: keyof typeof Ionicons.glyphMap =
    flash === 'on' ? 'flash' : flash === 'auto' ? 'flash-outline' : 'flash-off-outline';

  return (
    <View style={styles.root} {...swipeCloseResponder.panHandlers}>
      <StatusBar barStyle="light-content" />

      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFill}
        facing={facing}
        flash={flash}
        onCameraReady={() => setCameraReady(true)}
      />

      {/* Üst kontroller: Kapat, Flaş, STORY rozeti */}
      <SafeAreaView edges={['top']} style={styles.topOverlay}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Kamerayı kapat"
          style={({ pressed }) => [styles.circleBtn, pressed && { opacity: 0.72 }]}
        >
          <Ionicons name="close" size={24} color={colors.white} />
        </Pressable>

        <View style={styles.storyModePill}>
          <AppText variant="caption" style={styles.storyModeText}>STORY</AppText>
        </View>

        <Pressable
          onPress={cycleFlash}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Flaş modu"
          style={({ pressed }) => [styles.circleBtn, pressed && { opacity: 0.72 }]}
        >
          <Ionicons name={flashIcon} size={21} color={flash === 'off' ? colors.white : colors.beige} />
        </Pressable>
      </SafeAreaView>

      {/* Alt kontroller: Galeri, Çekim butonu, Ön/Arka kamera */}
      <SafeAreaView edges={['bottom']} style={styles.cameraFooter}>
        <Pressable
          onPress={handlePickFromGallery}
          accessibilityRole="button"
          accessibilityLabel="Galeriden seç"
          style={({ pressed }) => [styles.sideActionBtn, pressed && { opacity: 0.75 }]}
        >
          <Ionicons name="images-outline" size={22} color={colors.white} />
        </Pressable>

        <Pressable
          onPress={handleTakePhoto}
          disabled={!cameraReady || takingPhoto}
          accessibilityRole="button"
          accessibilityLabel="Fotoğraf çek"
          style={({ pressed }) => [
            styles.shutterOuter,
            pressed && { transform: [{ scale: 0.93 }] },
            (!cameraReady || takingPhoto) && { opacity: 0.5 },
          ]}
        >
          <View style={styles.shutterInner} />
        </Pressable>

        <Pressable
          onPress={toggleFacing}
          accessibilityRole="button"
          accessibilityLabel="Kamerayı çevir"
          style={({ pressed }) => [styles.sideActionBtn, pressed && { opacity: 0.75 }]}
        >
          <Ionicons name="camera-reverse-outline" size={24} color={colors.white} />
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.black,
    overflow: 'hidden',
  },
  photoStage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  flex: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topOverlay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  circleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(17, 17, 17, 0.48)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  storyModePill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(17, 17, 17, 0.48)',
  },
  storyModeText: {
    color: colors.white,
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
    letterSpacing: 1.5,
  },
  hintWrap: {
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  hintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(17, 17, 17, 0.52)',
  },
  hintText: {
    color: colors.cream,
    fontSize: 11,
    lineHeight: 15,
  },
  cameraFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl + 8,
    paddingBottom: spacing.lg,
    paddingTop: spacing.md,
  },
  sideActionBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(17, 17, 17, 0.5)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterOuter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  shutterInner: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: colors.cream,
  },
  editorTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  toolPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(17, 17, 17, 0.52)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  toolPillActive: {
    backgroundColor: colors.brown,
    borderColor: colors.brown,
  },
  toolPillText: {
    color: colors.white,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
  },
  previewMiddle: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  livePreviewStack: {
    gap: spacing.md,
    alignItems: 'center',
  },
  overlayTextPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    backgroundColor: 'rgba(17, 17, 17, 0.65)',
  },
  overlayTextValue: {
    color: colors.white,
    textAlign: 'center',
  },
  pollSheetScroll: {
    maxHeight: '78%',
  },
  floatingPanel: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm + 2,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  panelTitle: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 13,
  },
  panelInput: {
    minHeight: 74,
    padding: spacing.sm + 4,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.black,
    textAlignVertical: 'top',
  },
  panelSingleInput: {
    height: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.black,
  },
  pollOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  trashBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.beige,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addOptionPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
  },
  addOptionText: {
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
    fontSize: 12,
  },
  panelActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  panelSecondaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.beige,
  },
  panelSecondaryText: {
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
    fontSize: 13,
  },
  panelPrimaryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
  },
  panelPrimaryText: {
    fontFamily: fonts.bodyMedium,
    color: colors.white,
    fontSize: 13,
  },
  publishFooter: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    paddingTop: spacing.sm,
  },
  publishBtn: {
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  publishBtnText: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    fontSize: 15,
  },
  permissionWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  closeTopLeft: {
    position: 'absolute',
    top: 56,
    left: spacing.lg,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionCard: {
    padding: spacing.xl,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(246, 241, 232, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(246, 241, 232, 0.2)',
    alignItems: 'center',
    gap: spacing.md,
  },
  permissionIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(246, 241, 232, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  permTitle: {
    color: colors.white,
    textAlign: 'center',
  },
  permDesc: {
    color: colors.beige,
    textAlign: 'center',
    lineHeight: 20,
  },
  permButtons: {
    width: '100%',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
