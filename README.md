# Stilo — Moda & Kombin Odaklı Sosyal Medya Mobil Uygulaması

**Stilo**, kullanıcıların günlük kombinlerini paylaştığı, kararsız kaldığı parçalar hakkında fikir aldığı, kombin önerileri istediği ve moda üzerinden etkileşim kurduğu minimalist bir sosyal medya mobil uygulamasıdır (**Expo + React Native + TypeScript + Supabase**).

---

## Özellikler

- **Hesap & Gizlilik (Supabase Auth + RLS):**
  - E-posta / şifre ile kayıt ve giriş, kalıcı oturum
  - Profil düzenleme (kullanıcı adı, görünen ad, biyografi, profil fotoğrafı)
  - **Herkese açık / Gizli hesap** ayarı (gizli hesaplarda gönderi ve story'ler yalnızca onaylı takipçilere görünür)
  - Takip / Takipten çık, takip istekleri onay/red, takipçi ve takip edilen listeleri
- **Ana Akış (Home):**
  - Takip edilen hesapların gönderileri, aşağı çekerek yenileme, sonsuz kaydırma, iskelet yükleme
  - 4 gönderi türü: *Günlük kombin*, *Kombin önerisi isteme*, *Parça kombinleme sorusu*, *Kararsızım*
  - Beğeni (çift dokunuşla kalp animasyonu dâhil), yorum ve **Kombin önerisi** etiketli yorumlar
  - Kendi gönderisini düzenleme / silme, kendi yorumunu silme
  - Canlı hava durumu kartı (**Open-Meteo** + konum izni; izin yoksa varsayılan İstanbul) ve tek dokunuşla **"Ne giysem?"** stilist kısayolu
- **Story & Tam Ekran Kamera:**
  - Ana akışta sol kenardan sağa kaydırarak, üst bardan veya profil fotoğrafındaki `+` rozetinden açılan tam ekran Story kamerası (`expo-camera`)
  - Flaş, ön/arka kamera geçişi, galeriden seçim, iki parmakla yakınlaştırma/konumlandırma (kırparak kaydetme), metin ekleme (`Aa`) ve **2–4 seçenekli anket**
  - 24 saatlik otomatik süre, görülme durumu, canlı oy yüzdeleri ve kendi story'sini silme
- **Keşfet (Explore):**
  - Türkçe karakter destekli canlı kullanıcı arama
  - Önerilen kullanıcılar (hızlı takip / istek) ve 2 sütunlu masonry kombin keşfi (tür filtreli)
- **Gönderi Oluşturma (Create):**
  - Galeriden çoklu fotoğraf seçimi (1–4 görsel), istemci tarafı boyutlandırma/sıkıştırma, yükleme ilerleme çubuğu ve tekrar dene desteği
- **Kombin İlhamı (Stilo Seçkisi):**
  - Soru içeren gönderilerin detayında ve AI Stylist yanıtlarının altında açılan 2 sütunlu masonry ilham alanı
  - Gönderi metninden Türkçe renk/parça anahtar kelimelerini çıkarır, topluluktaki açık kombinleri skorlayarak sunar, tam ekran önizleme ve doğrudan gönderiye gitme imkânı verir *(Pinterest bağlantısı yoktur)*
- **AI Stylist:**
  - Parça kombinleme, renk uyumu, ayakkabı, aksesuar, ortam (ofis, akşam yemeği, kampüs, hafta sonu) ve canlı hava durumuna göre kombin önerileri
  - Konuşma bağlamını hatırlayan takip sorusu çipleri ve yanıt altında tek dokunuşla açılan **İlham görselleri**
  - Varsayılan olarak ücretsiz **Demo Stilist** (kural tabanlı + canlı hava durumu) çalışır; gerçek yapay zekâ entegrasyonu için `supabase/functions/stylist` Edge Function ve `ai_usage` hız sınırı altyapısı hazırdır

---

## Teknoloji Yığını

- **Mobil:** Expo SDK 58, React Native, TypeScript, Expo Router, Zustand
- **Görsel & Medya:** `expo-image`, `expo-image-picker`, `expo-image-manipulator`, `expo-camera`
- **Tasarım:** Minimalist krem/bej/soft kahverengi/siyah palet, *Cormorant Garamond* (başlık) + *Jost* (metin) tipografi, `@expo/vector-icons`
- **Backend:** Supabase (PostgreSQL, Auth, özel Storage bucket'ları, imzalı URL'ler, Row Level Security ve RPC fonksiyonları)
- **Hava Durumu:** Open-Meteo (ücretsiz, anahtarsız) + `expo-location`

---

## Kurulum ve Çalıştırma

1. Bağımlılıkları yükle:
   ```bash
   npm install
   ```
2. `.env.example` dosyasını `.env` olarak kopyala ve kendi Supabase proje bilgilerini gir:
   ```env
   EXPO_PUBLIC_SUPABASE_URL=https://PROJE_REF.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=SUPABASE_ANON_VEYA_PUBLISHABLE_KEY
   ```
3. `supabase/migrations/` altındaki SQL dosyalarını sırasıyla (`001` → `009`) Supabase SQL Editor üzerinde çalıştır.
4. Uygulamayı başlat ve telefonundaki **Expo Go** ile QR kodu tara:
   ```bash
   npx expo start -c
   ```

> **Not:** Demo verisi doldurmak için `scripts/seed/seed.mjs` yerel yardımcı betiği kullanılabilir (`SUPABASE_SERVICE_ROLE_KEY` hiçbir zaman koda veya repoya yazılmaz).
