import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '@/components/ui';
import { weatherService } from '@/services/weatherService';
import { colors, fonts, radius, spacing } from '@/theme';
import type { WeatherData } from '@/types/models';
import { describeWeatherCode } from '@/utils/weatherCode';

type Props = {
  refreshKey?: number;
};

type State =
  | { status: 'loading' }
  | { status: 'ready'; data: WeatherData }
  | { status: 'error' };

// Tek satırlık sade hava durumu kartı: "İstanbul | 18°C | Parçalı bulutlu"
// İzin verilmezse İstanbul'un varsayılan konum olduğu açıkça belirtilir.
export function WeatherCard({ refreshKey = 0 }: Props) {
  const [state, setState] = useState<State>({ status: 'loading' });

  const loadWeather = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const data = await weatherService.getCurrentWeather();
      setState({ status: 'ready', data });
    } catch {
      setState({ status: 'error' });
    }
  }, []);

  useEffect(() => {
    loadWeather();
  }, [loadWeather, refreshKey]);

  if (state.status === 'loading') {
    return (
      <View style={styles.card}>
        <ActivityIndicator size="small" color={colors.brown} />
        <AppText variant="caption" muted numberOfLines={1}>
          Hava durumu alınıyor…
        </AppText>
      </View>
    );
  }

  if (state.status === 'error') {
    return (
      <Pressable onPress={loadWeather} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
        <Ionicons name="cloud-offline-outline" size={18} color={colors.textMuted} />
        <AppText variant="caption" muted numberOfLines={1} style={styles.text}>
          Hava durumu alınamadı
        </AppText>
        <Ionicons name="refresh-outline" size={16} color={colors.brown} />
      </Pressable>
    );
  }

  const { data } = state;
  const presentation = describeWeatherCode(data.weatherCode, data.isDay);
  const locationText = data.isDefaultLocation ? `${data.city} (varsayılan)` : data.city;

  return (
    <Pressable
      onPress={loadWeather}
      accessibilityRole="button"
      accessibilityLabel="Hava durumunu yenile"
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <Ionicons name={presentation.icon} size={19} color={colors.brown} />
      <AppText variant="caption" numberOfLines={1} ellipsizeMode="tail" style={styles.text}>
        <AppText variant="caption" style={styles.city}>{locationText}</AppText>
        {'  |  '}
        <AppText variant="caption" style={styles.temp}>{data.temperatureC}°C</AppText>
        {'  |  '}
        <AppText variant="caption" muted>{presentation.label}</AppText>
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    opacity: 0.78,
  },
  text: {
    flex: 1,
    color: colors.brownSoft,
  },
  city: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
  },
  temp: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
  },
});
