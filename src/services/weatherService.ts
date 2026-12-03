import * as Location from 'expo-location';
import type { WeatherData } from '@/types/models';
import { describeWeatherCode } from '@/utils/weatherCode';

// ─────────────────────────────────────────────────────────────────────────────
// HAVA DURUMU SERVİSİ (Open-Meteo — API anahtarı gerektirmez).
// Konum izni verilirse cihazın gerçek konumunu ve şehir adını kullanır;
// izin reddedilirse veya konum alınamazsa İstanbul varsayılanına düşer.
// ─────────────────────────────────────────────────────────────────────────────
const DEFAULT_LOCATION = {
  city: 'İstanbul',
  latitude: 41.0082,
  longitude: 28.9784,
} as const;

type ResolvedLocation = {
  city: string;
  latitude: number;
  longitude: number;
  isDefaultLocation: boolean;
};

type OpenMeteoResponse = {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
    is_day?: number;
  };
};

async function resolveLocation(): Promise<ResolvedLocation> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return { ...DEFAULT_LOCATION, isDefaultLocation: true };
    }

    let position = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 });
    if (!position) {
      position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    }

    const { latitude, longitude } = position.coords;
    let city = 'Konumun';

    try {
      const places = await Location.reverseGeocodeAsync({ latitude, longitude });
      const place = places[0];
      const resolvedName = place?.city || place?.subregion || place?.region;
      if (resolvedName) city = resolvedName;
    } catch {
      // Reverse geocode başarısız olsa da koordinatla gerçek hava durumu çekilebilir.
    }

    return { city, latitude, longitude, isDefaultLocation: false };
  } catch {
    return { ...DEFAULT_LOCATION, isDefaultLocation: true };
  }
}

export interface WeatherService {
  getCurrentWeather(): Promise<WeatherData>;
}

export const weatherService: WeatherService = {
  async getCurrentWeather() {
    const location = await resolveLocation();

    const params = new URLSearchParams({
      latitude: String(location.latitude),
      longitude: String(location.longitude),
      current: 'temperature_2m,weather_code,is_day',
      timezone: 'auto',
    });

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`, {
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Open-Meteo HTTP ${response.status}`);
      }

      const data = (await response.json()) as OpenMeteoResponse;
      const temp = data.current?.temperature_2m;
      const weatherCode = data.current?.weather_code;
      const isDay = data.current?.is_day !== 0;

      if (typeof temp !== 'number' || typeof weatherCode !== 'number') {
        throw new Error('Eksik hava durumu verisi');
      }

      const presentation = describeWeatherCode(weatherCode, isDay);

      return {
        city: location.city,
        temperatureC: Math.round(temp),
        weatherCode,
        condition: presentation.condition,
        isDay,
        isDefaultLocation: location.isDefaultLocation,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  },
};
