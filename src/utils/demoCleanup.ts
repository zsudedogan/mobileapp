import AsyncStorage from '@react-native-async-storage/async-storage';

// ─────────────────────────────────────────────────────────────────────────────
// ESKİ DEMO VERİ TEMİZLİĞİ (Adım 10a — tek seferlik)
// Önceki adımlarda (Adım 2–9) cihazda saklanan düz metin demo hesaplar,
// eski demo oturumu ve yerel demo etkileşim anahtarları ilk açılışta
// bir kez temizlenir.
// ─────────────────────────────────────────────────────────────────────────────

const CLEANUP_FLAG_KEY = 'migration:demo_cleanup_10a_done';

const LEGACY_DEMO_KEYS = [
  'mock:accounts',
  'auth-session',
  'feed-interactions',
  'mock:follows:v1',
  'mock:follows:seeded_viewers:v1',
  'mock:user_posts:v1',
  'mock:user_stories:v1',
  'mock:story_seen:v1',
  'mock:story_votes:v1',
];

export async function cleanupLegacyDemoDataOnce(): Promise<boolean> {
  try {
    const done = await AsyncStorage.getItem(CLEANUP_FLAG_KEY);
    if (done === '1') return false;

    await AsyncStorage.multiRemove(LEGACY_DEMO_KEYS);
    await AsyncStorage.setItem(CLEANUP_FLAG_KEY, '1');
    return true;
  } catch {
    return false;
  }
}
