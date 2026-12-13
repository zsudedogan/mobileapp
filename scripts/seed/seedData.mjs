// ─────────────────────────────────────────────────────────────────────────────
// STILO TOHUM (SEED) VERİ SETİ
// 9 Türkçe demo kullanıcı (1 gizli hesap), 24 gönderi (4 türün hepsi, çoklu
// fotoğraf destekli), gerçekçi yorum/öneriler, beğeniler ve 5 aktif story
// (2 anketli). Tüm e-postalar `@stilo-demo.local` ile biter; `--reset` komutu
// yalnızca bu tohum hesapları temizler, gerçek hesaplara dokunmaz.
// ─────────────────────────────────────────────────────────────────────────────

export const SEED_EMAIL_DOMAIN = '@stilo-demo.local';

export const SEED_USERS = [
  {
    key: 'selin',
    username: 'selin.wardrobe',
    displayName: 'Selin Aksoy',
    bio: 'Kapsül gardırop, keten dokular ve gün ışığında nötr tonlar.',
    isPrivate: false,
    joinedDaysAgo: 42,
  },
  {
    key: 'defne',
    username: 'defne.minimal',
    displayName: 'Defne Karahan',
    bio: 'Bej, krem ve zamansız kesimler. Az parça, çok kombin.',
    isPrivate: false,
    joinedDaysAgo: 38,
  },
  {
    key: 'kaan',
    username: 'kaan.street',
    displayName: 'Kaan Yıldırım',
    bio: 'Oversize dış giyim, ham denim ve rahat şehir stilleri.',
    isPrivate: false,
    joinedDaysAgo: 31,
  },
  {
    key: 'melis',
    username: 'melis.atelier',
    displayName: 'Melis Demir',
    bio: 'Vintage çantalar, yumuşak trikolar ve hafta sonu yürüyüş kombinleri.',
    isPrivate: false,
    joinedDaysAgo: 27,
  },
  {
    key: 'deniz',
    username: 'deniz.tones',
    displayName: 'Deniz Soylu',
    bio: 'Toprak tonları, katmanlı giyim ve küçük aksesuar detayları.',
    isPrivate: false,
    joinedDaysAgo: 22,
  },
  {
    key: 'eylul',
    username: 'eylul.edit',
    displayName: 'Eylül Aydın',
    bio: 'Ofisten akşam kahvesine tek kombin. Sade ama karakterli.',
    isPrivate: false,
    joinedDaysAgo: 18,
  },
  {
    key: 'aral',
    username: 'aral.archive',
    displayName: 'Aral Keskin',
    bio: 'Monokrom siluetler, loafer ve dokulu ceket notları.',
    isPrivate: false,
    joinedDaysAgo: 14,
  },
  {
    key: 'zeynep',
    username: 'zeynep.look',
    displayName: 'Zeynep Çetin',
    bio: 'Renk geçişleri, sezon geçişi katmanları ve parça eşleştirme.',
    isPrivate: false,
    joinedDaysAgo: 9,
  },
  {
    key: 'mira',
    username: 'mira.closet',
    displayName: 'Mira Öztürk',
    bio: 'Özel kombin günlüğüm — yalnızca onaylı takipçilere açık.',
    isPrivate: true,
    joinedDaysAgo: 25,
  },
];

// Ana kullanıcının (varsa) otomatik takip edeceği 6 açık hesap.
// `aral` ve `zeynep` takip edilmez (Explore > Önerilen kullanıcılar dolu görünsün).
// `mira` gizli hesaptır ve takip edilmez (sunumda gizli hesap kilidi + istek gönderme gösterilir).
export const MAIN_USER_DEFAULT_FOLLOWS = ['selin', 'defne', 'kaan', 'melis', 'deniz', 'eylul'];

