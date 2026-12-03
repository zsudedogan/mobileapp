import type { StylistProvider, StylistReply, StylistRequest } from '@/services/ai/stylistService';
import type { WeatherData } from '@/types/models';
import { describeWeatherCode } from '@/utils/weatherCode';

// ─────────────────────────────────────────────────────────────────────────────
// DEMO STİLİST (KURAL TABANLI — YAPAY ZEKÂ DEĞİLDİR)
// Yanıtlar Türkçe sözlükler, renk uyum tablosu ve sıcaklık aralıklarına
// dayalı hazır kurallarla üretilir. Hava durumu sorularında Adım 3'teki
// weatherService'in gerçek verisini kullanır.
// ─────────────────────────────────────────────────────────────────────────────

type ColorKey =
  | 'yeşil'
  | 'siyah'
  | 'beyaz'
  | 'krem'
  | 'bej'
  | 'kahverengi'
  | 'mavi'
  | 'lacivert'
  | 'gri'
  | 'kırmızı'
  | 'bordo'
  | 'pembe'
  | 'sarı'
  | 'mor';

const COLOR_PATTERNS: Record<ColorKey, string[]> = {
  yeşil: ['yeşil', 'yesil', 'zeytin', 'haki', 'zümrüt', 'zumrut'],
  siyah: ['siyah'],
  beyaz: ['beyaz'],
  krem: ['krem', 'ekru'],
  bej: ['bej', 'devetüyü', 'devetuyu', 'camel', 'kum'],
  kahverengi: ['kahverengi', 'kahve', 'taba', 'çikolata', 'cikolata'],
  mavi: ['mavi', 'kot', 'denim'],
  lacivert: ['lacivert'],
  gri: ['gri', 'füme', 'fume', 'antrasit'],
  kırmızı: ['kırmızı', 'kirmizi'],
  bordo: ['bordo'],
  pembe: ['pembe', 'pudra'],
  sarı: ['sarı', 'sari', 'hardal'],
  mor: ['mor', 'lila'],
};

const NEUTRAL_COLORS = new Set<ColorKey>(['siyah', 'beyaz', 'krem', 'bej', 'kahverengi', 'gri', 'lacivert']);
const EARTH_TONES = new Set<ColorKey>(['bej', 'krem', 'kahverengi', 'yeşil', 'sarı']);

type ItemKey = 'çanta' | 'kazak' | 'gömlek' | 'pantolon' | 'ceket' | 'palto' | 'etek' | 'elbise';

