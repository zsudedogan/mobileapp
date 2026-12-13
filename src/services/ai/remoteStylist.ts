import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { StylistProvider, StylistReply, StylistRequest } from '@/services/ai/stylistService';
import { prepareJpegBase64 } from '@/utils/imageUpload';

// ─────────────────────────────────────────────────────────────────────────────
// UZAK AI STYLIST SAĞLAYICISI (Supabase Edge Function: `stylist`)
// API anahtarı istemcide bulunmaz. Tüm istekler giriş yapmış kullanıcının JWT'si
// ile `stylist` Edge Function'ına gider. Hata durumunda ASLA sessizce demo moda
// düşülmez; anlaşılır Türkçe hata fırlatılır.
// ─────────────────────────────────────────────────────────────────────────────

const MAX_STYLIST_IMAGE_DIMENSION = 1024;
const STYLIST_IMAGE_COMPRESS = 0.7;
const MAX_STYLIST_IMAGE_BYTES = 2_400_000;
const MAX_HISTORY_TO_SEND = 10;

export type StylistErrorCode =
  | 'AUTH'
  | 'RATE_LIMITED'
  | 'NETWORK'
  | 'VALIDATION'
  | 'CONFIG'
  | 'SERVER';

export class StylistError extends Error {
  readonly code: StylistErrorCode;
  readonly retryable: boolean;

  constructor(message: string, code: StylistErrorCode, retryable: boolean) {
    super(message);
    this.name = 'StylistError';
    this.code = code;
    this.retryable = retryable;
  }
}

type EdgeStylistResponse = {
  text?: string;
  suggestions?: string[];
  source?: 'ai' | 'demo';
  error?: string;
  code?: string;
};

async function extractHttpErrorPayload(
  err: FunctionsHttpError,
): Promise<{ status: number; error?: string; code?: string }> {
  const response = err.context as Response | undefined;
  const status = typeof response?.status === 'number' ? response.status : 500;
  if (!response) return { status };

  try {
    const parsed = (await response.clone().json()) as { error?: string; code?: string };
    return {
      status,
      error: typeof parsed?.error === 'string' ? parsed.error : undefined,
      code: typeof parsed?.code === 'string' ? parsed.code : undefined,
    };
  } catch {
    return { status };
  }
}

export class RemoteStylistProvider implements StylistProvider {
  async ask(request: StylistRequest): Promise<StylistReply> {
    if (!isSupabaseConfigured) {
      throw new StylistError(
        'Supabase bağlantısı yapılandırılmamış.',
        'CONFIG',
        false,
      );
    }

    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session?.access_token) {
      throw new StylistError(
        'Yapay zekâ stilistini kullanmak için giriş yapmalısın.',
        'AUTH',
        false,
      );
    }

    // İsteğe bağlı tek fotoğrafı göndermeden önce ≤1024px JPEG (~0.7) olarak küçült.
    let encodedImage: { base64: string; mimeType: 'image/jpeg' } | undefined;
    const firstImageUri = request.imageUris?.[0];
    if (firstImageUri) {
      try {
        const prepared = await prepareJpegBase64(firstImageUri, {
          maxDimension: MAX_STYLIST_IMAGE_DIMENSION,
          compress: STYLIST_IMAGE_COMPRESS,
        });
        if (prepared.byteLength > MAX_STYLIST_IMAGE_BYTES) {
          throw new StylistError(
            'Fotoğraf boyutu çok büyük. Daha küçük bir fotoğraf seç.',
            'VALIDATION',
            false,
          );
        }
        encodedImage = {
          base64: prepared.base64,
          mimeType: prepared.mimeType,
        };
      } catch (err) {
        if (err instanceof StylistError) throw err;
        throw new StylistError(
          'Fotoğraf analiz için hazırlanamadı. Başka bir fotoğraf seçip tekrar dene.',
          'VALIDATION',
          false,
        );
      }
    }

    const history = (request.history ?? [])
      .slice(-MAX_HISTORY_TO_SEND)
      .filter((item) => item.text.trim().length > 0)
      .map((item) => ({
        role: item.role,
        text: item.text.trim().slice(0, 1000),
      }));

    const weather = request.context?.weather
      ? {
          city: request.context.weather.city,
          temperatureC: request.context.weather.temperatureC,
          condition: request.context.weather.condition,
          isDay: request.context.weather.isDay,
          isDefaultLocation: request.context.weather.isDefaultLocation,
        }
      : undefined;

    const { data, error } = await supabase.functions.invoke<EdgeStylistResponse>('stylist', {
      body: {
        question: request.question.trim(),
        history,
        image: encodedImage,
        weather,
        weatherUnavailable: Boolean(request.context?.weatherError),
      },
    });

    if (error) {
      if (error instanceof FunctionsHttpError) {
        const { status, error: serverMsg, code } = await extractHttpErrorPayload(error);

        if (status === 429 || code === 'RATE_LIMITED') {
          throw new StylistError(
            serverMsg || 'Bugünkü stilist hakkını kullandın, yarın tekrar dene.',
            'RATE_LIMITED',
            false,
          );
        }
        if (status === 401 || code === 'UNAUTHORIZED') {
          throw new StylistError(
            serverMsg || 'Oturumun doğrulanamadı. Çıkış yapıp tekrar giriş yap.',
            'AUTH',
            false,
          );
        }
        if (status === 400 || status === 413 || code === 'VALIDATION') {
          throw new StylistError(
            serverMsg || 'İstek geçersiz. Mesajını veya fotoğrafını kontrol edip tekrar dene.',
            'VALIDATION',
            false,
          );
        }
        if (code === 'AI_NOT_CONFIGURED' || code === 'SERVER_CONFIG') {
          throw new StylistError(
            serverMsg || 'Yapay zekâ servisi henüz yapılandırılmamış.',
            'CONFIG',
            false,
          );
        }

        throw new StylistError(
          serverMsg || 'Stilist servisi şu an yanıt veremiyor. Birazdan tekrar dene.',
          'SERVER',
          true,
        );
      }

      if (error instanceof FunctionsFetchError) {
        throw new StylistError(
          'İnternet bağlantısı kurulamadı. Bağlantını kontrol edip tekrar dene.',
          'NETWORK',
          true,
        );
      }

      if (error instanceof FunctionsRelayError) {
        throw new StylistError(
          'Stilist sunucusuna şu an ulaşılamıyor. Birazdan tekrar dene.',
          'SERVER',
          true,
        );
      }

      throw new StylistError(
        'Stiliste bağlanırken beklenmeyen bir sorun oluştu. Tekrar dene.',
        'SERVER',
        true,
      );
    }

    if (!data || typeof data.text !== 'string' || !data.text.trim()) {
      throw new StylistError(
        'Stilistten geçerli bir yanıt alınamadı. Lütfen tekrar dene.',
        'SERVER',
        true,
      );
    }

    const suggestions = Array.isArray(data.suggestions)
      ? data.suggestions
          .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
          .slice(0, 3)
      : undefined;

    return {
      text: data.text.trim(),
      suggestions,
      source: 'ai',
    };
  }
}
