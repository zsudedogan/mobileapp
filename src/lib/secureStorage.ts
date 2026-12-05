import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

// ─────────────────────────────────────────────────────────────────────────────
// ŞİFRELİ OTURUM DEPOLAMA ADAPTÖRÜ (Supabase Auth)
//
// expo-secure-store iOS Keychain / Android Keystore üzerinde verileri şifreli
// saklar; ancak bazı iOS sürümlerinde tek anahtar ~2048 byte sınırını reddeder.
// Supabase oturum JSON'u JWT'lerle 2048 byte'ı aşabildiği için değerler
// 1800 karakterlik parçalara bölünerek SecureStore'da saklanır.
//
// SecureStore beklenmedik bir cihaz/ortam hatası verirse (ör. desteklenmeyen
// platform), oturum kaybolmaması için AsyncStorage'a güvenli fallback yapılır.
// ─────────────────────────────────────────────────────────────────────────────

const CHUNK_SIZE = 1800;
const CHUNK_COUNT_SUFFIX = '__chunks';
const FALLBACK_PREFIX = 'sb_fallback:';

function sanitizeKey(key: string): string {
  // SecureStore anahtarları yalnızca [a-zA-Z0-9._-] karakterlerine izin verir.
  return key.replace(/[^a-zA-Z0-9._-]/g, '_');
}

async function deleteSecureChunks(safeKey: string): Promise<void> {
  const countRaw = await SecureStore.getItemAsync(`${safeKey}${CHUNK_COUNT_SUFFIX}`);
  const count = countRaw ? Number.parseInt(countRaw, 10) : 0;

  if (count > 0) {
    for (let i = 0; i < count; i += 1) {
      await SecureStore.deleteItemAsync(`${safeKey}__${i}`);
    }
    await SecureStore.deleteItemAsync(`${safeKey}${CHUNK_COUNT_SUFFIX}`);
  } else {
    await SecureStore.deleteItemAsync(safeKey);
  }
}

export const supabaseSecureStorage = {
  async getItem(key: string): Promise<string | null> {
    const safeKey = sanitizeKey(key);
    try {
      const countRaw = await SecureStore.getItemAsync(`${safeKey}${CHUNK_COUNT_SUFFIX}`);
      if (countRaw) {
        const count = Number.parseInt(countRaw, 10);
        if (!Number.isFinite(count) || count <= 0) return null;
        const parts: string[] = [];
        for (let i = 0; i < count; i += 1) {
          const part = await SecureStore.getItemAsync(`${safeKey}__${i}`);
          if (part === null) return null;
          parts.push(part);
        }
        return parts.join('');
      }

      const direct = await SecureStore.getItemAsync(safeKey);
      if (direct !== null) return direct;
    } catch {
      // SecureStore kullanılamazsa aşağıdaki fallback'e düşülür.
    }

    return AsyncStorage.getItem(`${FALLBACK_PREFIX}${safeKey}`);
  },

  async setItem(key: string, value: string): Promise<void> {
    const safeKey = sanitizeKey(key);
    try {
      await deleteSecureChunks(safeKey);

      if (value.length <= CHUNK_SIZE) {
        await SecureStore.setItemAsync(safeKey, value);
      } else {
        const totalChunks = Math.ceil(value.length / CHUNK_SIZE);
        for (let i = 0; i < totalChunks; i += 1) {
          const slice = value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
          await SecureStore.setItemAsync(`${safeKey}__${i}`, slice);
        }
        await SecureStore.setItemAsync(`${safeKey}${CHUNK_COUNT_SUFFIX}`, String(totalChunks));
      }

      // Eski fallback kalmışsa temizle.
      await AsyncStorage.removeItem(`${FALLBACK_PREFIX}${safeKey}`);
      return;
    } catch {
      // SecureStore cihazda hata verirse oturumun kırılmaması için AsyncStorage fallback'i.
      await AsyncStorage.setItem(`${FALLBACK_PREFIX}${safeKey}`, value);
    }
  },

  async removeItem(key: string): Promise<void> {
    const safeKey = sanitizeKey(key);
    try {
      await deleteSecureChunks(safeKey);
    } catch {
      // Yoksay
    }
    await AsyncStorage.removeItem(`${FALLBACK_PREFIX}${safeKey}`);
  },
};