const ITEM_PATTERNS: Record<ItemKey, string[]> = {
  çanta: ['çanta', 'canta', 'clutch', 'tote'],
  kazak: ['kazak', 'kazağ', 'kazag', 'triko', 'hırka', 'hirka', 'sweatshirt'],
  gömlek: ['gömlek', 'gomlek', 'gömleğ', 'gomleg', 'bluz', 'tişört', 'tisort'],
  pantolon: ['pantolon', 'jean', 'kot'],
  ceket: ['ceket', 'blazer', 'trençkot', 'trenckot'],
  palto: ['palto', 'kaban', 'mont'],
  etek: ['etek', 'eteğ', 'eteg'],
  elbise: ['elbise'],
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function normalize(text: string): string {
  return text.toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim();
}

function detectColors(norm: string): ColorKey[] {
  const found: ColorKey[] = [];
  for (const [color, patterns] of Object.entries(COLOR_PATTERNS) as [ColorKey, string[]][]) {
    if (patterns.some((p) => norm.includes(p))) found.push(color);
  }
  return found;
}

function detectItems(norm: string): ItemKey[] {
  const found: ItemKey[] = [];
  for (const [item, patterns] of Object.entries(ITEM_PATTERNS) as [ItemKey, string[]][]) {
    if (patterns.some((p) => norm.includes(p))) found.push(item);
  }
  return found;
}

export function needsWeatherContext(question: string): boolean {
  const norm = normalize(question);
  return [
    'hava',
    'bugün',
    'bugun',
    'sıcaklık',
    'sicaklik',
    'yağmur',
    'yagmur',
    'soğuk',
    'soguk',
    'serin',
    'sıcak',
    'sicak',
    'derece',
    'dışarı',
    'disari',
  ].some((k) => norm.includes(k));
}

function buildWeatherReply(weather: WeatherData | null | undefined, weatherError?: boolean): StylistReply {
  if (!weather || weatherError) {
    return {
      source: 'demo',
      text: 'Şu an güncel hava durumunu alamadım, bu yüzden havaya göre ezbere öneri vermek istemiyorum. İnternet bağlantını kontrol edip birazdan tekrar sorabilirsin.',
      suggestions: [
        'Bu yeşil çantayı nasıl kombinleyebilirim?',
        'Bu kombine hangi ayakkabı gider?',
      ],
    };
  }

  const presentation = describeWeatherCode(weather.weatherCode, weather.isDay);
  const locationNote = weather.isDefaultLocation
    ? `${weather.city} (konum izni olmadığı için varsayılan şehir)`
    : weather.city;

  let outfitAdvice = '';
  if (weather.temperatureC <= 8) {
    outfitAdvice =
      '• Kalın yün palto veya uzun kaban\n' +
      '• İçine yumuşak boğazlı triko kazak ve düz kesim yün pantolon\n' +
      '• Deri bot ve sıcak tonlarda bir kaşmir atkı';
  } else if (weather.temperatureC <= 15) {
    outfitAdvice =
      '• Trençkot ya da astarlı oversize blazer\n' +
      '• İnce triko veya pamuklu gömlek ile rahat kesim pantolon / jean\n' +
      '• Süet loafer veya bilekte deri bot';
  } else if (weather.temperatureC <= 22) {
    outfitAdvice =
      '• Hafif bir keten/pamuk ceket veya ince hırka (gün içi çıkarılabilir katman)\n' +
      '• Basic tişört ya da ince gömlek ile açık tonlarda pantolon / midi etek\n' +
      '• Minimal sneaker veya loafer';
  } else {
    outfitAdvice =
      '• Nefes alan keten gömlek, pamuklu elbise veya ince askılı üst\n' +
      '• Bol kesim keten/ekru pantolon ya da uçuşan midi etek\n' +
      '• Sade deri sandalet veya hafif bez ayakkabı';
  }

  const rainOrSnowNote =
    weather.condition === 'rain' || weather.condition === 'storm'
      ? '\n\nYağış görünüyor: süet yerine suya dayanıklı deri ayakkabı ve şemsiye/kapüşonlu trençkot tercih etmen iyi olur.'
      : weather.condition === 'snow'
        ? '\n\nKar yağışı görünüyor: kaymaz tabanlı kalın bot ve katmanlı yün parçalar seçebilirsin.'
        : '';

  return {
    source: 'demo',
    text: `${locationNote} için şu an hava ${weather.temperatureC}°C ve ${presentation.label.toLocaleLowerCase('tr-TR')}.\n\nBu hava için öne çıkan öneriler:\n${outfitAdvice}${rainOrSnowNote}`,
    suggestions: [
      'Bu kombine hangi ayakkabı gider?',
      'Bu kombine hangi aksesuarları eklemeliyim?',
    ],
  };
}

function buildColorHarmonyReply(colors: ColorKey[]): StylistReply {
  if (colors.length >= 2) {
    const [c1, c2] = colors;
    let verdict = '';

    if (NEUTRAL_COLORS.has(c1) && NEUTRAL_COLORS.has(c2)) {
      verdict = `${c1} ve ${c2} ikisi de nötr/zamansız tonlar — son derece uyumlu ve zahmetsiz durur. Monoton olmaması için bir parçada farklı bir doku (süet, yün, keten veya deri) kullanabilirsin.`;
    } else if (NEUTRAL_COLORS.has(c1) || NEUTRAL_COLORS.has(c2)) {
      const neutral = NEUTRAL_COLORS.has(c1) ? c1 : c2;
      const accent = neutral === c1 ? c2 : c1;
      verdict = `${neutral} güçlü bir nötr temel oluşturur, ${accent} ise kombine karakter katar. Çok dengeli bir eşleşme — aksesuarları ${neutral} tonlarında tutarsan ${accent} daha temiz öne çıkar.`;
    } else if (EARTH_TONES.has(c1) && EARTH_TONES.has(c2)) {
      verdict = `${c1} ve ${c2} sıcak toprak ailesinde buluştuğu için yumuşak ve editoryal bir uyum yakalar. Aralarına ekru veya krem bir temel parça eklersen geçiş daha da ferah görünür.`;
    } else {
      verdict = `${c1} ve ${c2} belirgin kontrast oluşturan iki renk. Birini ana parça, diğerini küçük bir vurgu (çanta, ayakkabı veya şal) olarak kullanır ve krem/siyah gibi bir nötrle dengelersen çok daha modern durur.`;
    }

    return {
      source: 'demo',
      text: verdict,
      suggestions: [
        'Bu kombine hangi aksesuarları eklemeliyim?',
        'Bu kombine hangi ayakkabı gider?',
      ],
    };
  }

  return {
    source: 'demo',
    text:
      'Renk uyumunda üç basit kural her zaman işini kolaylaştırır:\n' +
      '• Nötr temel + tek vurgu: Krem, bej, siyah veya gri tabanın yanına tek bir canlı renk (ör. zeytin yeşili çanta) ekle.\n' +
      '• Ton-ton geçiş: Krem, açık bej ve acı kahveyi aynı kombinde buluşturmak zahmetsizce şık durur.\n' +
      '• Sıcak/soğuk dengesi: Lacivertle sıcak kahve ya da griyle krem çok dengeli görünür.\n\n' +
      'Düşündüğün iki rengi yazarsan (ör. "Yeşil ve bej uyumlu mu?") birlikte değerlendirelim.',
    suggestions: [
      'Yeşil ve bej birbiriyle uyumlu mu?',
      'Lacivert ve kahverengi uyumlu mu?',
    ],
  };
}

function buildShoesReply(colors: ColorKey[], items: ItemKey[]): StylistReply {
  const hasDressOrSkirt = items.includes('elbise') || items.includes('etek');
  const colorHint = colors[0] ? `${colors[0]} tonlarını dengelemek için ` : '';

  const text = hasDressOrSkirt
    ? `${colorHint}etek veya elbise kombininde ortama göre şu üç seçenek çok iyi çalışır:\n` +
      '• Günlük ve rahat: Sade beyaz/ekru minimalist sneaker veya yumuşak deri babet\n' +
      '• Smart-casual: Süet loafer (ince çorapla mevsim geçişinde çok şık durur)\n' +
      '• Akşam / şık: İnce topuklu sivri burun slingback veya bilekte dar deri bot'
    : `${colorHint}kombini tamamlamak için ortama göre şu ayakkabıları düşünebilirsin:\n` +
      '• Günlük şehir temposu: Ekru veya açık bej minimalist sneaker\n' +
      '• Ofis / sade şıklık: Siyah ya da acı kahve süet loafer\n' +
      '• Serin hava / akşam: Bilekte temiz kesim siyah veya koyu kahve deri bot';

  return {
    source: 'demo',
    text,
    suggestions: [
      'Bu kombine hangi aksesuarları eklemeliyim?',
      'Bugünkü hava durumuna göre nasıl giyinmeliyim?',
    ],
  };
}

function buildAccessoriesReply(colors: ColorKey[]): StylistReply {
  const warmTone = colors.some((c) => ['bej', 'krem', 'kahverengi', 'yeşil', 'sarı', 'bordo'].includes(c));
  const metalAdvice = warmTone
    ? 'Sıcak tonlarda mat altın takılar (küçük halka küpe + ince bilezik) çok yumuşak bütünleşir.'
    : 'Sade altın veya gümüş tek bir metal tonu seçip tüm takılarda aynı tonda kalmak temiz bir görünüm verir.';

  return {
    source: 'demo',
    text:
      'Kombini boğmadan tamamlayacak 3 sade aksesuar önerisi:\n' +
      `• Takı: ${metalAdvice}\n` +
      '• Kemer: Pantolon veya blazer üzerinde ince deri bir kemer silüeti anında toparlar.\n' +
      '• Çanta / dokunuş: Yapılı, logosuz küçük bir deri çanta ve serin havada omuza atılan ince bir triko veya ipek fular kombini zenginleştirir.',
    suggestions: [
      'Bu kombine hangi ayakkabı gider?',
      'Bu renkler birbiriyle uyumlu mu?',
    ],
  };
}

function buildItemPairingReply(colors: ColorKey[], items: ItemKey[]): StylistReply {
  const color = colors[0];
  const item = items[0];

  if (item === 'çanta') {
    const bagLabel = color ? `${color} çantanı` : 'bu çantayı';
    const isGreen = color === 'yeşil';
    return {
      source: 'demo',
      text: isGreen
        ? `${bagLabel} öne çıkarmak için 3 dengeli kombin fikri:\n` +
          '1. Krem triko kazak + açık bej pilili pantolon + acı kahve loafer (sıcak ve editoryal)\n' +
          '2. Beyaz pamuklu gömlek + düz kesim siyah pantolon + siyah trençkot (keskin ve modern)\n' +
          '3. Açık mavi düz jean + oversize ekru hırka + beyaz sneaker (zahmetsiz günlük stil)'
        : `${bagLabel} dengeli göstermek için 3 kombin fikri:\n` +
          '1. Krem gömlek + bej veya siyah yüksek bel pantolon + sade loafer\n' +
          '2. Tek renk (monokrom) triko elbise + oversize blazer ceket\n' +
          '3. Düz kesim mavi jean + basic beyaz tişört + yapılı trençkot',
      suggestions: [
        'Bu kombine hangi ayakkabı gider?',
        'Bu kombine hangi aksesuarları eklemeliyim?',
      ],
    };
  }

  if (item === 'kazak') {
    const sweaterLabel = color ? `${color} kazağının` : 'bu kazağın';
    return {
      source: 'demo',
      text:
        `${sweaterLabel} altına silüeti dengeleyecek 3 parça önerisi:\n` +
        '1. Pilili kumaş pantolon (krem, füme veya siyah): Kazağın ön ucunu hafifçe içine sokarak temiz bir bel hattı yakalayabilirsin.\n' +
        '2. Saten veya dökümlü midi etek: Yün/triko dokusuyla akışkan kumaş kontrastı çok şık durur.\n' +
        '3. Düz paça ekru veya orta ton mavi jean: Günlük kullanımda loafer ya da botla kolayca tamamlanır.',
      suggestions: [
        'Bu kombine hangi ayakkabı gider?',
        'Bu kombine hangi aksesuarları eklemeliyim?',
      ],
    };
  }

  if (item) {
    const subject = color ? `${color} ${item}` : item;
    return {
      source: 'demo',
      text:
        `${subject.charAt(0).toLocaleUpperCase('tr-TR') + subject.slice(1)} parçası için 3 sade kombin yaklaşımı:\n` +
        '1. Nötr temel: Krem, beyaz veya açık bej tek bir tamamlayıcıyla parçayı öne çıkar.\n' +
        '2. Doku kontrastı: Keten/saten gibi akışkan bir parçayı yün, deri veya süetle dengele.\n' +
        '3. Temiz bitiş: Ayakkabı ve çantayı aynı renk ailesinde (ör. koyu kahve veya siyah) tutarak bütünlük sağla.',
      suggestions: [
        'Bu kombine hangi ayakkabı gider?',
        'Bu renkler birbiriyle uyumlu mu?',
      ],
    };
  }

  // Sadece tek renk veya genel kombinleme niyeti
  return {
    source: 'demo',
    text:
      `${color ? `${color.charAt(0).toLocaleUpperCase('tr-TR') + color.slice(1)} tonunu` : 'Bu kombini'} sade ve dengeli kullanmak için:\n` +
      '• Ana parçayı krem, bej veya siyah gibi sakin bir zeminle eşleştir.\n' +
      '• En fazla 2–3 renk tonunda kal ve tek bir odak parça (ör. çanta veya dış giyim) belirle.\n' +
      '• Hangi parçayı kombinlediğini yazarsan (ör. kazak, çanta, ceket) daha somut öneriler verebilirim.',
    suggestions: [
      'Bu kazağın altına ne giyebilirim?',
      'Bu yeşil çantayı nasıl kombinleyebilirim?',
    ],
  };
}

export class DemoStylistProvider implements StylistProvider {
  async ask(request: StylistRequest): Promise<StylistReply> {
    await wait(420);

    const norm = normalize(request.question);
    if (!norm) {
      return {
        source: 'demo',
        text: 'Bir kombin sorusu yazarsan yardımcı olabilirim.',
      };
    }

    const colors = detectColors(norm);
    const items = detectItems(norm);

    // 1. Hava durumu / bugün soruları
    if (needsWeatherContext(norm)) {
      return buildWeatherReply(request.context?.weather, request.context?.weatherError);
    }

    // 2. Renk uyumu soruları
    if (
      norm.includes('uyumlu') ||
      norm.includes('uyum') ||
      norm.includes('renk') ||
      (colors.length >= 2 && items.length === 0)
    ) {
      return buildColorHarmonyReply(colors);
    }

    // 3. Ayakkabı önerisi
    if (
      ['ayakkabı', 'ayakkabi', 'bot', 'çizme', 'cizme', 'loafer', 'sneaker', 'topuklu', 'sandalet'].some((k) =>
        norm.includes(k),
      )
    ) {
      return buildShoesReply(colors, items);
    }

    // 4. Aksesuar önerisi
    if (['aksesuar', 'takı', 'taki', 'küpe', 'kupe', 'kolye', 'kemer', 'şal', 'sal', 'fular'].some((k) => norm.includes(k))) {
      return buildAccessoriesReply(colors);
    }

    // 5. Parça kombinleme
    if (
      items.length > 0 ||
      colors.length > 0 ||
      ['kombin', 'ne giy', 'altına', 'altina', 'üstüne', 'ustune', 'nasıl giy', 'nasil giy'].some((k) =>
        norm.includes(k),
      )
    ) {
      return buildItemPairingReply(colors, items);
    }

    // 6. Anlaşılmayan soru — dürüst yanıt, uydurma yok
    return {
      source: 'demo',
      text:
        'Bunu henüz çözemiyorum. Şimdilik hazır kurallarla parça kombinleme, ayakkabı, aksesuar, renk uyumu ve bugünkü hava durumuna göre giyim konularında yardımcı olabiliyorum.\n\nAşağıdaki örnek sorulardan birini deneyebilirsin:',
      suggestions: [
        'Bu yeşil çantayı nasıl kombinleyebilirim?',
        'Bu kombine hangi ayakkabı gider?',
        'Bugünkü hava durumuna göre nasıl giyinmeliyim?',
      ],
    };
  }
}
