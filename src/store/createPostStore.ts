import { create } from 'zustand';
import type { PostType } from '@/types/models';

export const MAX_POST_IMAGES = 4;
export const MAX_CAPTION_LENGTH = 500;
export const MAX_QUESTION_LENGTH = 150;

export type CreateMode = 'post' | 'story';

// Sekme değişiminde taslağı korumak için bellek içi Zustand store (kalıcı diske yazılmaz).
type CreatePostState = {
  mode: CreateMode;
  type: PostType;
  imageUris: string[];
  caption: string;
  question: string;
  setMode: (mode: CreateMode) => void;
  setType: (type: PostType) => void;
  addImages: (uris: string[]) => void;
  removeImage: (index: number) => void;
  setCaption: (caption: string) => void;
  setQuestion: (question: string) => void;
  resetDraft: () => void;
};

const INITIAL_DRAFT = {
  type: 'daily_outfit' as PostType,
  imageUris: [] as string[],
  caption: '',
  question: '',
};

export const useCreatePostStore = create<CreatePostState>()((set) => ({
  mode: 'post',
  ...INITIAL_DRAFT,

  setMode: (mode) => set({ mode }),
  setType: (type) => set({ type }),
  addImages: (uris) =>
    set((state) => {
      const merged = [...state.imageUris];
      for (const uri of uris) {
        if (merged.length >= MAX_POST_IMAGES) break;
        if (uri && !merged.includes(uri)) {
          merged.push(uri);
        }
      }
      return { imageUris: merged };
    }),
  removeImage: (index) =>
    set((state) => ({
      imageUris: state.imageUris.filter((_, i) => i !== index),
    })),
  setCaption: (caption) => set({ caption }),
  setQuestion: (question) => set({ question }),
  resetDraft: () => set({ ...INITIAL_DRAFT }),
}));
