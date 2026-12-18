import { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/theme';
import type { WeatherCondition } from '@/types/models';

type IconName = ComponentProps<typeof Ionicons>['name'];

function pickWeatherIcon(condition: WeatherCondition, isDay: boolean): IconName {
  switch (condition) {
    case 'rain':
    case 'storm':
      return 'rainy-outline';
    case 'snow':
      return 'snow-outline';
    case 'cloudy':
    case 'fog':
      return 'cloud-outline';
    case 'clear':
      return isDay ? 'sunny-outline' : 'moon-outline';
    default:
      return isDay ? 'partly-sunny-outline' : 'cloudy-night-outline';
  }
}

type Props = {
  note: string;
  condition: WeatherCondition;
  isDay: boolean;
};

// Kombin kartında hava durumuna göre yapılan katmanlama/ayakkabı uyarlamasını vurgular.
export function WeatherNote({ note, condition, isDay }: Props) {
  return (
    <View style={styles.box}>
      <Ionicons
        name={pickWeatherIcon(condition, isDay)}
        size={16}
        color={colors.brown}
        style={{ marginTop: 1 }}
      />
      <AppText variant="caption" style={styles.text}>
        {note}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: 10,
    borderRadius: radius.md,
    backgroundColor: colors.beige,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.beigeDeep,
  },
  text: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 18,
    color: colors.black,
  },
});
