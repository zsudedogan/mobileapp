import type { StylistProvider, StylistReply, StylistRequest } from '@/services/ai/stylistService';
import type { WeatherData } from '@/types/models';
import { describeWeatherCode } from '@/utils/weatherCode';

// ─────────────────────────────────────────────────────────────────────────────
// DEMO STİLİST (KURAL TABANLI — YAPAY ZEKÂ DEĞİLDİR)
// Yanıtlar Türkçe sözlükler, renk uyum tablosu, ortam kuralları, sohbet bağlamı
// ve gerçek zamanlı weatherService verisiyle üretilir.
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
  krem: ['krem', 'ekru', 'kırık beyaz', 'kirik beyaz'],
  bej: ['bej', 'devetüyü', 'devetuyu', 'camel', 'kum', 'taş rengi', 'tas rengi'],
  kahverengi: ['kahverengi', 'kahve', 'taba', 'çikolata', 'cikolata', 'karamel', 'toprak'],
  mavi: ['mavi', 'kot', 'denim', 'indigo'],
  lacivert: ['lacivert'],
  gri: ['gri', 'füme', 'fume', 'antrasit'],
  kırmızı: ['kırmızı', 'kirmizi'],
  bordo: ['bordo'],
  pembe: ['pembe', 'pudra', 'gül kurusu'],
  sarı: ['sarı', 'sari', 'hardal'],
  mor: ['mor', 'lila', 'mürdüm'],
};

const NEUTRAL_COLORS = new Set<ColorKey>(['siyah', 'beyaz', 'krem', 'bej', 'kahverengi', 'gri', 'lacivert']);
const EARTH_TONES = new Set<ColorKey>(['bej', 'krem', 'kahverengi', 'yeşil', 'sarı']);

type ItemKey = 'çanta' | 'kazak' | 'gömlek' | 'pantolon' | 'ceket' | 'trençkot' | 'palto' | 'etek' | 'elbise';

const ITEM_PATTERNS: Record<ItemKey, string[]> = {
  çanta: ['çanta', 'canta', 'clutch', 'tote'],
  kazak: ['kazak', 'kazağ', 'kazag', 'triko', 'hırka', 'hirka', 'sweatshirt', 'boğazlı', 'bogazli'],
  gömlek: ['gömlek', 'gomlek', 'gömleğ', 'gomleg', 'bluz', 'tişört', 'tisort', 'poplin'],
  pantolon: ['pantolon', 'jean', 'kot', 'chino'],
  trençkot: ['trençkot', 'trenckot'],
  ceket: ['ceket', 'blazer', 'deri ceket', 'kaşe', 'kase'],
  palto: ['palto', 'kaban', 'mont'],
  etek: ['etek', 'eteğ', 'eteg', 'saten'],
  elbise: ['elbise'],
};

type OccasionKey = 'evening' | 'office' | 'campus' | 'weekend';

