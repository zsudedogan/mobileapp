# Stilo AI Stylist — Supabase Edge Function

Bu Edge Function (`stylist`), mobil uygulamadan gelen kombin sorularını ve isteğe bağlı tek kombin fotoğrafını doğrular, günlük kullanım limitini (`public.ai_usage`) kontrol eder ve yapay zekâ sağlayıcısından (varsayılan: Anthropic Claude Messages API) Türkçe stilist yanıtı üretir.

> **Güvenlik kuralı:** Yapay zekâ API anahtarı (`AI_API_KEY`) **ASLA** mobil uygulamaya, `.env` dosyasına, GitHub reposuna veya sohbete konmaz. Yalnızca Supabase Edge Function **Secrets** içinde tutulur.

---

## 1. Ön Koşul: Veritabanı Migration'ı

Önce `supabase/migrations/007_ai_usage_rate_limit.sql` dosyasını Supabase SQL Editor'da çalıştırın (`public.ai_usage` tablosu, RLS ve `consume_ai_usage` / `refund_ai_usage` RPC'leri).

---

## 2. Gerekli ve İsteğe Bağlı Secret Değişkenleri

| Secret Adı | Zorunlu | Varsayılan | Açıklama |
|---|---|---|---|
| `AI_API_KEY` | **Evet** | — | Anthropic Console'dan oluşturulan API anahtarı (`sk-ant-...`). |
| `AI_MODEL` | **Evet** | — | Güncel Claude model kimliği. **Koda gömülü değildir;** resmi Anthropic model listesinden doğrulayıp seçin: https://docs.anthropic.com/en/docs/about-claude/models |
| `AI_PROVIDER` | Hayır | `anthropic` | Sağlayıcı kimliği. |
| `AI_API_VERSION` | Hayır | `2023-06-01` | Anthropic `anthropic-version` başlığı (resmi API dokümanından doğrulayın). |
| `AI_DAILY_TEXT_LIMIT` | Hayır | `30` | Kullanıcı başına günlük toplam istek sınırı (UTC gün). |
| `AI_DAILY_IMAGE_LIMIT` | Hayır | `10` | Kullanıcı başına günlük fotoğraflı istek sınırı (UTC gün). |
| `AI_MAX_TOKENS` | Hayır | `650` | Modelin üretebileceği en fazla çıktı token sayısı. |
| `AI_TIMEOUT_MS` | Hayır | `25000` | Sağlayıcı zaman aşımı (milisaniye). |

