import AsyncStorage from '@react-native-async-storage/async-storage';

// ─────────────────────────────────────────────────────────────────────────────
// ESKİ DEMO VERİ TEMİZLİĞİ (Adım 10a + Adım 11 — tek seferlik)
// Önceki adımlarda cihazda saklanan düz metin demo hesaplar, eski demo oturumu
// ve yerel story/görüldü/oy anahtarları ilk açılışta bir kez temizlenir.
// ─────────────────────────────────────────────────────────────────────────────

const CLEANUP_FLAG_10A = 'migration:demo_cleanup_10a_done';
const CLEANUP_FLAG_11 = 'migration:demo_story_cleanup_11_done';

const LEGACY_DEMO_KEYS = [
  'mock:accounts',
  'auth-session',
  'feed-interactions',
  'mock:follows:v1',
  'mock:follows:seeded_viewers:v1',
  'mock:user_posts:v1',
];

const LEGACY_STORY_KEYS = [
  'mock:user_stories:v1',
  'mock:story_seen:v1',
  'mock:story_votes:v1',
];

export async function cleanupLegacyDemoDataOnce(): Promise<boolean> {
  let cleaned = false;
  try {
    const done10a = await AsyncStorage.getItem(CLEANUP_FLAG_10A);
    if (done10a !== '1') {
      await AsyncStorage.multiRemove([...LEGACY_DEMO_KEYS, ...LEGACY_STORY_KEYS]);
      await AsyncStorage.setItem(CLEANUP_FLAG_10A, '1');
      await AsyncStorage.setItem(CLEANUP_FLAG_11, '1');
      return true;
    }

    const done11 = await AsyncStorage.getItem(CLEANUP_FLAG_11);
    if (done11 !== '1') {
      await AsyncStorage.multiRemove(LEGACY_STORY_KEYS);
      await AsyncStorage.setItem(CLEANUP_FLAG_11, '1');
      cleaned = true;
    }
  } catch {
    return false;
  }
  return cleaned;
}
