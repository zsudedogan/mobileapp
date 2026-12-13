# Stilo Tohum (Seed) Veri Betiği Rehberi

Bu betik, sunum sırasında platformun canlı ve dolu görünmesi için **9 demo kullanıcı** (1'i gizli hesap: `@mira.closet`), **24 kombin gönderisi** (4 türün hepsi, çoklu fotoğraflı), gerçekçi Türkçe yorumlar/öneriler, beğeniler ve **5 aktif story** (2'si anketli ve oylu) oluşturur.

> **Güvenlik Kuralı:** `SUPABASE_SERVICE_ROLE_KEY` anahtarını **ASLA** `.env` dosyasına, mobil uygulama koduna, GitHub'a veya sohbete yazma! Yalnızca terminalde bu betiği çalıştırırken ortam değişkeni olarak ver.

---

## Gereksinimler
- **Node.js 20+** (Mac'inde zaten yüklü; `node -v` ile kontrol edebilirsin).
- **Ek paket kurulumu gerekmez** (`@supabase/supabase-js` projede zaten kurulu, görsel küçültme macOS yerleşik `sips` aracıyla yapılır).

---

## Adım Adım Çalıştırma

### 1. Fotoğrafları Ekle
Kendi çektiğin veya lisanslı/telifsiz 10–25 adet kombin fotoğrafını (`.jpg`, `.png`, `.webp` veya `.heic`) şu klasöre kopyala:
```
~/fashion-app/scripts/seed/images/
```
*(Bu klasör `.gitignore` içindedir; GitHub'a gönderilmez.)*

### 2. Tek Seferlik SQL Yardımcısını Çalıştır
`supabase/migrations/008_seed_poll_helper.sql` dosyasını Supabase Panel → **SQL Editor** içinde çalıştır (anketlerin 2–4 seçenek kuralıyla tek işlemde eklenmesini sağlar; yalnızca `service_role` erişebilir).

### 3. `service_role` (Secret) Anahtarını Al
Supabase Panel → **Project Settings → API Keys** bölümünden `service_role` (veya `secret` key) değerini kopyala.

### 4. Tohum Betiğini Çalıştır
Mac Terminal'de (Expo çalışıyorsa `Cmd + T` ile yeni sekme aç):
```bash
cd ~/fashion-app
SUPABASE_SERVICE_ROLE_KEY="BURAYA_SERVICE_ROLE_ANAHTARINI_YAPISTIR" node scripts/seed/seed.mjs
```

Eğer birden fazla gerçek test hesabın varsa ve belirli bir hesabın demo kullanıcıları takip etmesini istiyorsan:
```bash
SUPABASE_SERVICE_ROLE_KEY="BURAYA_SERVICE_ROLE_ANAHTARINI_YAPISTIR" \
SEED_VIEWER_EMAIL="kendi@epostan.com" \
node scripts/seed/seed.mjs
```

---

## Temizleme ve Sunum Günü Güncelleme

### Tohum veriyi tamamen sıfırlayıp yeniden yükle (`--reset`)
Yalnızca `@stilo-demo.local` uzantılı demo hesapları ve onların Storage dosyalarını temizler; **senin gerçek hesaplarına dokunmaz**:
```bash
SUPABASE_SERVICE_ROLE_KEY="..." node scripts/seed/seed.mjs --reset
```

### Sunum Günü Story'leri Canlı Tut (`--refresh-stories`)
Story'ler 24 saat sonra otomatik kaybolur. Sunum sabahı story'lerin yeniden son 1–5 saatte paylaşılmış gibi canlı görünmesi için:
```bash
SUPABASE_SERVICE_ROLE_KEY="..." node scripts/seed/seed.mjs --refresh-stories
```
