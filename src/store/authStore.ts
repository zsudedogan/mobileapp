import { create } from 'zustand';
import {
  authService,
  SignInInput,
  SignUpInput,
  SignUpResult,
  VerifyEmailOtpInput,
} from '@/services/authService';
import { storageService } from '@/services/storageService';
import { useFeedStore } from '@/store/feedStore';
import { useFollowStore } from '@/store/followStore';
import { useStoryStore } from '@/store/storyStore';
import type { User } from '@/types/models';
import { cleanupLegacyDemoDataOnce } from '@/utils/demoCleanup';

// ─────────────────────────────────────────────────────────────────────────────
// OTURUM DURUM YÖNETİMİ (Zustand + Supabase SecureStore oturumu)
// E-posta doğrulaması bekleyen kullanıcıda `user` null kalır; böylece
// Stack.Protected doğrulanmamış kullanıcıyı asla uygulama içine geçirmez.
// ─────────────────────────────────────────────────────────────────────────────

type AuthState = {
  user: User | null;
  hydrated: boolean; // kayıtlı Supabase oturumu kontrol edildi mi?
  pendingVerificationEmail: string | null;
  initialize: () => Promise<void>;
  signUp: (input: SignUpInput) => Promise<SignUpResult>;
  verifyEmailOtp: (input: VerifyEmailOtpInput) => Promise<void>;
  resendEmailOtp: (email: string) => Promise<void>;
  setPendingVerificationEmail: (email: string | null) => void;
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
  pendingVerificationEmail: null,

  initialize: async () => {
    if (initPromise) return initPromise;

    initPromise = (async () => {
      try {
        await cleanupLegacyDemoDataOnce();

        const currentUser = await authService.getCurrentUser();
        set({ user: currentUser, hydrated: true });

        if (!unsubscribeAuth) {
          unsubscribeAuth = authService.onAuthStateChange((nextUser) => {
            set((state) => ({
              user: nextUser,
              pendingVerificationEmail: nextUser ? null : state.pendingVerificationEmail,
            }));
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
    const result = await authService.signUp(input);
    clearUserScopedCaches();
    if (result.status === 'confirmation_required') {
      set({ user: null, pendingVerificationEmail: result.email });
    } else {
      set({ user: result.user, pendingVerificationEmail: null });
    }
    return result;
  },

  verifyEmailOtp: async (input) => {
    const user = await authService.verifyEmailOtp(input);
    clearUserScopedCaches();
    set({ user, pendingVerificationEmail: null });
  },

  resendEmailOtp: async (email) => {
    await authService.resendEmailOtp(email);
  },

  setPendingVerificationEmail: (email) => set({ pendingVerificationEmail: email }),

  signIn: async (input) => {
    const user = await authService.signIn(input);
    clearUserScopedCaches();
    set({ user, pendingVerificationEmail: null });
  },

  signOut: async () => {
    try {
      await authService.signOut();
    } finally {
      clearUserScopedCaches();
      set({ user: null, pendingVerificationEmail: null });
    }
  },

  setUser: (user) => set({ user }),
  setHydrated: (hydrated) => set({ hydrated }),
}));
