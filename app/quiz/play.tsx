import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { ProgressBar, QuestionCard } from '@/components/quiz';
import { AppText } from '@/components/ui';
import {
  buildManualWeatherInput,
  formatWeatherSummary,
  MANUAL_TEMP_PRESETS,
  QUIZ_QUESTIONS,
} from '@/services/quiz';
import { weatherService } from '@/services/weatherService';
import { useQuizStore } from '@/store/quizStore';
import { colors, fonts, radius, spacing } from '@/theme';
import type { ManualTempPreset, QuizAnswers, WeatherInput } from '@/types/quiz';

const TOTAL_STEPS = QUIZ_QUESTIONS.length;
const MIN_PREPARE_MS = 950;

type WeatherLoadState =
  | { status: 'loading' }
  | { status: 'ready'; data: WeatherInput }
  | { status: 'error' };

export default function QuizPlayScreen() {
  const generateAndSaveResult = useQuizStore((s) => s.generateAndSaveResult);

  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Partial<QuizAnswers>>({});
  const [preparing, setPreparing] = useState(false);

  // Otomatik hava durumu (soru olarak sorulmaz; alınamazsa veya istenirse elle seçilir)
  const [weatherState, setWeatherState] = useState<WeatherLoadState>({ status: 'loading' });
  const [useManualWeather, setUseManualWeather] = useState(false);
  const [manualTemp, setManualTemp] = useState<ManualTempPreset>('cool');
  const [manualRainy, setManualRainy] = useState(false);

  const transitionAnim = useRef(new Animated.Value(1)).current;
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    weatherService
      .getCurrentWeather()
      .then((data) => {
        if (!active) return;
        const resolved: WeatherInput = {
          city: data.city,
          temperatureC: data.temperatureC,
          condition: data.condition,
          isDay: data.isDay,
          source: data.isDefaultLocation ? 'default-location' : 'live',
        };
        setWeatherState({ status: 'ready', data: resolved });
      })
      .catch(() => {
        if (!active) return;
        setWeatherState({ status: 'error' });
        setUseManualWeather(true);
      });

    return () => {
      active = false;
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    };
  }, []);

  const animateQuestionChange = useCallback(
    (nextIndex: number) => {
      transitionAnim.setValue(0);
      setStepIndex(nextIndex);
      Animated.timing(transitionAnim, {
        toValue: 1,
        duration: 210,
        useNativeDriver: true,
      }).start();
    },
    [transitionAnim],
  );

  const exitToHome = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  }, []);

  const handleRequestClose = useCallback(() => {
    if (preparing) return;
    const answeredCount = Object.keys(answers).length;
    if (answeredCount === 0) {
      exitToHome();
      return;
    }

    Alert.alert(
      'Testten çıkılsın mı?',
      'Verdiğin yanıtlar kaydedilmeyecek. Yine de çıkmak istiyor musun?',
      [
        { text: 'Teste devam et', style: 'cancel' },
        { text: 'Çık', style: 'destructive', onPress: exitToHome },
      ],
    );
  }, [answers, preparing, exitToHome]);

  const handleBack = useCallback(() => {
    if (preparing) return;
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (stepIndex > 0) {
      animateQuestionChange(stepIndex - 1);
    } else {
      handleRequestClose();
    }
  }, [stepIndex, preparing, animateQuestionChange, handleRequestClose]);

  const resolveEffectiveWeather = useCallback((): WeatherInput => {
    if (!useManualWeather && weatherState.status === 'ready') {
      return weatherState.data;
    }
    return buildManualWeatherInput(manualTemp, manualRainy);
  }, [useManualWeather, weatherState, manualTemp, manualRainy]);

  const finishQuiz = useCallback(
    async (finalAnswers: QuizAnswers) => {
      setPreparing(true);
      const effectiveWeather = resolveEffectiveWeather();
      const startedAt = Date.now();

      try {
        await generateAndSaveResult(finalAnswers, effectiveWeather);
        const elapsed = Date.now() - startedAt;
        if (elapsed < MIN_PREPARE_MS) {
          await new Promise((resolve) => setTimeout(resolve, MIN_PREPARE_MS - elapsed));
        }
        router.replace('/quiz/result');
      } catch {
        setPreparing(false);
        Alert.alert(
          'Kombinler hazırlanamadı',
          'Beklenmedik bir sorun oluştu. Son seçeneğe tekrar dokunabilirsin.',
        );
      }
    },
    [generateAndSaveResult, resolveEffectiveWeather],
  );

  const currentQuestion = QUIZ_QUESTIONS[stepIndex];
  const selectedValue = answers[currentQuestion.id];

  const handleSelectOption = (value: string) => {
    if (preparing) return;
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }

    const updatedAnswers: Partial<QuizAnswers> = {
      ...answers,
      [currentQuestion.id]: value,
    };
    setAnswers(updatedAnswers);

    advanceTimerRef.current = setTimeout(() => {
      advanceTimerRef.current = null;
      if (stepIndex < TOTAL_STEPS - 1) {
        animateQuestionChange(stepIndex + 1);
      } else {
        finishQuiz(updatedAnswers as QuizAnswers);
      }
    }, 170);
  };

  if (preparing) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
        <View style={styles.preparingContainer}>
          <View style={styles.preparingIconWrap}>
            <Ionicons name="sparkles-outline" size={28} color={colors.brown} />
          </View>
          <AppText variant="title" style={styles.preparingTitle}>
            Kombinlerin hazırlanıyor...
          </AppText>
          <AppText variant="caption" muted style={styles.preparingSub}>
            Ruh haline, planına ve hava durumuna göre en uyumlu 3 kombini seçiyoruz.
          </AppText>
          <ActivityIndicator color={colors.brown} style={{ marginTop: spacing.sm }} />
        </View>
      </SafeAreaView>
    );
  }

  const effectiveWeatherPreview = resolveEffectiveWeather();

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      {/* Üst çubuk: Geri + Başlık + Kapat */}
      <View style={styles.topBar}>
        <Pressable
          onPress={handleBack}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={stepIndex > 0 ? 'Önceki soruya dön' : 'Ana sayfaya dön'}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.65 }]}
        >
          <Ionicons name="arrow-back" size={21} color={colors.black} />
        </Pressable>

        <AppText variant="caption" style={styles.topTitle}>
          KOMBİN TESTİ
        </AppText>

        <Pressable
          onPress={handleRequestClose}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Testi kapat"
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.65 }]}
        >
          <Ionicons name="close" size={22} color={colors.black} />
        </Pressable>
      </View>

      {/* İlerleme çubuğu */}
      <View style={styles.progressWrap}>
        <ProgressBar currentStep={stepIndex + 1} totalSteps={TOTAL_STEPS} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* İlk soruda otomatik hava durumu satırı (veya alınamazsa/istenirse elle seçim) */}
        {stepIndex === 0 ? (
          <View style={styles.weatherSection}>
            {weatherState.status === 'loading' && !useManualWeather ? (
              <View style={styles.weatherStrip}>
                <ActivityIndicator size="small" color={colors.brown} />
                <AppText variant="caption" muted style={styles.weatherStripText}>
                  Bugünün havası alınıyor…
                </AppText>
                <Pressable
                  onPress={() => setUseManualWeather(true)}
                  hitSlop={6}
                  accessibilityRole="button"
                >
                  <AppText variant="caption" style={styles.weatherToggleLink}>
                    Elle seç
                  </AppText>
                </Pressable>
              </View>
            ) : !useManualWeather && weatherState.status === 'ready' ? (
              <View style={styles.weatherStrip}>
                <Ionicons name="partly-sunny-outline" size={16} color={colors.brown} />
                <AppText variant="caption" style={styles.weatherStripText} numberOfLines={2}>
                  Bugünün havası: {formatWeatherSummary(weatherState.data)}
                </AppText>
                <Pressable
                  onPress={() => setUseManualWeather(true)}
                  hitSlop={6}
                  accessibilityRole="button"
                >
                  <AppText variant="caption" style={styles.weatherToggleLink}>
                    Değiştir
                  </AppText>
                </Pressable>
              </View>
            ) : (
              <View style={styles.manualWeatherCard}>
                <View style={styles.manualHeaderRow}>
                  <Ionicons name="cloud-outline" size={15} color={colors.brown} />
                  <AppText variant="caption" style={styles.manualHeaderTitle}>
                    {weatherState.status === 'error'
                      ? 'Hava durumu alınamadı · Elle seç'
                      : 'Elle hava durumu seçimi'}
                  </AppText>
                  {weatherState.status === 'ready' ? (
                    <Pressable
                      onPress={() => setUseManualWeather(false)}
                      hitSlop={6}
                      accessibilityRole="button"
                    >
                      <AppText variant="caption" style={styles.weatherToggleLink}>
                        Canlıya dön
                      </AppText>
                    </Pressable>
                  ) : null}
                </View>

                <View style={styles.manualChipRow}>
                  {MANUAL_TEMP_PRESETS.map((preset) => {
                    const active = manualTemp === preset.id;
                    return (
                      <Pressable
                        key={preset.id}
                        onPress={() => setManualTemp(preset.id)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        style={({ pressed }) => [
                          styles.manualChip,
                          active && styles.manualChipActive,
                          pressed && { opacity: 0.78 },
                        ]}
                      >
                        <AppText
                          variant="caption"
                          style={[styles.manualChipText, active && styles.manualChipTextActive]}
                        >
                          {preset.label}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>

                <View style={styles.rainRow}>
                  <AppText variant="caption" muted>
                    Yağmurlu mu?
                  </AppText>
                  <View style={styles.rainToggleGroup}>
                    <Pressable
                      onPress={() => setManualRainy(false)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: !manualRainy }}
                      style={[styles.rainPill, !manualRainy && styles.rainPillActive]}
                    >
                      <AppText
                        variant="caption"
                        style={[styles.rainPillText, !manualRainy && styles.rainPillTextActive]}
                      >
                        Hayır
                      </AppText>
                    </Pressable>
                    <Pressable
                      onPress={() => setManualRainy(true)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: manualRainy }}
                      style={[styles.rainPill, manualRainy && styles.rainPillActive]}
                    >
                      <AppText
                        variant="caption"
                        style={[styles.rainPillText, manualRainy && styles.rainPillTextActive]}
                      >
                        Evet
                      </AppText>
                    </Pressable>
                  </View>
                </View>

                <AppText variant="caption" muted style={styles.manualFootnote}>
                  Seçimin: {formatWeatherSummary(effectiveWeatherPreview)}
                </AppText>
              </View>
            )}
          </View>
        ) : null}

        {/* Animasyonlu soru alanı */}
        <Animated.View
          style={[
            styles.questionBlock,
            {
              opacity: transitionAnim,
              transform: [
                {
                  translateX: transitionAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [14, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.questionHeader}>
            <AppText variant="display" style={styles.questionTitle}>
              {currentQuestion.title}
            </AppText>
            <AppText variant="caption" muted style={styles.questionSubtitle}>
              {currentQuestion.subtitle}
            </AppText>
          </View>

          <View style={styles.optionsStack} accessibilityRole="radiogroup">
            {currentQuestion.options.map((opt) => (
              <QuestionCard
                key={opt.value}
                label={opt.label}
                hint={opt.hint}
                selected={selectedValue === opt.value}
                onPress={() => handleSelectOption(opt.value)}
              />
            ))}
          </View>
        </Animated.View>
      </ScrollView>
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
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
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
  progressWrap: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  weatherSection: {
    marginBottom: -spacing.xs,
  },
  weatherStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  weatherStripText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    color: colors.black,
  },
  weatherToggleLink: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.brown,
  },
  manualWeatherCard: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
    gap: spacing.sm + 2,
  },
  manualHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  manualHeaderTitle: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.black,
  },
  manualChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  manualChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.border,
  },
  manualChipActive: {
    backgroundColor: colors.black,
    borderColor: colors.black,
  },
  manualChipText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.black,
  },
  manualChipTextActive: {
    color: colors.white,
  },
  rainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  rainToggleGroup: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  rainPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rainPillActive: {
    backgroundColor: colors.brown,
    borderColor: colors.brown,
  },
  rainPillText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    color: colors.black,
  },
  rainPillTextActive: {
    color: colors.white,
  },
  manualFootnote: {
    fontSize: 11,
    lineHeight: 15,
  },
  questionBlock: {
    gap: spacing.lg,
  },
  questionHeader: {
    gap: spacing.xs + 2,
  },
  questionTitle: {
    fontSize: 30,
    lineHeight: 36,
  },
  questionSubtitle: {
    fontSize: 13,
    lineHeight: 19,
  },
  optionsStack: {
    gap: spacing.sm + 2,
  },
  preparingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  preparingIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  preparingTitle: {
    textAlign: 'center',
    fontSize: 26,
  },
  preparingSub: {
    textAlign: 'center',
    maxWidth: 280,
    lineHeight: 20,
  },
});
