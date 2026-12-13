import { create } from 'zustand';
import { storyService } from '@/services/storyService';
import type { Poll, PollResult, StoryRing } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// STORY & ANKET DURUM YÖNETİMİ (Zustand + Supabase storyService)
// Görüldü durumu ve oylar artık sunucuda tutulur (AsyncStorage kullanılmaz).
// Oy verme iyimser (optimistic) güncellenir; sunucu hatasında eski haline döner.
// ─────────────────────────────────────────────────────────────────────────────

type StoryState = {
  rings: StoryRing[];
  loading: boolean;
  pollResultsByPollId: Record<string, PollResult>;
  loadRings: (viewerId: string) => Promise<void>;
  markSeen: (viewerId: string, storyId: string) => Promise<void>;
  loadPollResult: (viewerId: string, poll: Poll, ownerId: string) => Promise<PollResult>;
  votePoll: (viewerId: string, storyId: string, pollId: string, optionId: string) => Promise<PollResult | null>;
  deleteStory: (storyId: string, imagePath?: string) => Promise<void>;
  reset: () => void;
};

function sortRingsWithSelfFirst(rings: StoryRing[]): StoryRing[] {
  const selfRing = rings.find((r) => r.isSelf);
  const others = rings
    .filter((r) => !r.isSelf)
    .sort((a, b) => {
      if (a.hasUnseen !== b.hasUnseen) return a.hasUnseen ? -1 : 1;
      const timeA = a.latestCreatedAt ? new Date(a.latestCreatedAt).getTime() : 0;
      const timeB = b.latestCreatedAt ? new Date(b.latestCreatedAt).getTime() : 0;
      return timeB - timeA;
    });
  return selfRing ? [selfRing, ...others] : others;
}

export const useStoryStore = create<StoryState>()((set, get) => ({
  rings: [],
  loading: false,
  pollResultsByPollId: {},

  loadRings: async (viewerId) => {
    set({ loading: true });
    try {
      const rings = await storyService.getStoryRings(viewerId);
      set({ rings, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  markSeen: async (viewerId, storyId) => {
    // İyimser güncelleme: halka anında görüldü olarak solsun.
    set((state) => {
      const updated = state.rings.map((ring) => {
        const hasTarget = ring.stories.some((s) => s.id === storyId);
        if (!hasTarget) return ring;

        const nextStories = ring.stories.map((s) =>
          s.id === storyId ? { ...s, seen: true } : s,
        );
        return {
          ...ring,
          stories: nextStories,
          hasUnseen: nextStories.some((s) => !s.seen),
        };
      });

      return { rings: sortRingsWithSelfFirst(updated) };
    });

    try {
      await storyService.markSeen(viewerId, storyId);
    } catch {
      // Ağ hatasında izleme deneyimini kesme; bir sonraki yenilemede sunucu durumu senkronize olur.
    }
  },

  loadPollResult: async (viewerId, poll, ownerId) => {
    const result = await storyService.getPollResults(viewerId, poll, ownerId);
    set((state) => ({
      pollResultsByPollId: { ...state.pollResultsByPollId, [poll.id]: result },
    }));
    return result;
  },

  votePoll: async (viewerId, storyId, pollId, optionId) => {
    const previous = get().pollResultsByPollId[pollId];

    // İyimser güncelleme: seçenek hemen işaretlenir; sunucu cevabı gelince kesin yüzdelerle değişir.
    if (previous && !previous.isOwner && previous.userVotedOptionId === null) {
      const optimisticTotal = previous.totalVotes + 1;
      const optimistic: PollResult = {
        ...previous,
        totalVotes: optimisticTotal,
        userVotedOptionId: optionId,
        options: previous.options.map((opt) => {
          const nextCount = opt.id === optionId ? opt.voteCount + 1 : opt.voteCount;
          return {
            ...opt,
            voteCount: nextCount,
            percentage: optimisticTotal > 0 ? Math.round((nextCount / optimisticTotal) * 100) : 0,
          };
        }),
      };

      set((state) => ({
        pollResultsByPollId: { ...state.pollResultsByPollId, [pollId]: optimistic },
      }));
    }

    try {
      const result = await storyService.vote(viewerId, storyId, pollId, optionId);
      if (result) {
        set((state) => ({
          pollResultsByPollId: { ...state.pollResultsByPollId, [pollId]: result },
        }));
      }
      return result;
    } catch (err) {
      // Sunucu hatasında iyimser oyu eski haline geri al (rollback).
      if (previous) {
        set((state) => ({
          pollResultsByPollId: { ...state.pollResultsByPollId, [pollId]: previous },
        }));
      }
      throw err;
    }
  },

  deleteStory: async (storyId, imagePath) => {
    const prevRings = get().rings;

    // İyimser silme
    set((state) => ({
      rings: state.rings.map((ring) => {
        if (!ring.stories.some((s) => s.id === storyId)) return ring;
        const remaining = ring.stories.filter((s) => s.id !== storyId);
        return {
          ...ring,
          stories: remaining,
          hasUnseen: remaining.some((s) => !s.seen),
          latestCreatedAt: remaining[remaining.length - 1]?.createdAt ?? null,
        };
      }),
    }));

    try {
      await storyService.deleteStory(storyId, imagePath);
    } catch (err) {
      // Hata durumunda geri al (rollback)
      set({ rings: prevRings });
      throw err;
    }
  },

  reset: () => set({ rings: [], loading: false, pollResultsByPollId: {} }),
}));