// Demo kullanıcıların kendi aralarındaki takip ilişkileri [followerKey, followingKey, status]
export const SEED_FOLLOWS = [
  ['selin', 'defne', 'accepted'],
  ['selin', 'melis', 'accepted'],
  ['selin', 'eylul', 'accepted'],
  ['selin', 'mira', 'accepted'],
  ['defne', 'selin', 'accepted'],
  ['defne', 'deniz', 'accepted'],
  ['defne', 'aral', 'accepted'],
  ['kaan', 'aral', 'accepted'],
  ['kaan', 'deniz', 'accepted'],
  ['kaan', 'selin', 'accepted'],
  ['melis', 'selin', 'accepted'],
  ['melis', 'zeynep', 'accepted'],
  ['melis', 'mira', 'accepted'],
  ['deniz', 'eylul', 'accepted'],
  ['deniz', 'defne', 'accepted'],
  ['eylul', 'selin', 'accepted'],
  ['eylul', 'defne', 'accepted'],
  ['eylul', 'melis', 'accepted'],
  ['aral', 'kaan', 'accepted'],
  ['aral', 'eylul', 'accepted'],
  ['zeynep', 'melis', 'accepted'],
  ['zeynep', 'selin', 'accepted'],
  ['mira', 'selin', 'accepted'],
  ['mira', 'melis', 'accepted'],
];