const OCCASION_PATTERNS: Record<OccasionKey, string[]> = {
  evening: ['akşam', 'aksam', 'yemek', 'yemeğ', 'davet', 'düğün', 'dugun', 'gece', 'şık', 'sik', 'mezuniyet', 'kokteyl', 'restoran'],
  office: ['ofis', 'iş ', 'işe', 'ise ', 'toplantı', 'toplanti', 'sunum', 'mülakat', 'mulakat', 'staj'],
  campus: ['okul', 'kampüs', 'kampus', 'üniversite', 'universite', 'ders'],
  weekend: ['hafta sonu', 'kahve', 'brunch', 'yürüyüş', 'yuruyus', 'günlük', 'gunluk', 'rahat', 'alışveriş', 'alisveris'],
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function normalize(text: string): string {
  return ` ${text.toLocaleLowerCase('tr-TR').replace(/\s+/g, ' ').trim()} `;
}

function capitalizeTr(word: string): string {
  if (!word) return word;
  return word.charAt(0).toLocaleUpperCase('tr-TR') + word.slice(1);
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

function detectOccasion(norm: string): OccasionKey | null {
  for (const [occasion, patterns] of Object.entries(OCCASION_PATTERNS) as [OccasionKey, string[]][]) {
    if (patterns.some((p) => norm.includes(p))) return occasion;
  }
  return null;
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

function makeInspirationQuery(colors: ColorKey[], items: ItemKey[], fallback: string): string {
  const parts = [...colors.slice(0, 2), ...items.slice(0, 2)];
  return parts.length > 0 ? parts.join(' ') : fallback;
}

function buildWeatherReply(weather: WeatherData | null | undefined, weatherError?: boolean): StylistReply {
  if (!weather || weatherError) {
    return {
      source: 'demo',
      text: 'Şu an güncel hava durumunu alamadım, bu yüzden havaya göre ezbere öneri vermek istemiyorum. İnternet bağlantını kontrol edip birazdan tekrar sorabilirsin.',
      inspirationQuery: 'minimalist günlük kombin',
      suggestions: [
        'Siyah blazer ile günlük ve şık kombin öner',
        'Bu yeşil çantayı nasıl kombinleyebilirim?',
      ],
    };
  }

  const presentation = describeWeatherCode(weather.weatherCode, weather.isDay);
  const locationNote = weather.isDefaultLocation
    ? `${weather.city} (varsayılan şehir)`
    : weather.city;

  let outfitAdvice = '';
  let inspirationQuery = 'günlük kombin';
  if (weather.temperatureC <= 8) {
    outfitAdvice =
      '• Kalın yün palto veya uzun kaban\n' +
      '• İçine yumuşak boğazlı triko kazak ve düz kesim yün pantolon\n' +
      '• Deri bot ve sıcak tonlarda kaşmir atkı';
    inspirationQuery = 'palto kazak bot kahverengi';
  } else if (weather.temperatureC <= 15) {
    outfitAdvice =
      '• Trençkot ya da astarlı oversize blazer\n' +
      '• İnce triko veya pamuklu gömlek ile rahat kesim pantolon / jean\n' +
      '• Süet loafer veya bilekte deri bot';
    inspirationQuery = 'trençkot blazer triko bej';
  } else if (weather.temperatureC <= 22) {
    outfitAdvice =
      '• Hafif keten/pamuk ceket veya ince hırka (gün içi çıkarılabilir katman)\n' +
      '• Basic tişört ya da ince gömlek ile açık tonlarda pantolon / midi etek\n' +
      '• Minimal sneaker veya loafer';
    inspirationQuery = 'krem gömlek ceket günlük kombin';
  } else {
    outfitAdvice =
      '• Nefes alan keten gömlek, pamuklu elbise veya ince askılı üst\n' +
      '• Bol kesim keten/ekru pantolon ya da dökümlü midi etek\n' +
      '• Sade deri sandalet veya hafif minimalist sneaker';
    inspirationQuery = 'krem bej elbise keten yaz kombin';
  }

  const rainOrSnowNote =
    weather.condition === 'rain' || weather.condition === 'storm'
      ? '\n\nYağış görünüyor: süet yerine suya dayanıklı deri ayakkabı ve kapüşonlu/su itici trençkot tercih etmen iyi olur.'
      : weather.condition === 'snow'
        ? '\n\nKar yağışı görünüyor: kaymaz tabanlı kalın bot ve katmanlı yün parçalar seçebilirsin.'
        : '';

  return {
    source: 'demo',
    text: `${locationNote} için şu an hava ${weather.temperatureC}°C ve ${presentation.label.toLocaleLowerCase('tr-TR')}.\n\nBu hava için öne çıkan kombin önerisi:\n${outfitAdvice}${rainOrSnowNote}`,
    inspirationQuery,
    suggestions: [
      'Bu kombine hangi ayakkabı gider?',
      'Bu kombine hangi aksesuarları eklemeliyim?',
      'Akşam yemeği için nasıl şıklaştırabilirim?',
    ],
  };
}

function buildOccasionReply(occasion: OccasionKey, colors: ColorKey[], items: ItemKey[]): StylistReply {
  const colorHint = colors[0] ? `${capitalizeTr(colors[0])} tonunu öne çıkararak ` : '';
  const itemHint = items[0] ? ` (${items[0]} odaklı)` : '';

  if (occasion === 'evening') {
    return {
      source: 'demo',
      text:
        `${colorHint}akşam yemeği / davet için abartısız ama şık 3 kombin fikri${itemHint}:\n` +
        '1. Saten midi etek + vücuda oturan ince triko + sivri burun topuklu veya zarif babet\n' +
        '2. Kesimi net siyah blazer + ipek/saten bluz + düz kesim kumaş pantolon + küçük yapılı çanta\n' +
        '3. Monokrom (tek renk) midi elbise + omuza atılan kaşe ceket + sade altın küpe',
      inspirationQuery: makeInspirationQuery(colors, items, 'siyah blazer etek akşam kombin'),
      suggestions: [
        'Bu kombine hangi ayakkabı gider?',
        'Bu kombine hangi aksesuarları eklemeliyim?',
      ],
    };
  }

  if (occasion === 'office') {
    return {
      source: 'demo',
      text:
        `${colorHint}ofis ve toplantı günleri için temiz, güçlü 3 kombin fikri${itemHint}:\n` +
        '1. Oversize blazer + krem poplin gömlek + pilili yüksek bel pantolon + deri loafer\n' +
        '2. İnce kaşmir/triko kazak + midi kalem/dökümlü etek + bilekte zarif deri bot\n' +
        '3. Ton-ton bej/ekru takım + ince kahverengi deri kemer + yapısal tote çanta',
      inspirationQuery: makeInspirationQuery(colors, items, 'blazer gömlek pantolon bej'),
      suggestions: [
        'Bu kombine hangi ayakkabı gider?',
        'Krem ve kahverengi tonları uyumlu mu?',
      ],
    };
  }

  if (occasion === 'campus') {
    return {
      source: 'demo',
      text:
        `${colorHint}okul / kampüs temposu için hem rahat hem özenli 3 kombin${itemHint}:\n` +
        '1. Düz kesim mavi jean + krem triko kazak + trençkot + sade sneaker\n' +
        '2. Rahat kesim kumaş pantolon + basic beyaz tişört + açık bırakılmış çizgili gömlek\n' +
        '3. Oversize hırka + ekru pantolon + geniş kanvas veya süet omuz çantası',
      inspirationQuery: makeInspirationQuery(colors, items, 'günlük jean kazak sneaker'),
      suggestions: [
        'Bugünkü hava durumuna göre ne giysem?',
        'Bu kombine hangi aksesuarları eklemeliyim?',
      ],
    };
  }

  return {
    source: 'demo',
    text:
      `${colorHint}hafta sonu ve kahve planı için zahmetsiz 3 günlük kombin${itemHint}:\n` +
      '1. Krem triko + açık mavi düz jean + acı kahve süet loafer veya minimalist sneaker\n' +
      '2. Basic atlet/tişört + oversize keten gömlek + bej bol pantolon + küçük omuz çantası\n' +
      '3. Yumuşak hırka + midi etek + ince çorapla babet veya spor ayakkabı',
    inspirationQuery: makeInspirationQuery(colors, items, 'günlük krem bej rahat kombin'),
    suggestions: [
      'Bugünkü hava durumuna göre ne giysem?',
      'Bu kombine hangi aksesuarları eklemeliyim?',
    ],
  };
}

function buildColorHarmonyReply(colors: ColorKey[]): StylistReply {
  if (colors.length >= 2) {
    const [c1, c2] = colors;
    let verdict = '';

    if (NEUTRAL_COLORS.has(c1) && NEUTRAL_COLORS.has(c2)) {
      verdict = `${capitalizeTr(c1)} ve ${c2} ikisi de zamansız nötr tonlar — son derece uyumlu ve sofistike durur. Monoton olmaması için bir parçada farklı bir doku (süet, yün, keten veya deri) kullanabilirsin.`;
    } else if (NEUTRAL_COLORS.has(c1) || NEUTRAL_COLORS.has(c2)) {
      const neutral = NEUTRAL_COLORS.has(c1) ? c1 : c2;
      const accent = neutral === c1 ? c2 : c1;
      verdict = `${capitalizeTr(neutral)} güçlü bir nötr zemin oluşturur, ${accent} ise kombine karakter katar. Çok dengeli bir eşleşme — ayakkabı ve kemeri ${neutral} tonlarında tutarsan ${accent} çok daha temiz öne çıkar.`;
    } else if (EARTH_TONES.has(c1) && EARTH_TONES.has(c2)) {
      verdict = `${capitalizeTr(c1)} ve ${c2} sıcak toprak ailesinde buluştuğu için yumuşak ve editoryal bir uyum yakalar. Aralarına ekru veya krem bir temel parça eklersen geçiş çok daha ferah görünür.`;
    } else {
      verdict = `${capitalizeTr(c1)} ve ${c2} belirgin kontrast oluşturan iki renk. Birini ana parça, diğerini küçük bir vurgu (çanta, ayakkabı veya fular) olarak kullanır ve krem/siyah gibi bir nötrle dengelersen çok daha modern durur.`;
    }

    return {
      source: 'demo',
      text: verdict,
      inspirationQuery: `${c1} ${c2} kombin`,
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
    inspirationQuery: 'renk uyumu krem bej kahverengi',
    suggestions: [
      'Yeşil ve bej birbiriyle uyumlu mu?',
      'Lacivert ve kahverengi uyumlu mu?',
    ],
  };
}

function buildShoesReply(colors: ColorKey[], items: ItemKey[]): StylistReply {
  const hasDressOrSkirt = items.includes('elbise') || items.includes('etek');
  const colorHint = colors[0] ? `${capitalizeTr(colors[0])} tonlarını dengelemek için ` : '';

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
    inspirationQuery: makeInspirationQuery(colors, items, 'ayakkabı bot loafer kombin'),
    suggestions: [
      'Bu kombine hangi aksesuarları eklemeliyim?',
      'Bugünkü hava durumuna göre ne giysem?',
    ],
  };
}

function buildAccessoriesReply(colors: ColorKey[], items: ItemKey[]): StylistReply {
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
      '• Çanta & dokunuş: Yapılı, logosuz küçük bir deri çanta ve serin havada omuza atılan ince bir triko veya ipek fular kombini zenginleştirir.',
    inspirationQuery: makeInspirationQuery(colors, items, 'aksesuar çanta minimalist kombin'),
    suggestions: [
      'Bu kombine hangi ayakkabı gider?',
      'Krem ve kahverengi tonları uyumlu mu?',
    ],
  };
}

function buildItemPairingReply(colors: ColorKey[], items: ItemKey[]): StylistReply {
  const color = colors[0];
  const item = items[0];

  if (item === 'çanta') {
    const bagLabel = color ? `${capitalizeTr(color)} çantanı` : 'Bu çantayı';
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
      inspirationQuery: makeInspirationQuery(colors, items, 'yeşil çanta bej kombin'),
      suggestions: [
        'Bu kombine hangi ayakkabı gider?',
        'Bu kombine hangi aksesuarları eklemeliyim?',
      ],
    };
  }

  if (item === 'ceket' || item === 'trençkot') {
    const label = color ? `${capitalizeTr(color)} ${item}` : capitalizeTr(item);
    return {
      source: 'demo',
      text:
        `${label} ile hem gündüze hem akşama uyan 3 modern kombin:\n` +
        '1. Günlük & rahat: Basic beyaz tişört + düz kesim mavi jean + ekru sneaker\n' +
        '2. Sade şıklık: İnce krem boğazlı triko + pilili kumaş pantolon + deri loafer\n' +
        '3. Akşam geçişi: Saten slip elbise veya midi etek + ince topuklu + minimal altın küpe',
      inspirationQuery: makeInspirationQuery(colors, items, 'siyah blazer trençkot kombin'),
      suggestions: [
        'Bu kombine hangi ayakkabı gider?',
        'Akşam yemeği için nasıl şıklaştırabilirim?',
      ],
    };
  }

  if (item === 'kazak') {
    const sweaterLabel = color ? `${capitalizeTr(color)} kazağının` : 'Bu kazağın';
    return {
      source: 'demo',
      text:
        `${sweaterLabel} altına silüeti dengeleyecek 3 parça önerisi:\n` +
        '1. Pilili kumaş pantolon (krem, füme veya siyah): Kazağın ön ucunu hafifçe içine sokarak temiz bir bel hattı yakalayabilirsin.\n' +
        '2. Saten veya dökümlü midi etek: Yün/triko dokusuyla akışkan kumaş kontrastı çok şık durur.\n' +
        '3. Düz paça ekru veya orta ton mavi jean: Günlük kullanımda loafer ya da botla kolayca tamamlanır.',
      inspirationQuery: makeInspirationQuery(colors, items, 'kazak triko pantolon kombin'),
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
        `${capitalizeTr(subject)} parçası için 3 sade kombin yaklaşımı:\n` +
        '1. Nötr temel: Krem, beyaz veya açık bej tek bir tamamlayıcıyla parçayı öne çıkar.\n' +
        '2. Doku kontrastı: Keten/saten gibi akışkan bir parçayı yün, deri veya süetle dengele.\n' +
        '3. Temiz bitiş: Ayakkabı ve çantayı aynı renk ailesinde (ör. koyu kahve veya siyah) tutarak bütünlük sağla.',
      inspirationQuery: makeInspirationQuery(colors, items, `${subject} kombin`),
      suggestions: [
        'Bu kombine hangi ayakkabı gider?',
        'Bu kombine hangi aksesuarları eklemeliyim?',
      ],
    };
  }

  return {
    source: 'demo',
    text:
      `${color ? `${capitalizeTr(color)} tonunu` : 'Bu kombini'} sade ve dengeli kullanmak için:\n` +
      '• Ana parçayı krem, bej veya siyah gibi sakin bir zeminle eşleştir.\n' +
      '• En fazla 2–3 renk tonunda kal ve tek bir odak parça (ör. çanta veya dış giyim) belirle.\n' +
      '• Hangi parçayı ya da ortamı düşündüğünü yazarsan (ör. blazer, akşam yemeği, ofis) daha somut öneriler verebilirim.',
    inspirationQuery: makeInspirationQuery(colors, items, 'minimalist krem bej kombin'),
    suggestions: [
      'Siyah blazer ile günlük ve şık kombin öner',
      'Akşam yemeği için sade bir kombin fikri ver',
    ],
  };
}

export class DemoStylistProvider implements StylistProvider {
  async ask(request: StylistRequest): Promise<StylistReply> {
    await wait(380);

    const norm = normalize(request.question);
    if (!norm.trim()) {
      return {
        source: 'demo',
        text: 'Bir kombin sorusu yazarsan yardımcı olabilirim.',
      };
    }

    const hasPhoto = Boolean(request.imageUris && request.imageUris.length > 0);
    let colors = detectColors(norm);
    let items = detectItems(norm);
    const occasion = detectOccasion(norm);

    // Takip sorularında son birkaç kullanıcı mesajından renk/parça bağlamını hatırla.
    if ((colors.length === 0 || items.length === 0) && request.history && request.history.length > 0) {
      const recentUserText = request.history
        .filter((h) => h.role === 'user')
        .slice(-3)
        .map((h) => h.text)
        .join(' ');
      const histNorm = normalize(recentUserText);
      if (colors.length === 0) colors = detectColors(histNorm);
      if (items.length === 0) items = detectItems(histNorm);
    }

    const withPhotoNote = (reply: StylistReply): StylistReply => {
      if (!hasPhoto) return reply;
      return {
        ...reply,
        text: `Not: Demo modda fotoğraf pikselleri analiz edilmiyor; yazdığın soruya göre kombin önerisi hazırladım.\n\n${reply.text}`,
      };
    };

    // 1. Hava durumu / bugün soruları
    if (needsWeatherContext(norm)) {
      return withPhotoNote(buildWeatherReply(request.context?.weather, request.context?.weatherError));
    }

    // 2. Renk uyumu soruları
    if (
      norm.includes('uyumlu') ||
      norm.includes('uyum') ||
      norm.includes('renk') ||
      (colors.length >= 2 && items.length === 0 && !occasion)
    ) {
      return withPhotoNote(buildColorHarmonyReply(colors));
    }

    // 3. Ayakkabı önerisi
    if (
      ['ayakkabı', 'ayakkabi', 'bot', 'çizme', 'cizme', 'loafer', 'sneaker', 'topuklu', 'sandalet', 'babet'].some((k) =>
        norm.includes(k),
      )
    ) {
      return withPhotoNote(buildShoesReply(colors, items));
    }

    // 4. Aksesuar önerisi
    if (
      ['aksesuar', 'takı', 'taki', 'küpe', 'kupe', 'kolye', 'kemer', 'şal', 'sal', 'fular', 'ne ekle'].some((k) =>
        norm.includes(k),
      )
    ) {
      return withPhotoNote(buildAccessoriesReply(colors, items));
    }

    // 5. Ortam / etkinlik soruları (akşam yemeği, ofis, kampüs, hafta sonu)
    if (occasion && items.length === 0) {
      return withPhotoNote(buildOccasionReply(occasion, colors, items));
    }

    // 6. Parça kombinleme
    if (
      items.length > 0 ||
      colors.length > 0 ||
      occasion ||
      ['kombin', 'ne giy', 'altına', 'altina', 'üstüne', 'ustune', 'nasıl giy', 'nasil giy', 'şıklaştır'].some((k) =>
        norm.includes(k),
      )
    ) {
      if (occasion && items.length > 0) {
        return withPhotoNote(buildOccasionReply(occasion, colors, items));
      }
      return withPhotoNote(buildItemPairingReply(colors, items));
    }

    // 7. Anlaşılmayan veya moda dışı soru — dürüst yanıt, uydurma yok
    return withPhotoNote({
      source: 'demo',
      text:
        'Bu konuda net bir önerim yok. Şimdilik hazır stil kurallarıyla parça kombinleme, ayakkabı, aksesuar, renk uyumu, ortam kombinleri ve bugünkü hava durumuna göre giyim konularında yardımcı olabiliyorum.\n\nAşağıdaki örnek sorulardan birini deneyebilirsin:',
      inspirationQuery: 'minimalist günlük kombin',
      suggestions: [
        'Bugünkü hava durumuna göre ne giysem?',
        'Siyah blazer ile günlük ve şık kombin öner',
        'Akşam yemeği için sade bir kombin fikri ver',
      ],
    });
  }
}
