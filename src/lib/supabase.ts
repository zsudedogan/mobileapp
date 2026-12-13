import 'react-native-url-polyfill/auto';
import { AppState } from 'react-native';
import { createClient } from '@supabase/supabase-js';
import { supabaseSecureStorage } from '@/lib/secureStorage';

// ─────────────────────────────────────────────────────────────────────────────
// SUPABASE İSTEMCİSİ (React Native / Expo)
// Yalnızca EXPO_PUBLIC_SUPABASE_URL ve EXPO_PUBLIC_SUPABASE_ANON_KEY kullanılır.
// service_role anahtarı ASLA istemciye konmaz; tüm erişim RLS ile zorlanır.
// ─────────────────────────────────────────────────────────────────────────────

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '';

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(supabaseUrl) &&
  !supabaseUrl.includes('PROJE-REF') &&
  !supabaseUrl.includes('SENIN-') &&
  !supabaseAnonKey.includes('BURAYA_') &&
  !supabaseAnonKey.includes('SENIN_');

// .env henüz doldurulmamışsa istemci oluşturma aşamasında uygulamanın anında
// çökmemesi için zararsız yer tutucu URL kullanılır; servis çağrıları
// isSupabaseConfigured kontrolüyle anlaşılır Türkçe hata verir.
export const supabase = createClient(
  isSupabaseConfigured ? supabaseUrl : 'https://placeholder.supabase.co',
  isSupabaseConfigured ? supabaseAnonKey : 'placeholder-anon-key',
  {
    auth: {
      storage: supabaseSecureStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

// Uygulama ön plana gelince oturum token yenilemesini başlat, arka plana geçince durdur.
let appStateSubscribed = false;

export function setupSupabaseAppStateSync(): void {
  if (appStateSubscribed) return;
  appStateSubscribed = true;

  if (AppState.currentState === 'active') {
    supabase.auth.startAutoRefresh();
  }

  AppState.addEventListener('change', (nextState) => {
    if (nextState === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
