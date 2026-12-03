import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { authService, SignInInput, SignUpInput } from '@/services/authService';
import type { User } from '@/types/models';

type AuthState = {
  user: User | null;
  hydrated: boolean; // kayıtlı oturum telefondan okundu mu?
  signUp: (input: SignUpInput) => Promise<void>;
  signIn: (input: SignInInput) => Promise<void>;
  signOut: () => void;
  setUser: (user: User) => void;
  setHydrated: (hydrated: boolean) => void;
};

// Oturum bilgisi (yalnızca `user`) telefonda saklanır; uygulama yeniden açılınca giriş korunur.
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      hydrated: false,
      signUp: async (input) => {
        const user = await authService.signUp(input);
        set({ user });
      },
      signIn: async (input) => {
        const user = await authService.signIn(input);
        set({ user });
      },
      signOut: () => set({ user: null }),
      setUser: (user) => set({ user }),
      setHydrated: (hydrated) => set({ hydrated }),
    }),
    {
      name: 'auth-session',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ user: state.user }),
      onRehydrateStorage: () => (state) => {
        state?.setHydrated(true);
      },
    },
  ),
);