*(Not: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` Supabase tarafından Edge Function ortamına otomatik enjekte edilir.)*

---

## 3. Mac (zsh) Üzerinden Supabase CLI ile Kurulum ve Dağıtım

> Komut sözdizimi CLI sürümüne göre küçük değişiklikler gösterebilir. Güncel CLI referansı: https://supabase.com/docs/guides/cli

```bash
# 1) Homebrew ile Supabase CLI kur
brew install supabase/tap/supabase

# 2) Supabase hesabına giriş yap
supabase login

# 3) Proje klasöründe projeyi bağla (ref: rvrtcetmheegedoqpppn)
cd ~/fashion-app
supabase link --project-ref rvrtcetmheegedoqpppn

# 4) Secret'ları ayarla (ANAHTARI TERMİNALDE KENDİN YAZ, SOHBETE YAPIŞTIRMA!)
# AI_MODEL değerini https://docs.anthropic.com/en/docs/about-claude/models sayfasından doğrula.
supabase secrets set AI_API_KEY="sk-ant-BURAYA-KENDI-ANAHTARIN"
supabase secrets set AI_MODEL="RESMI-DOKUMANDAN-GUNCEL-MODEL-ADI"
supabase secrets set AI_DAILY_TEXT_LIMIT="30"
supabase secrets set AI_DAILY_IMAGE_LIMIT="10"

# 5) Fonksiyonu dağıt
supabase functions deploy stylist
```

### Alternatif: Supabase Web Panelinden Oluşturma
CLI kurmak istemezseniz:
1. Supabase Dashboard → **Edge Functions** → **Deploy a new function** → **Via Editor** (ad: `stylist`).
2. `supabase/functions/stylist/index.ts` içeriğini yapıştırıp **Deploy** deyin.
3. **Edge Functions → Secrets** bölümünden `AI_API_KEY` ve `AI_MODEL` (isteğe bağlı `AI_DAILY_TEXT_LIMIT`, `AI_DAILY_IMAGE_LIMIT`) değerlerini ekleyin.

---

## 4. Resmi Dokümandan Doğrulanması Gereken Kritik Noktalar

1. **JWT Doğrulama (`verify_jwt` vs ES256 Asimetrik JWT):**
   - Yeni Supabase projeleri asimetrik JWT (`ES256`) kullanabilmektedir. Fonksiyonumuz zaten **içeride her istekte `supabase.auth.getUser(token)` ile kullanıcıyı doğrular** ve oturumsuz istekleri `401` ile reddeder.
   - Eğer dağıtım sonrası geçerli bir kullanıcı oturumuyla istek attığınızda Supabase ağ geçidi (gateway) `Invalid JWT` (401) döndürürse, güncel [Supabase Edge Functions Auth dokümanını](https://supabase.com/docs/guides/functions/auth) kontrol edip fonksiyonu `supabase functions deploy stylist --no-verify-jwt` (veya panelde *Verify JWT* kapalı) olarak dağıtın. Fonksiyon içi `auth.getUser(token)` kontrolü oturumsuz erişimi engellemeye devam eder.
2. **Anthropic Messages API & Model Adı:**
   - Uç nokta (`https://api.anthropic.com/v1/messages`), başlıklar (`x-api-key`, `anthropic-version`), base64 görsel bloğu ve güncel vision destekli model adları için: https://docs.anthropic.com/en/api/messages ve https://docs.anthropic.com/en/docs/about-claude/models

---

## 5. Terminalden Hızlı Test Örneği

```bash
# Oturumsuz test — 401 dönmeli:
curl -i -X POST "https://rvrtcetmheegedoqpppn.supabase.co/functions/v1/stylist" \
  -H "Content-Type: application/json" \
  -d '{"question":"Beyaz gömlekle ne giyeyim?"}'

# Giriş yapmış kullanıcı JWT'si ile test — 200 ve {"text":...,"suggestions":[...],"source":"ai"} dönmeli:
curl -i -X POST "https://rvrtcetmheegedoqpppn.supabase.co/functions/v1/stylist" \
  -H "Content-Type: application/json" \
  -H "apikey: <PUBLISHABLE_KEY>" \
  -H "Authorization: Bearer <KULLANICI_ACCESS_TOKEN>" \
  -d '{"question":"Bej trençkot altına hangi ayakkabı gider?"}'
```

---

## 6. Sorun Giderme

- **`401 Unauthorized` / `Invalid JWT`**: Kullanıcının giriş yaptığından emin olun; proje asimetrik JWT kullanıyorsa Bölüm 4'teki `--no-verify-jwt` notunu kontrol edin.
- **`503 Yapay zekâ servisi henüz yapılandırılmamış`**: `supabase secrets list` ile `AI_API_KEY` ve `AI_MODEL` secret'larının tanımlı olduğunu doğrulayın.
- **`502 Stilist servisi şu an yanıt veremiyor`**: `AI_MODEL` adının Anthropic dokümanındaki güncel, vision destekli model kimliğiyle birebir eşleştiğini ve Anthropic hesabında kredi/limit bulunduğunu kontrol edin (`supabase functions logs stylist`).
- **`429 Bugünkü stilist hakkını kullandın`**: Günlük limiti test etmek için geçici olarak `supabase secrets set AI_DAILY_TEXT_LIMIT="2"` yapıp test sonrası `"30"`a geri alabilirsiniz.
