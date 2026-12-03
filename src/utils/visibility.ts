import type { Follow, User } from '@/types/models';

// Gizli hesap görünürlük kuralı tek noktada toplanır.
// Adım 4'te gerçek takip/onay sistemi gelince tüm ekranlar bu kuralı kullanmaya devam eder.
export function canViewPosts(
  viewer: Pick<User, 'id'> | null | undefined,
  owner: Pick<User, 'id' | 'isPrivate'>,
  follows: Follow[] = [],
): boolean {
  if (viewer && viewer.id === owner.id) return true;
  if (!owner.isPrivate) return true;
  if (!viewer) return false;

  return follows.some(
    (f) => f.followerId === viewer.id && f.followingId === owner.id && f.status === 'accepted',
  );
}

// Gizli hesap story görünürlüğü: gönderilerle aynı tek kaynak kuralını kullanır.
// Sahibi ve yalnızca onaylı ('accepted') takipçileri görebilir.
export function canViewStories(
  viewer: Pick<User, 'id'> | null | undefined,
  owner: Pick<User, 'id' | 'isPrivate'>,
  follows: Follow[] = [],
): boolean {
  return canViewPosts(viewer, owner, follows);
}
