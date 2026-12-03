import { create } from 'zustand';
import { MAX_POLL_OPTIONS, MIN_POLL_OPTIONS } from '@/services/storyService';

// Story oluşturma taslağı (bellek içi; sekme değişiminde korunur, kalıcı diske yazılmaz).
type CreateStoryState = {
  imageUri: string | null;
  overlayText: string;
  includePoll: boolean;
  pollQuestion: string;
  pollOptions: string[];
  previewing: boolean;
  setImageUri: (uri: string | null) => void;
  setOverlayText: (text: string) => void;
  setIncludePoll: (enabled: boolean) => void;
  setPollQuestion: (question: string) => void;
  setPollOption: (index: number, value: string) => void;
  addPollOption: () => void;
  removePollOption: (index: number) => void;
  setPreviewing: (previewing: boolean) => void;
  resetStoryDraft: () => void;
};

const INITIAL_STORY_DRAFT = {
  imageUri: null as string | null,
  overlayText: '',
  includePoll: false,
  pollQuestion: '',
  pollOptions: ['', ''],
  previewing: false,
};

export const useCreateStoryStore = create<CreateStoryState>()((set) => ({
  ...INITIAL_STORY_DRAFT,

  setImageUri: (imageUri) => set({ imageUri }),
  setOverlayText: (overlayText) => set({ overlayText }),
  setIncludePoll: (includePoll) => set({ includePoll }),
  setPollQuestion: (pollQuestion) => set({ pollQuestion }),
  setPollOption: (index, value) =>
    set((state) => ({
      pollOptions: state.pollOptions.map((opt, i) => (i === index ? value : opt)),
    })),
  addPollOption: () =>
    set((state) =>
      state.pollOptions.length < MAX_POLL_OPTIONS
        ? { pollOptions: [...state.pollOptions, ''] }
        : state,
    ),
  removePollOption: (index) =>
    set((state) =>
      state.pollOptions.length > MIN_POLL_OPTIONS
        ? { pollOptions: state.pollOptions.filter((_, i) => i !== index) }
        : state,
    ),
  setPreviewing: (previewing) => set({ previewing }),
  resetStoryDraft: () => set({ ...INITIAL_STORY_DRAFT, pollOptions: ['', ''] }),
}));
