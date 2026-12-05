import { create } from 'zustand';
import { authService, SignInInput, SignUpInput } from '@/services/authService';
import { useFollowStore } from '@/store/followStore';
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
              useFollowStore.getState().reset();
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
    useFollowStore.getState().reset();
    set({ user });
  },

  signIn: async (input) => {
    const user = await authService.signIn(input);
    useFollowStore.getState().reset();
    set({ user });
  },

  signOut: async () => {
    try {
      await authService.signOut();
    } finally {
      useFollowStore.getState().reset();
      set({ user: null });
    }
  },

  setUser: (user) => set({ user }),
  setHydrated: (hydrated) => set({ hydrated }),
}));
