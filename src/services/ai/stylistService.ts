import { ACTIVE_STYLIST_PROVIDER, StylistProviderMode } from '@/config/ai';
import { DemoStylistProvider, needsWeatherContext } from '@/services/ai/demoStylist';
import { RemoteStylistProvider } from '@/services/ai/remoteStylist';
import { weatherService } from '@/services/weatherService';
import type { WeatherData } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// AI STYLIST SERVİS ARAYÜZÜ
// Ekranlar yalnızca bu servisi çağırır; sağlayıcı seçimi (`remote` | `demo`)
// merkezi olarak burada yönetilir. Uzak çağrı başarısız olursa ASLA sessizce
// demoya düşülmez; kullanıcı isterse arayüzden açıkça demo moda geçebilir.
// ─────────────────────────────────────────────────────────────────────────────

export type StylistHistoryItem = {
  role: 'user' | 'assistant';
  text: string;
};

export type StylistContext = {
  weather?: WeatherData | null;
  weatherError?: boolean;
  postId?: string;
};

export type StylistRequest = {
  question: string;
  context?: StylistContext;
  imageUris?: string[];
  history?: StylistHistoryItem[];
  providerOverride?: StylistProviderMode;
};

export type StylistReply = {
  text: string;
  suggestions?: string[];
  inspirationQuery?: string;
  source: 'demo' | 'ai';
};

export interface StylistProvider {
  ask(request: StylistRequest): Promise<StylistReply>;
}

const demoProvider = new DemoStylistProvider();
const remoteProvider = new RemoteStylistProvider();

function resolveProvider(mode: StylistProviderMode): StylistProvider {
  return mode === 'demo' ? demoProvider : remoteProvider;
}

export const stylistService: StylistProvider & {
  getDefaultProviderMode: () => StylistProviderMode;
} = {
  getDefaultProviderMode: () => ACTIVE_STYLIST_PROVIDER,

  async ask(request) {
    let context: StylistContext = { ...(request.context ?? {}) };

    // Hava durumu veya "bugün" içeren sorularda gerçek weatherService çağrılır.
    // Veri alınamazsa weatherError = true işaretlenir; stilist uydurmak yerine dürüstçe söyler.
    if (needsWeatherContext(request.question) && context.weather === undefined) {
      try {
        context.weather = await weatherService.getCurrentWeather();
      } catch {
        context.weather = null;
        context.weatherError = true;
      }
    }

    const mode = request.providerOverride ?? ACTIVE_STYLIST_PROVIDER;
    return resolveProvider(mode).ask({
      ...request,
      context,
    });
  },
};
