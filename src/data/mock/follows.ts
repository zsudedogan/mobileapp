import type { Follow } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// GEÇİCİ DEMO TAKİP KAYITLARI: Giriş yapan kullanıcının 5 demo hesabı takip
// ettiği (4'ü onaylı, 1 gizli hesap ise bekleyen istek) varsayılır.
// Gerçek takip/takipten çık akışı Adım 4'te eklenecek.
// ─────────────────────────────────────────────────────────────────────────────
export function buildMockFollowsForViewer(viewerId: string): Follow[] {
  return [
    { followerId: viewerId, followingId: 'demo_selin', status: 'accepted' },
    { followerId: viewerId, followingId: 'demo_defne', status: 'accepted' },
    { followerId: viewerId, followingId: 'demo_mert', status: 'accepted' },
    { followerId: viewerId, followingId: 'demo_zeynep', status: 'accepted' }, // gizli hesap ama onaylı
    { followerId: viewerId, followingId: 'demo_ada', status: 'accepted' },
    { followerId: viewerId, followingId: 'demo_deniz', status: 'pending' }, // gizli hesap, onaysız -> feed'de gizlenir
  ];
}
