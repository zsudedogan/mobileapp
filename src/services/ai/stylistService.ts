import { ACTIVE_STYLIST_PROVIDER } from '@/config/ai';
import { DemoStylistProvider, needsWeatherContext } from '@/services/ai/demoStylist';
import { weatherService } from '@/services/weatherService';
import type { WeatherData } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// AI STYLIST SERVİS ARAYÜZÜ
//
// GERÇEK AI ENTEGRASYONU NOTU:
// İleride gerçek bir yapay zekâ modeline geçildiğinde ekranlar ve store
// değişmez; yalnızca `StylistProvider` arayüzünü uygulayan yeni bir provider
// eklenip `src/config/ai.ts` üzerinden aktif edilir.
//
// GÜVENLİK KURALI:
// AI API anahtarları ASLA mobil uygulama paketine (client kodu veya .env)
// konmamalıdır. Gerçek AI çağrıları mutlaka kendi sunucu katmanımızdan
// (ör. Supabase Edge Function) geçmelidir.
// ─────────────────────────────────────────────────────────────────────────────

export type StylistContext = {
  weather?: WeatherData | null;
  weatherError?: boolean;
  postId?: string;
};

export type StylistRequest = {
  question: string;
  context?: StylistContext;
  // Bugün kullanılmaz; ileride fotoğraf analizi eklendiğinde görsel URI'lerini taşır.
  imageUris?: string[];
};

export type StylistReply = {
  text: string;
  suggestions?: string[];
  source: 'demo' | 'ai';
};

export interface StylistProvider {
  ask(request: StylistRequest): Promise<StylistReply>;
}

const demoProvider = new DemoStylistProvider();

function getActiveProvider(): StylistProvider {
  // Şimdilik yalnızca demo provider uygulanmıştır; gerçek AI provider'ı backend
  // (ör. Supabase Edge Function) hazır olunca buraya bağlanacaktır.
  if (ACTIVE_STYLIST_PROVIDER === 'demo') {
    return demoProvider;
  }
  return demoProvider;
}

export const stylistService: StylistProvider = {
  async ask(request) {
    let context: StylistContext = { ...(request.context ?? {}) };

    // Hava durumu veya "bugün" içeren sorularda Adım 3'teki gerçek weatherService çağrılır.
    if (needsWeatherContext(request.question) && context.weather === undefined) {
      try {
        context.weather = await weatherService.getCurrentWeather();
      } catch {
        context.weather = null;
        context.weatherError = true;
      }
    }

    return getActiveProvider().ask({
      ...request,
      context,
    });
  },
};
