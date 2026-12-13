import type { Story } from '@/types/models';

export const STORY_TTL_MS = 24 * 60 * 60 * 1000;

// Story'ler sunucudan gelen expiresAt (veya yoksa createdAt + 24 saat) süresince aktif kabul edilir.
// Esas 24 saat kuralı veritabanında RLS ve RPC'lerde zorlanır; bu yardımcı yalnızca istemci deneyimi içindir.
export function isStoryActive(
  story: Pick<Story, 'createdAt' | 'expiresAt'>,
  nowMs = Date.now(),
): boolean {
  if (story.expiresAt) {
    const expiresMs = new Date(story.expiresAt).getTime();
    if (!Number.isNaN(expiresMs)) {
      return expiresMs > nowMs;
    }
  }

  const createdMs = new Date(story.createdAt).getTime();
  if (Number.isNaN(createdMs)) return false;
  const ageMs = nowMs - createdMs;
  return ageMs >= 0 && ageMs < STORY_TTL_MS;
}
