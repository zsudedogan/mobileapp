import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import type { WeatherCondition } from '@/types/models';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type WeatherPresentation = {
  condition: WeatherCondition;
  label: string;
  icon: IconName;
};

// Open-Meteo WMO hava durum kodlarını yapılandırılmış koşul enum'una,
// Türkçe açıklamaya ve gündüz/gece uyumlu Ionicons ikonuna çevirir.
export function describeWeatherCode(code: number, isDay: boolean): WeatherPresentation {
  if (code === 0) {
    return {
      condition: 'clear',
      label: isDay ? 'Açık' : 'Açık gece',
      icon: isDay ? 'sunny-outline' : 'moon-outline',
    };
  }

  if (code === 1 || code === 2) {
    return {
      condition: 'partly_cloudy',
      label: 'Parçalı bulutlu',
      icon: isDay ? 'partly-sunny-outline' : 'cloudy-night-outline',
    };
  }

  if (code === 3) {
    return {
      condition: 'cloudy',
      label: 'Bulutlu',
      icon: 'cloud-outline',
    };
  }

  if (code === 45 || code === 48) {
    return {
      condition: 'fog',
      label: 'Sisli',
      icon: 'cloud-outline',
    };
  }

  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return {
      condition: 'rain',
      label: code <= 57 ? 'Çiseleyen yağmur' : 'Yağmurlu',
      icon: 'rainy-outline',
    };
  }

  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return {
      condition: 'snow',
      label: 'Kar yağışlı',
      icon: 'snow-outline',
    };
  }

  if (code >= 95 && code <= 99) {
    return {
      condition: 'storm',
      label: 'Fırtınalı',
      icon: 'thunderstorm-outline',
    };
  }

  return {
    condition: 'cloudy',
    label: 'Bulutlu',
    icon: 'cloud-outline',
  };
}
