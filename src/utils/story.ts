import type { Story } from '@/types/models';

export const STORY_TTL_MS = 24 * 60 * 60 * 1000;

// Story'ler yalnızca oluşturulduktan sonraki 24 saat içinde aktif kabul edilir.
export function isStoryActive(story: Pick<Story, 'createdAt'>, nowMs = Date.now()): boolean {
  const createdMs = new Date(story.createdAt).getTime();
  if (Number.isNaN(createdMs)) return false;
  const ageMs = nowMs - createdMs;
  return ageMs >= 0 && ageMs < STORY_TTL_MS;
}