// 24 doğal Türkçe gönderi (4 gönderi türünün hepsi, bazıları 2–3 fotoğraflı carousel).
// `hoursAgo` ile göreli tarihler üretilir (son 6 güne yayılır).
export const SEED_POSTS = [
  {
    authorKey: 'selin',
    type: 'daily_outfit',
    photoCount: 2,
    hoursAgo: 2,
    caption: 'Sabah serinliğinde taş rengi trençkotun içine ince ekru triko ve düz paça denim giydim. Altın küçük halka küpelerle gün boyu çok rahat geçti.',
    question: null,
    likedBy: ['defne', 'melis', 'eylul', 'deniz', 'zeynep'],
    comments: [
      { authorKey: 'defne', isSuggestion: false, text: 'Taş rengi ile ekru geçişi çok temiz duruyor, özellikle paça boyu tam oturmuş.' },
      { authorKey: 'melis', isSuggestion: true, text: 'Akşama uzarsan omza ince kahverengi bir şal atmak kombine sıcaklık katar.' },
    ],
  },
  {
    authorKey: 'defne',
    type: 'undecided',
    photoCount: 2,
    hoursAgo: 5,
    caption: 'Akşam sergisine giderken siyah midi elbisenin altına iki farklı ayakkabı denedim. Biri daha keskin, diğeri daha rahat bir hava veriyor.',
    question: 'Kare burun siyah loafer mı, yoksa ince bantlı topuklu mu?',
    likedBy: ['selin', 'eylul', 'aral', 'melis'],
    comments: [
      { authorKey: 'eylul', isSuggestion: true, text: 'Sergi yürüyüşü olacaksa kare burun loafer hem çok cool hem de çabasız durur.' },
      { authorKey: 'selin', isSuggestion: true, text: 'İnce bantlı topuklu ve küçük bir clutch ile çok daha akşam havasına geçiyor, ben 2 diyorum.' },
      { authorKey: 'aral', isSuggestion: false, text: 'Loafer + ince siyah çorap detayı da harika durur.' },
    ],
  },
  {
    authorKey: 'melis',
    type: 'styling_question',
    photoCount: 1,
    hoursAgo: 8,
    caption: 'İkinci el mağazadan bulduğum zeytin yeşili süet omuz çantası dolabın yıldızı oldu ama hep aynı siyah ceketle takıyorum.',
    question: 'Zeytin yeşili süet çantayı krem ve kahve tonlarla nasıl kombinleyebilirim?',
    likedBy: ['selin', 'deniz', 'zeynep', 'defne'],
    comments: [
      { authorKey: 'deniz', isSuggestion: true, text: 'Krem oversize gömlek, açık mavi düz jean ve acı kahve kemerle yeşilin tonu müthiş öne çıkar.' },
      { authorKey: 'zeynep', isSuggestion: true, text: 'Taba rengi süet loafer ile doku uyumu yakalayabilirsin, çok yumuşak bir palet olur.' },
    ],
  },
  {
    authorKey: 'kaan',
    type: 'daily_outfit',
    photoCount: 2,
    hoursAgo: 12,
    caption: 'Hafta sonu kahve yürüyüşü: antrasit yün ceket, ağır gramaj beyaz tişört ve geniş paça koyu indigo pantolon.',
    question: null,
    likedBy: ['aral', 'deniz', 'selin'],
    comments: [
      { authorKey: 'aral', isSuggestion: false, text: 'Antrasit-indigo dengesi çok yerinde, ceket omuz kesimi iyi oturmuş.' },
      { authorKey: 'deniz', isSuggestion: true, text: 'İnce gümüş bir yüzük ya da mat siyah güneş gözlüğüyle harika tamamlanır.' },
    ],
  },
  {
    authorKey: 'eylul',
    type: 'outfit_request',
    photoCount: 1,
    hoursAgo: 16,
    caption: 'Yarın gün içinde önemli bir sunumum, hemen ardından da arkadaşlarla akşam yemeğim var. Eve uğramadan iki ortama da uyum sağlayacak bir geçiş arıyorum.',
    question: 'Krem blazer ve pileli pantolonu akşama nasıl uyarlayabilirim?',
    likedBy: ['selin', 'defne', 'melis', 'deniz'],
    comments: [
      { authorKey: 'selin', isSuggestion: true, text: 'Gündüz içine sade pamuklu tişört giyip akşam çantandan saten bir atkı ve kalın gold küpe çıkarabilirsin.' },
      { authorKey: 'defne', isSuggestion: true, text: 'Blazerın kollarını hafif sıyırıp ince bir kemer eklemek bile tüm havayı değiştiriyor.' },
    ],
  },
  {
    authorKey: 'deniz',
    type: 'daily_outfit',
    photoCount: 1,
    hoursAgo: 21,
    caption: 'Katmanlı giyinmeyi en sevdiğim havalar geldi. Çizgili pamuklu gömlek üzerine v yaka sütlü kahve süveter ve bej kanvas pantolon.',
    question: null,
    likedBy: ['selin', 'defne', 'kaan', 'melis', 'eylul'],
    comments: [
      { authorKey: 'melis', isSuggestion: false, text: 'Sütlü kahve ile çizgili gömlek ikilisi her sezon kurtarıcı.' },
    ],
  },
  {
    authorKey: 'aral',
    type: 'styling_question',
    photoCount: 2,
    hoursAgo: 26,
    caption: 'Yeni aldığım koyu çikolata rengi deri loaferları siyah pantolonla giyince çok koyu kalıyor gibi hissediyorum.',
    question: 'Koyu kahve loafer ile en iyi giden pantolon rengi hangisi sizce?',
    likedBy: ['kaan', 'defne', 'selin', 'eylul'],
    comments: [
      { authorKey: 'kaan', isSuggestion: true, text: 'Kırık beyaz ya da taş rengi keten pantolonla kahve tonu direkt parlıyor.' },
      { authorKey: 'defne', isSuggestion: true, text: 'Gri yün kumaş pantolon + beyaz çorapla çok rafine bir kontrast yakalanıyor.' },
    ],
  },
  {
    authorKey: 'zeynep',
    type: 'undecided',
    photoCount: 2,
    hoursAgo: 30,
    caption: 'Kampüste sabahtan akşama kadar sürecek bir gün için iki dış giyim arasında kaldım. Hava 15 derece civarı ve hafif rüzgarlı.',
    question: 'Kısa kaşe ceket mi daha dengeli duruyor, yoksa uzun trençkot mu?',
    likedBy: ['melis', 'selin', 'defne'],
    comments: [
      { authorKey: 'melis', isSuggestion: true, text: 'Uzun trençkot rüzgarda çok daha koruyucu olur, içine kapüşonlu değil ince triko giyersen çok şık durur.' },
      { authorKey: 'selin', isSuggestion: false, text: 'Kısa kaşe ceket bel oranını çok güzel göstermiş!' },
    ],
  },
  {
    authorKey: 'selin',
    type: 'outfit_request',
    photoCount: 1,
    hoursAgo: 35,
    caption: 'Gardırobumda çok sevdiğim yumuşak dokulu krem bir triko kazak var ama hep aynı kot pantolonla giyiyorum.',
    question: 'Bu krem kazağı etek veya kumaş pantolonla nasıl farklılaştırabilirim?',
    likedBy: ['defne', 'eylul', 'melis', 'zeynep'],
    comments: [
      { authorKey: 'eylul', isSuggestion: true, text: 'Çikolata rengi saten midi etek ve uzun çizmeyle dokular birbirini harika dengeler.' },
      { authorKey: 'zeynep', isSuggestion: true, text: 'İçine açık mavi poplin gömlek giyip yakasını ve manşetlerini çıkarabilirsin.' },
    ],
  },
  {
    authorKey: 'defne',
    type: 'daily_outfit',
    photoCount: 1,
    hoursAgo: 42,
    caption: 'Baştan aşağı monokrom krem günü. Farklı tonlardaki beyaz ve bej dokuları üst üste koyunca tek renk hiç sıkıcı olmuyor.',
    question: null,
    likedBy: ['selin', 'eylul', 'melis', 'deniz', 'aral'],
    comments: [
      { authorKey: 'selin', isSuggestion: false, text: 'Ton sür ton krem her zaman en zarif görünüm.' },
      { authorKey: 'deniz', isSuggestion: true, text: 'Sadece taba rengi ince bir kemerle beli hafifçe bölmek de çok yakışır.' },
    ],
  },
  {
    authorKey: 'melis',
    type: 'daily_outfit',
    photoCount: 2,
    hoursAgo: 48,
    caption: 'Cumartesi pazar kahvaltısı: yumuşak yün hırka, beyaz atlet, yüksek bel ekru pantolon ve örme deri çanta.',
    question: null,
    likedBy: ['selin', 'zeynep', 'eylul'],
    comments: [
      { authorKey: 'zeynep', isSuggestion: false, text: 'Örme çantanın dokusu kombine tam hafta sonu sakinliği vermiş.' },
    ],
  },
  {
    authorKey: 'kaan',
    type: 'undecided',
    photoCount: 2,
    hoursAgo: 54,
    caption: 'Bej kargo kesim pantolon ve siyah bomber ceket kombininde ayakkabı seçimine karar veremedim.',
    question: 'Krem retro sneaker mı, yoksa mat siyah deri bot mu?',
    likedBy: ['aral', 'deniz', 'selin'],
    comments: [
      { authorKey: 'aral', isSuggestion: true, text: 'Akşam serinliğinde mat siyah bot ceketle renk tekrarını çok iyi yakalıyor.' },
      { authorKey: 'deniz', isSuggestion: true, text: 'Gündüz için krem sneaker pantolonun devamı gibi durup bacak boyunu kesmez.' },
    ],
  },
  {
    authorKey: 'eylul',
    type: 'styling_question',
    photoCount: 1,
    hoursAgo: 62,
    caption: 'Bordo rugan küçük omuz çantası aldım; kışa doğru nötr kombinlere tek bir renk dokunuşu katmak istiyorum.',
    question: 'Bordo çantayı en şık hangi nötr renklerle kullanıyorsunuz?',
    likedBy: ['defne', 'selin', 'melis', 'zeynep'],
    comments: [
      { authorKey: 'defne', isSuggestion: true, text: 'Gri kaşe kaban + beyaz tişört + siyah pantolon üçlüsünde bordo çanta müthiş duruyor.' },
      { authorKey: 'melis', isSuggestion: true, text: 'Lacivert denim ve krem trikoyla da çok Fransız bir hava veriyor.' },
    ],
  },
  {
    authorKey: 'deniz',
    type: 'outfit_request',
    photoCount: 1,
    hoursAgo: 70,
    caption: 'Önümüzdeki hafta sonu şehir dışı bir bağ evinde öğle yemeğine davetliyim. Ne fazla resmi ne de tamamen spor olsun istiyorum.',
    question: 'Sonbahar öğle yemeği için rahat ama özenli kombin öneriniz var mı?',
    likedBy: ['selin', 'eylul', 'defne'],
    comments: [
      { authorKey: 'selin', isSuggestion: true, text: 'Karamel süet ceket, ekru triko elbise ve kısa topuklu kahve bot harika olur.' },
      { authorKey: 'eylul', isSuggestion: true, text: 'Yüksek bel yün pantolon, ipek dokulu gömlek ve omuzda ince bir kaşmir kazak da çok zarif durur.' },
    ],
  },
  {
    authorKey: 'aral',
    type: 'daily_outfit',
    photoCount: 1,
    hoursAgo: 78,
    caption: 'Siyah balıkçı yaka ince triko, taş rengi oversize blazer ve siyah düz kesim pantolon. Minimalist ama güçlü bir siluet.',
    question: null,
    likedBy: ['kaan', 'defne', 'eylul', 'selin'],
    comments: [
      { authorKey: 'eylul', isSuggestion: false, text: 'Taş rengi blazerın siyahla kontrastı çok dengeli.' },
    ],
  },
  {
    authorKey: 'zeynep',
    type: 'styling_question',
    photoCount: 1,
    hoursAgo: 86,
    caption: 'Uzun zamandır istediğim gümüş ve altın takıları birlikte kullanmayı deniyorum ama fazla kalabalık görünmesinden çekiniyorum.',
    question: 'Altın ve gümüş aksesuarları sade bir kombinde nasıl dengeliyorsunuz?',
    likedBy: ['melis', 'selin', 'defne', 'deniz'],
    comments: [
      { authorKey: 'selin', isSuggestion: true, text: 'İkisini aynı parçada (örneğin çift renkli saat ya da yüzük) buluşturursan geri kalanı otomatik uyumlu görünüyor.' },
      { authorKey: 'defne', isSuggestion: true, text: 'Kıyafet tamamen tek renk ve mat dokuluysa iki metal bir arada çok modern duruyor.' },
    ],
  },
  {
    authorKey: 'selin',
    type: 'undecided',
    photoCount: 2,
    hoursAgo: 94,
    caption: 'Keten karışımlı bej takımın içine iki farklı üst denedim. Biri daha ofis havasında, diğeri daha günlük.',
    question: 'Siyah fitilli atlet mi, yoksa ince çizgili gömlek mi?',
    likedBy: ['defne', 'melis', 'eylul', 'deniz'],
    comments: [
      { authorKey: 'defne', isSuggestion: true, text: 'Siyah fitilli atlet takımın yumuşak tonuna çok net bir kontrast katmış, bence 1.' },
      { authorKey: 'melis', isSuggestion: false, text: 'Çizgili gömleğin önü açık hali de hafta sonu için çok ferah.' },
    ],
  },
  {
    authorKey: 'melis',
    type: 'outfit_request',
    photoCount: 1,
    hoursAgo: 102,
    caption: 'Uzun siyah saten eteğimi sadece özel akşam yemeklerinde giyebiliyorum, gündüze uyarlamak istiyorum.',
    question: 'Siyah saten midi eteği gündüz spor-şık nasıl kombinleyebilirim?',
    likedBy: ['selin', 'eylul', 'zeynep', 'defne'],
    comments: [
      { authorKey: 'zeynep', isSuggestion: true, text: 'Gri oversize sweatshirt ve beyaz sneaker ile satenin parlaklığı anında gündüze iniyor.' },
      { authorKey: 'eylul', isSuggestion: true, text: 'Kalın dokulu krem örgü kazak ve düz deri babet de çok güzel bir doku zıtlığı yaratır.' },
    ],
  },
  {
    authorKey: 'eylul',
    type: 'daily_outfit',
    photoCount: 2,
    hoursAgo: 112,
    caption: 'Yağmurlu sabah kombini: su itici haki parka, krem pamuklu kazak, koyu gri pantolon ve kalın tabanlı siyah bot.',
    question: null,
    likedBy: ['selin', 'deniz', 'kaan'],
    comments: [
      { authorKey: 'deniz', isSuggestion: false, text: 'Yağmurlu havada hem kuru hem şık kalmak budur.' },
    ],
  },
  {
    authorKey: 'kaan',
    type: 'outfit_request',
    photoCount: 1,
    hoursAgo: 120,
    caption: 'Koyu yeşil fitilli kadife gömlek ceket aldım, tek başına çok karakteristik bir parça.',
    question: 'Bu kadife gömlek ceketin içine hangi renk tişört ve pantolon yakışır?',
    likedBy: ['aral', 'deniz', 'selin'],
    comments: [
      { authorKey: 'aral', isSuggestion: true, text: 'Ekru tişört + açık bej chino pantolonla yeşilin dokusu çok net ortaya çıkar.' },
      { authorKey: 'selin', isSuggestion: true, text: 'Kırık beyaz tişört ve soluk siyah düz jean de çok dengeli olur.' },
    ],
  },
  {
    authorKey: 'deniz',
    type: 'undecided',
    photoCount: 2,
    hoursAgo: 128,
    caption: 'Kahve tonlarında sonbahar kombinine iki farklı atkı denedim; biri düz ekru, diğeri ekose desenli.',
    question: 'Sade ekru kaşmir atkı mı, yoksa kahve-bej ekose atkı mı?',
    likedBy: ['selin', 'melis', 'defne', 'zeynep'],
    comments: [
      { authorKey: 'defne', isSuggestion: true, text: 'Kombinin geri kalanı düzse ekose atkı çok güzel bir hareket katıyor.' },
      { authorKey: 'melis', isSuggestion: true, text: 'Ekru atkı yüzü daha aydınlık gösteriyor, ben sade olandan yanayım.' },
    ],
  },
  {
    authorKey: 'aral',
    type: 'outfit_request',
    photoCount: 1,
    hoursAgo: 136,
    caption: 'Kısa bir hafta sonu seyahatine tek kabin valiziyle çıkıyorum; 3 gün için birbiriyle karışabilen 5–6 parça seçeceğim.',
    question: 'Kabin valizi için en kurtarıcı kapsül kombin önerileriniz neler?',
    likedBy: ['kaan', 'selin', 'defne'],
    comments: [
      { authorKey: 'selin', isSuggestion: true, text: '1 nötr ceket, 2 pantolon (biri denim biri kumaş), 3 üst (beyaz tişört, gömlek, ince triko) her senaryoyu kurtarır.' },
    ],
  },
  // Gizli hesap (`mira.closet`) gönderileri — yalnızca onaylı takipçilere görünür!
  {
    authorKey: 'mira',
    type: 'daily_outfit',
    photoCount: 1,
    hoursAgo: 10,
    caption: 'Özel hesabımdan küçük bir akşam notu: yumuşak kaşmir hırka, siyah ipek etek ve vintage inci küpeler.',
    question: null,
    likedBy: ['selin', 'melis'],
    comments: [
      { authorKey: 'selin', isSuggestion: false, text: 'İnci küpe detayı hırkayla çok zarif durmuş.' },
    ],
  },
  {
    authorKey: 'mira',
    type: 'styling_question',
    photoCount: 1,
    hoursAgo: 40,
    caption: 'Sütlü kahve kısa trençkotu açık mavi denimle mi yoksa tamamen siyahla mı giysem karar veremedim.',
    question: 'Kısa trençkotla favori alt parçanız hangisi?',
    likedBy: ['selin', 'melis'],
    comments: [
      { authorKey: 'melis', isSuggestion: true, text: 'Yüksek bel açık mavi düz jean ile gün ışığında çok taze duruyor.' },
    ],
  },
];

