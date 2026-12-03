import { create } from 'zustand';
import { storyService } from '@/services/storyService';
import type { Poll, PollResult, StoryRing } from '@/types/models';

type StoryState = {
  rings: StoryRing[];
  loading: boolean;
  pollResultsByPollId: Record<string, PollResult>;
  loadRings: (viewerId: string) => Promise<void>;
  markSeen: (viewerId: string, storyId: string) => Promise<void>;
  loadPollResult: (viewerId: string, poll: Poll, ownerId: string) => Promise<PollResult>;
  votePoll: (viewerId: string, storyId: string, pollId: string, optionId: string) => Promise<PollResult | null>;
};

export const useStoryStore = create<StoryState>()((set) => ({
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
    const seenIds = await storyService.markSeen(viewerId, storyId);
    const seenSet = new Set(seenIds);

    set((state) => {
      const updated = state.rings.map((ring) => ({
        ...ring,
        hasUnseen: ring.stories.some((s) => !seenSet.has(s.id)),
      }));

      // Görülmemişleri önde, kendi halkasını hep ilk sırada tut.
      const selfRing = updated.find((r) => r.isSelf);
      const others = updated
        .filter((r) => !r.isSelf)
        .sort((a, b) => {
          if (a.hasUnseen !== b.hasUnseen) return a.hasUnseen ? -1 : 1;
          const timeA = a.latestCreatedAt ? new Date(a.latestCreatedAt).getTime() : 0;
          const timeB = b.latestCreatedAt ? new Date(b.latestCreatedAt).getTime() : 0;
          return timeB - timeA;
        });

      return { rings: selfRing ? [selfRing, ...others] : others };
    });
  },

  loadPollResult: async (viewerId, poll, ownerId) => {
    const result = await storyService.getPollResults(viewerId, poll, ownerId);
    set((state) => ({
      pollResultsByPollId: { ...state.pollResultsByPollId, [poll.id]: result },
    }));
    return result;
  },

  votePoll: async (viewerId, storyId, pollId, optionId) => {
    const result = await storyService.vote(viewerId, storyId, pollId, optionId);
    if (result) {
      set((state) => ({
        pollResultsByPollId: { ...state.pollResultsByPollId, [pollId]: result },
      }));
    }
    return result;
  },
}));
