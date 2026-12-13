import { create } from 'zustand';
import { authService, SignInInput, SignUpInput } from '@/services/authService';
import { storageService } from '@/services/storageService';
import { useFeedStore } from '@/store/feedStore';
import { useFollowStore } from '@/store/followStore';
import { useStoryStore } from '@/store/storyStore';
import type { User } from '@/types/models';
import { cleanupLegacyDemoDataOnce } from '@/utils/demoCleanup';

// ─────────────────────────────────────────────────────────────────────────────
// OTURUM DURUM YÖNETİMİ (Zustand + Supabase SecureStore oturumu)
// Oturum belirteçleri artık Supabase istemcisi üzerinden şifreli SecureStore'da
// saklanır. Mevcut bileşenlerin kullandığı store arayüzü birebir korunmuştur.
// ─────────────────────────────────────────────────────────────────────────────

type AuthState = {
  user: User | null;
  hydrated: boolean; // kayıtlı Supabase oturumu kontrol edildi mi?
  initialize: () => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signIn: (input: SignInInput) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (user: User) => void;
  setHydrated: (hydrated: boolean) => void;
};

let unsubscribeAuth: (() => void) | null = null;
let initPromise: Promise<void> | null = null;

function clearUserScopedCaches(): void {
  useFollowStore.getState().reset();
  useFeedStore.getState().reset();
  useStoryStore.getState().reset();
  storageService.clearSignedUrlCache();
}

export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  hydrated: false,

  initialize: async () => {
    if (initPromise) return initPromise;

    initPromise = (async () => {
      try {
        // Eski Adım 2–9 demo hesap ve yerel oturum anahtarlarını bir kez temizle.
        await cleanupLegacyDemoDataOnce();

        const currentUser = await authService.getCurrentUser();
        set({ user: currentUser, hydrated: true });

        if (!unsubscribeAuth) {
          unsubscribeAuth = authService.onAuthStateChange((nextUser) => {
            set({ user: nextUser });
            if (!nextUser) {
              clearUserScopedCaches();
            }
          });
        }
      } catch {
        set({ user: null, hydrated: true });
      }
    })();

    return initPromise;
  },

  signUp: async (input) => {
    const user = await authService.signUp(input);
    clearUserScopedCaches();
    set({ user });
  },

  signIn: async (input) => {
    const user = await authService.signIn(input);
    clearUserScopedCaches();
    set({ user });
  },

  signOut: async () => {
    try {
      await authService.signOut();
    } finally {
      clearUserScopedCaches();
      set({ user: null });
    }
  },

  setUser: (user) => set({ user }),
  setHydrated: (hydrated) => set({ hydrated }),
}));