// 5 aktif story (< 24 saat, 2 tanesi anketli + gerçekçi başlangıç oylarıyla).
export const SEED_STORIES = [
  {
    authorKey: 'selin',
    hoursAgo: 2,
    overlayText: 'Sabah kahvesi öncesi hızlı ayna kontrolü ☕️',
    poll: {
      question: 'Bugünkü kombine hangi çanta daha iyi?',
      options: ['Krem omuz çantası', 'Acı kahve tote'],
      votes: [
        { voterKey: 'defne', optionIndex: 1 },
        { voterKey: 'melis', optionIndex: 1 },
        { voterKey: 'eylul', optionIndex: 0 },
        { voterKey: 'deniz', optionIndex: 1 },
      ],
    },
  },
  {
    authorKey: 'selin',
    hoursAgo: 1,
    overlayText: 'Keten ve triko dokularını karıştırmayı seviyorum.',
    poll: null,
  },
  {
    authorKey: 'defne',
    hoursAgo: 4,
    overlayText: 'Akşam sergisi için ayakkabı seçimi 🖤',
    poll: {
      question: 'Hangisini seçeyim?',
      options: ['Siyah loafer', 'İnce bantlı topuklu', 'Krem babet'],
      votes: [
        { voterKey: 'selin', optionIndex: 0 },
        { voterKey: 'melis', optionIndex: 1 },
        { voterKey: 'eylul', optionIndex: 0 },
        { voterKey: 'aral', optionIndex: 0 },
        { voterKey: 'zeynep', optionIndex: 2 },
      ],
    },
  },
  {
    authorKey: 'melis',
    hoursAgo: 6,
    overlayText: 'Yeni süet çanta gün ışığında çok başka duruyor.',
    poll: null,
  },
  {
    authorKey: 'kaan',
    hoursAgo: 8,
    overlayText: 'Rüzgarlı havada katmanlı giyim şart.',
    poll: null,
  },
];
