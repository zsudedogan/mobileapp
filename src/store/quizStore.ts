import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { formatWeatherSummary, outfitRecommender } from '@/services/quiz';
import type { QuizAnswers, QuizHistoryEntry, WeatherInput } from '@/types/quiz';

const MAX_HISTORY_ENTRIES = 5;

const makeId = () =>
  `quiz_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

type QuizState = {
  // Son 5 test sonucu AsyncStorage'da saklanır (tarih, cevaplar, hava özeti, 3 kombin).
  history: QuizHistoryEntry[];
  // Şu an görüntülenen aktif sonuç (uygulama yeniden açılınca history[0]'dan yüklenir).
  activeResult: QuizHistoryEntry | null;
  hydrated: boolean;
  loadingAlternatives: boolean;
  setHydrated: (hydrated: boolean) => void;
  generateAndSaveResult: (answers: QuizAnswers, weather: WeatherInput) => Promise<QuizHistoryEntry>;
  loadMoreAlternatives: () => Promise<QuizHistoryEntry | null>;
  selectLatestResult: () => QuizHistoryEntry | null;
};

export const useQuizStore = create<QuizState>()(
  persist(
    (set, get) => ({
      history: [],
      activeResult: null,
      hydrated: false,
      loadingAlternatives: false,

      setHydrated: (hydrated) => set({ hydrated }),

      generateAndSaveResult: async (answers, weather) => {
        const recommendations = await outfitRecommender.recommend(answers, weather, {
          pageOffset: 0,
        });

        const entry: QuizHistoryEntry = {
          id: makeId(),
          createdAt: new Date().toISOString(),
          answers,
          weatherSummary: formatWeatherSummary(weather),
          weather,
          outfitNames: recommendations.map((r) => r.name),
          recommendations,
          pageOffset: 0,
        };

        set((state) => ({
          activeResult: entry,
          history: [entry, ...state.history].slice(0, MAX_HISTORY_ENTRIES),
        }));

        return entry;
      },

      loadMoreAlternatives: async () => {
        const current = get().activeResult ?? get().history[0] ?? null;
        if (!current || get().loadingAlternatives) return null;

        set({ loadingAlternatives: true });
        try {
          const nextOffset = (current.pageOffset + 1) % 4;
          const recommendations = await outfitRecommender.recommend(
            current.answers,
            current.weather,
            { pageOffset: nextOffset },
          );

          const updated: QuizHistoryEntry = {
            ...current,
            outfitNames: recommendations.map((r) => r.name),
            recommendations,
            pageOffset: nextOffset,
          };

          set((state) => {
            const nextHistory = state.history.map((item) =>
              item.id === updated.id ? updated : item,
            );
            return {
              activeResult: updated,
              history: nextHistory.length > 0 ? nextHistory : [updated],
              loadingAlternatives: false,
            };
          });

          return updated;
        } catch {
          set({ loadingAlternatives: false });
          return null;
        }
      },

      selectLatestResult: () => {
        const latest = get().activeResult ?? get().history[0] ?? null;
        if (latest && get().activeResult?.id !== latest.id) {
          set({ activeResult: latest });
        }
        return latest;
      },
    }),
    {
      name: 'stilo-mood-quiz-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        history: state.history.slice(0, MAX_HISTORY_ENTRIES),
      }),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.setHydrated(true);
          if (!state.activeResult && state.history.length > 0) {
            state.selectLatestResult();
          }
        }
      },
    },
  ),
);
