import type { WeatherCondition } from '@/types/models';
import type { OutfitPiece, OutfitTemplate, WeatherInput } from '@/types/quiz';

// ─────────────────────────────────────────────────────────────────────────────
// SICAKLIK BANTLARI (TEK KAYNAK SABİTLER)
// ─────────────────────────────────────────────────────────────────────────────
export const TEMPERATURE_BANDS = {
  VERY_COLD_MAX_C: 4, // < 5°C
  COLD_MAX_C: 12, // 5–12°C
  COOL_MAX_C: 18, // 13–18°C
  MILD_MAX_C: 24, // 19–24°C
  HOT_MIN_C: 25, // 25°C+
} as const;

export type TemperatureBand = 'very_cold' | 'cold' | 'cool' | 'mild' | 'hot';

export function getTemperatureBand(temperatureC: number): TemperatureBand {
  if (temperatureC <= TEMPERATURE_BANDS.VERY_COLD_MAX_C) return 'very_cold';
  if (temperatureC <= TEMPERATURE_BANDS.COLD_MAX_C) return 'cold';
  if (temperatureC <= TEMPERATURE_BANDS.COOL_MAX_C) return 'cool';
  if (temperatureC <= TEMPERATURE_BANDS.MILD_MAX_C) return 'mild';
  return 'hot';
}

const CONDITION_LABELS_TR: Record<WeatherCondition, string> = {
  clear: 'açık',
  partly_cloudy: 'parçalı bulutlu',
  cloudy: 'bulutlu',
  rain: 'yağmurlu',
  snow: 'karlı',
  storm: 'fırtınalı',
  fog: 'sisli',
};

export function formatWeatherConditionTr(condition: WeatherCondition): string {
  return CONDITION_LABELS_TR[condition] ?? 'parçalı bulutlu';
}

export function formatWeatherSummary(weather: WeatherInput): string {
  if (weather.source === 'manual') {
    const detail = weather.manualLabel ?? `${weather.temperatureC}°C, ${formatWeatherConditionTr(weather.condition)}`;
    return `Elle seçtiğin hava: ${detail}`;
  }
  const cityLabel =
    weather.source === 'default-location'
      ? `${weather.city ?? 'İstanbul'} (varsayılan konum)`
      : (weather.city ?? 'Konumun');
  return `${cityLabel} ${weather.temperatureC}°C, ${formatWeatherConditionTr(weather.condition)}`;
}

function replaceLayer(pieces: OutfitPiece[], layer: OutfitPiece['layer'], label: string): OutfitPiece[] {
  const exists = pieces.some((p) => p.layer === layer);
  if (!exists) {
    return [...pieces, { layer, label }];
  }
  return pieces.map((p) => (p.layer === layer ? { layer, label } : p));
}

function removeLayer(pieces: OutfitPiece[], layer: OutfitPiece['layer']): OutfitPiece[] {
  return pieces.filter((p) => p.layer !== layer);
}

function appendAccessoryNote(pieces: OutfitPiece[], addition: string): OutfitPiece[] {
  const hasAccessory = pieces.some((p) => p.layer === 'accessory');
  if (!hasAccessory) {
    return [...pieces, { layer: 'accessory', label: addition }];
  }
  return pieces.map((p) => {
    if (p.layer !== 'accessory') return p;
    if (p.label.toLocaleLowerCase('tr-TR').includes(addition.toLocaleLowerCase('tr-TR'))) {
      return p;
    }
    return { ...p, label: `${p.label} + ${addition}` };
  });
}

function stripDelicateSuede(label: string): string {
  return label
    .replace(/süet/gi, 'suya dayanıklı deri')
    .replace(/kanvas/gi, 'su geçirmez deri');
}

export type WeatherAdaptationResult = {
  pieces: OutfitPiece[];
  weatherNote: string;
};

