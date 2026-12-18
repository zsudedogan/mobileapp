import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { ACTIVE_STYLIST_PROVIDER, StylistProviderMode } from '@/config/ai';
import { StylistError } from '@/services/ai/remoteStylist';
import { StylistHistoryItem, stylistService } from '@/services/ai/stylistService';

export type StylistMessage = {
  id: string;
  role: 'user' | 'stylist';
  text: string;
  suggestions?: string[];
  inspirationQuery?: string;
  source?: 'demo' | 'ai';
  hasImage?: boolean;
  // Yalnızca aktif oturumda önizleme için; geçici dosya yolu AsyncStorage'a kaydedilmez.
  localImageUri?: string;
  createdAt: string;
};

export type StylistInlineError = {
  message: string;
  code?: string;
  retryable: boolean;
};

type FailedAttempt = {
  question: string;
  imageUri?: string;
  postId?: string;
};

type StylistState = {
  messages: StylistMessage[];
  draftInput: string;
  draftPostId: string | null;
  draftImageUri: string | null;
  sending: boolean;
  providerMode: StylistProviderMode;
  photoConsentGranted: boolean;
  error: StylistInlineError | null;
  lastFailedAttempt: FailedAttempt | null;
  setDraftInput: (text: string, postId?: string | null) => void;
  setDraftImageUri: (uri: string | null) => void;
  setProviderMode: (mode: StylistProviderMode) => void;
  setPhotoConsent: (granted: boolean) => void;
  dismissError: () => void;
  sendMessage: (text: string, options?: { imageUri?: string | null; skipAppendUserMessage?: boolean }) => Promise<void>;
  retryLastFailed: () => Promise<void>;
  clearHistory: () => void;
};

const MAX_HISTORY_MESSAGES = 10;

const makeId = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

function toProviderHistory(messages: StylistMessage[]): StylistHistoryItem[] {
  return messages.slice(-MAX_HISTORY_MESSAGES).map((m) => ({
    role: m.role === 'user' ? 'user' : 'assistant',
    text: m.text,
  }));
}

// Sohbet geçmişi ve fotoğraf analizi onayı AsyncStorage'da saklanır;
// konuşma içeriği sunucuda SAKLANMAZ.
export const useStylistStore = create<StylistState>()(
  persist(
    (set, get) => ({
      messages: [],
      draftInput: '',
      draftPostId: null,
      draftImageUri: null,
      sending: false,
      providerMode: ACTIVE_STYLIST_PROVIDER,
      photoConsentGranted: false,
      error: null,
      lastFailedAttempt: null,

      setDraftInput: (text, postId = null) =>
        set({ draftInput: text, draftPostId: postId }),

      setDraftImageUri: (uri) => set({ draftImageUri: uri }),

      setProviderMode: (mode) =>
        set({ providerMode: mode, error: null }),

      setPhotoConsent: (granted) =>
        set((state) => ({
          photoConsentGranted: granted,
          // Onay geri alınırsa ekli taslak fotoğrafı da temizle.
          draftImageUri: granted ? state.draftImageUri : null,
        })),

      dismissError: () => set({ error: null }),

      sendMessage: async (rawText, options) => {
        const question = rawText.trim();
        const imageUri =
          options?.imageUri !== undefined ? options.imageUri : get().draftImageUri;

        if (!question || get().sending) return;

        const postId = get().draftPostId ?? undefined;
        const currentMode = get().providerMode;
        const previousMessages = get().messages;
        const history = toProviderHistory(previousMessages);

        if (!options?.skipAppendUserMessage) {
          const userMessage: StylistMessage = {
            id: makeId('u'),
            role: 'user',
            text: question,
            hasImage: Boolean(imageUri),
            localImageUri: imageUri ?? undefined,
            createdAt: new Date().toISOString(),
          };

          set((state) => ({
            messages: [...state.messages, userMessage],
            draftInput: '',
            draftPostId: null,
            draftImageUri: null,
            sending: true,
            error: null,
            lastFailedAttempt: null,
          }));
        } else {
          set({ sending: true, error: null });
        }

        try {
          const reply = await stylistService.ask({
            question,
            history,
            imageUris: imageUri ? [imageUri] : undefined,
            context: postId ? { postId } : undefined,
            providerOverride: currentMode,
          });

          const stylistMessage: StylistMessage = {
            id: makeId('s'),
            role: 'stylist',
            text: reply.text,
            suggestions: reply.suggestions,
            inspirationQuery: reply.inspirationQuery ?? question,
            source: reply.source,
            createdAt: new Date().toISOString(),
          };

          set((state) => ({
            messages: [...state.messages, stylistMessage],
            sending: false,
            error: null,
            lastFailedAttempt: null,
          }));
        } catch (err) {
          // Uzak çağrı başarısız olursa ASLA sessizce demo moda düşme; hatayı açıkça göster.
          const inlineError: StylistInlineError =
            err instanceof StylistError
              ? { message: err.message, code: err.code, retryable: err.retryable }
              : {
                  message:
                    err instanceof Error && err.message
                      ? err.message
                      : 'Şu an yanıt üretilirken bir sorun oluştu. Lütfen tekrar dene.',
                  retryable: true,
                };

          set({
            sending: false,
            error: inlineError,
            lastFailedAttempt: {
              question,
              imageUri: imageUri ?? undefined,
              postId,
            },
          });
        }
      },

      retryLastFailed: async () => {
        const failed = get().lastFailedAttempt;
        if (!failed || get().sending) return;

        // Son başarısız soru zaten sohbete eklendiği için tekrar eklemeden yalnızca isteği yenile.
        await get().sendMessage(failed.question, {
          imageUri: failed.imageUri ?? null,
          skipAppendUserMessage: true,
        });
      },

      clearHistory: () =>
        set({
          messages: [],
          sending: false,
          error: null,
          lastFailedAttempt: null,
          draftImageUri: null,
        }),
    }),
    {
      name: 'stylist-chat-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        // Geçici localImageUri kalıcı diske yazılmaz; hasImage korunur.
        messages: state.messages.map(({ localImageUri: _unused, ...rest }) => rest),
        photoConsentGranted: state.photoConsentGranted,
      }),
    },
  ),
);
