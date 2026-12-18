import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts, CormorantGaramond_600SemiBold, CormorantGaramond_500Medium_Italic } from '@expo-google-fonts/cormorant-garamond';
import { Jost_400Regular, Jost_500Medium } from '@expo-google-fonts/jost';
import { setupSupabaseAppStateSync } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    CormorantGaramond_600SemiBold,
    CormorantGaramond_500Medium_Italic,
    Jost_400Regular,
    Jost_500Medium,
  });
  const hydrated = useAuthStore((s) => s.hydrated);
  const isSignedIn = useAuthStore((s) => s.user !== null);
  const initialize = useAuthStore((s) => s.initialize);
  const ready = (fontsLoaded || !!fontError) && hydrated;

  useEffect(() => {
    setupSupabaseAppStateSync();
    initialize();
  }, [initialize]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  // Oturum durumuna göre yalnızca ilgili ekran grubu erişilebilir olur:
  // giriş yapılmamışsa (auth), yapılmışsa (tabs).
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.cream } }}>
        <Stack.Protected guard={isSignedIn}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="post/[id]" />
          <Stack.Screen name="user/[username]" />
          <Stack.Screen name="follows/[type]" />
          <Stack.Screen name="profile/edit" />
          <Stack.Screen name="settings/privacy" />
          <Stack.Screen name="settings/follow-requests" />
          <Stack.Screen name="story/[userId]" options={{ animation: 'fade' }} />
          <Stack.Screen name="camera" options={{ animation: 'slide_from_left' }} />
          <Stack.Screen name="quiz" />
        </Stack.Protected>
        <Stack.Protected guard={!isSignedIn}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