// Seçilen kombin şablonunu güncel sıcaklık, yağış ve gece/gündüz durumuna göre uyarlar.
export function adaptToWeather(template: OutfitTemplate, weather: WeatherInput): WeatherAdaptationResult {
  let pieces: OutfitPiece[] = template.pieces.map((p) => ({ ...p }));
  const band = getTemperatureBand(weather.temperatureC);
  const isWet = weather.condition === 'rain' || weather.condition === 'storm';
  const isSnow = weather.condition === 'snow';
  const isOvercast = weather.condition === 'fog' || weather.condition === 'cloudy';
  const isNight = !weather.isDay;

  const notes: string[] = [];

  // 1. Sıcaklık bandı katmanlama uyarlaması
  switch (band) {
    case 'very_cold': {
      pieces = replaceLayer(pieces, 'outer', 'Kalın dolgulu veya uzun yün kışlık mont');
      pieces = replaceLayer(pieces, 'shoes', 'İçi sıcak tutan kalın tabanlı deri bot');
      pieces = appendAccessoryNote(pieces, 'yün atkı ve bere');
      notes.push('çok soğuk: kalın mont, sıcak bot, atkı ve bereyle katmanla');
      break;
    }
    case 'cold': {
      pieces = replaceLayer(pieces, 'outer', 'Yün palto veya astarlı kalın kaban');
      const currentShoes = pieces.find((p) => p.layer === 'shoes')?.label ?? '';
      if (/sandalet|terlik|babet|bez/i.test(currentShoes)) {
        pieces = replaceLayer(pieces, 'shoes', 'Kapalı deri bot veya kalın çorapla loafer');
      }
      notes.push('soğuk: yün palto ve kapalı ayakkabı gün boyu korur');
      break;
    }
    case 'cool': {
      const hasOuter = pieces.some((p) => p.layer === 'outer');
      if (!hasOuter) {
        pieces = replaceLayer(pieces, 'outer', 'Hafif ceket veya düğmeli triko hırka');
      }
      notes.push('serin: orta kalınlıkta bir ceket veya hırka işini görür');
      break;
    }
    case 'mild': {
      if (!isNight && !isWet) {
        const outerLabel = pieces.find((p) => p.layer === 'outer')?.label ?? '';
        if (/palto|kaban|mont|kalın/i.test(outerLabel)) {
          pieces = replaceLayer(pieces, 'outer', 'Gerektiğinde çıkarılabilir ince ceket veya hafif hırka');
        }
      }
      notes.push('ılık: hafif, gün içi çıkarılabilir katman ideal');
      break;
    }
    case 'hot': {
      // Sıcakta ağır dış katmanı kaldır (yağmur yoksa) ve nefes alan dokuya geçir.
      if (!isWet) {
        pieces = removeLayer(pieces, 'outer');
      }
      pieces = pieces.map((p) => {
        if (p.layer === 'top') {
          return {
            ...p,
            label: p.label
              .replace(/boğazlı triko|kalın kazak|sweatshirt|kazak/gi, 'nefes alan keten/pamuklu üst')
              .replace(/triko/gi, 'ince pamuklu üst'),
          };
        }
        if (p.layer === 'shoes' && /bot|çizme/i.test(p.label)) {
          return { ...p, label: 'Hafif deri sandalet veya nefes alan ince sneaker' };
        }
        return p;
      });
      notes.push('sıcak: dış katmanı çıkarıp nefes alan hafif parçalara odaklan');
      break;
    }
  }

  // 2. Yağmur / fırtına uyarlaması (hassas süet çıkarılır, su itici parçalar + şemsiye eklenir)
  if (isWet) {
    pieces = pieces.map((p) => ({ ...p, label: stripDelicateSuede(p.label) }));
    const outerPrefix = band === 'very_cold' || band === 'cold' ? 'Su itici astarlı kalın kaban veya yağmurluk' : 'Su itici trençkot veya hafif yağmurluk';
    pieces = replaceLayer(pieces, 'outer', outerPrefix);
    pieces = replaceLayer(pieces, 'shoes', 'Su geçirmez deri bot veya kapalı yağmur ayakkabısı');
    pieces = appendAccessoryNote(pieces, 'katlanabilir şemsiye');
    notes.push('yağış için süet yerine su geçirmez ayakkabı, su itici dış katman ve şemsiye ekledik');
  }

  // 3. Kar uyarlaması
  if (isSnow) {
    pieces = pieces.map((p) => ({ ...p, label: stripDelicateSuede(p.label) }));
    pieces = replaceLayer(pieces, 'shoes', 'Kaymaz tırtıklı tabanlı su geçirmez kışlık bot');
    pieces = appendAccessoryNote(pieces, 'sıcak eldiven ve atkı');
    notes.push('karlı zeminde kaymaz tabanlı bot şart');
  }

  // 4. Sisli / kapalı hava notu
  if (isOvercast && !isWet && !isSnow) {
    notes.push('kapalı havada açık krem/bej bir detay veya temiz bir renk vurgusu kombini ferahlatır');
  }

  // 5. Gece (akşam) ek katman notu
  if (isNight && (band === 'mild' || band === 'cool')) {
    notes.push('akşam serinliği için yanına hafif bir ek katman alabilirsin');
  }

  const header =
    weather.source === 'manual'
      ? `Elle seçtiğin hava (${weather.manualLabel ?? `${weather.temperatureC}°C`})`
      : `${weather.temperatureC}°C ve ${formatWeatherConditionTr(weather.condition)}`;

  const weatherNote = `${header}: ${notes.join('; ')}.`;

  return { pieces, weatherNote };
}
