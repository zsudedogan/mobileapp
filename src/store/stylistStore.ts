import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { stylistService } from '@/services/ai/stylistService';

export type StylistMessage = {
  id: string;
  role: 'user' | 'stylist';
  text: string;
  suggestions?: string[];
  source?: 'demo' | 'ai';
  createdAt: string;
};

type StylistState = {
  messages: StylistMessage[];
  draftInput: string;
  draftPostId: string | null;
  sending: boolean;
  setDraftInput: (text: string, postId?: string | null) => void;
  sendMessage: (text: string) => Promise<void>;
  clearHistory: () => void;
};

const makeId = (prefix: string) =>
  `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

// Sohbet geçmişi AsyncStorage'da saklanır; uygulama yeniden açılınca korunur.
export const useStylistStore = create<StylistState>()(
  persist(
    (set, get) => ({
      messages: [],
      draftInput: '',
      draftPostId: null,
      sending: false,

      setDraftInput: (text, postId = null) =>
        set({ draftInput: text, draftPostId: postId }),

      sendMessage: async (rawText) => {
        const question = rawText.trim();
        if (!question || get().sending) return;

        const postId = get().draftPostId ?? undefined;
        const userMessage: StylistMessage = {
          id: makeId('u'),
          role: 'user',
          text: question,
          createdAt: new Date().toISOString(),
        };

        set((state) => ({
          messages: [...state.messages, userMessage],
          draftInput: '',
          draftPostId: null,
          sending: true,
        }));

        try {
          const reply = await stylistService.ask({
            question,
            context: postId ? { postId } : undefined,
          });

          const stylistMessage: StylistMessage = {
            id: makeId('s'),
            role: 'stylist',
            text: reply.text,
            suggestions: reply.suggestions,
            source: reply.source,
            createdAt: new Date().toISOString(),
          };

          set((state) => ({
            messages: [...state.messages, stylistMessage],
            sending: false,
          }));
        } catch {
          const errorMessage: StylistMessage = {
            id: makeId('s'),
            role: 'stylist',
            text: 'Şu an yanıt üretilirken bir sorun oluştu. Lütfen tekrar dene.',
            source: 'demo',
            createdAt: new Date().toISOString(),
          };
          set((state) => ({
            messages: [...state.messages, errorMessage],
            sending: false,
          }));
        }
      },

      clearHistory: () => set({ messages: [], sending: false }),
    }),
    {
      name: 'stylist-chat-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ messages: state.messages }),
    },
  ),
);
