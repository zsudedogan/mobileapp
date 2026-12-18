import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';

type Props = {
  currentStep: number; // 1-indexed
  totalSteps: number;
};

// 5 soruluk test ilerlemesini React Native'in kendi Animated API'si ile yumuşak gösterir.
export function ProgressBar({ currentStep, totalSteps }: Props) {
  const progress = Math.max(0, Math.min(1, currentStep / Math.max(1, totalSteps)));
  const anim = useRef(new Animated.Value(progress)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: progress,
      duration: 240,
      useNativeDriver: false,
    }).start();
  }, [progress, anim]);

  const widthInterpolated = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: totalSteps, now: currentStep }}
      accessibilityLabel={`Soru ${currentStep} / ${totalSteps}`}
    >
      <View style={styles.track}>
        <Animated.View style={[styles.fill, { width: widthInterpolated }]} />
      </View>
      <AppText variant="caption" muted style={styles.counter}>
        {currentStep} / {totalSteps}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  track: {
    flex: 1,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.beigeDeep,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.black,
  },
  counter: {
    fontFamily: fonts.bodyMedium,
    fontSize: 12,
    minWidth: 32,
    textAlign: 'right',
  },
});
