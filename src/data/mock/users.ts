import type { User } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// GEÇİCİ DEMO VERİSİ: Gerçek kullanıcı profilleri ve fotoğraf yükleme Adım 4–5'te
// eklenecek. Avatar görselleri telifsiz, sabit seed'li picsum.photos yer tutucularıdır.
// ─────────────────────────────────────────────────────────────────────────────
export const MOCK_USERS: User[] = [
  {
    id: 'demo_selin',
    username: 'selin.atelier',
    displayName: 'Selin Kaya',
    avatarUrl: 'https://picsum.photos/seed/stilo-avatar-selin/160/160',
    bio: 'Kapsül gardırop, keten dokular ve sıcak nötr tonlar.',
    isPrivate: false,
  },
  {
    id: 'demo_defne',
    username: 'defne.edit',
    displayName: 'Defne Arslan',
    avatarUrl: 'https://picsum.photos/seed/stilo-avatar-defne/160/160',
    bio: 'İstanbul sokak stili ve zamansız dış giyim.',
    isPrivate: false,
  },
  {
    id: 'demo_mert',
    username: 'mert.linen',
    displayName: 'Mert Demir',
    avatarUrl: 'https://picsum.photos/seed/stilo-avatar-mert/160/160',
    bio: 'Minimalist günlük kombinler ve toprak paletleri.',
    isPrivate: false,
  },
  {
    id: 'demo_zeynep',
    username: 'zeynep.archive',
    displayName: 'Zeynep Yıldız',
    avatarUrl: 'https://picsum.photos/seed/stilo-avatar-zeynep/160/160',
    bio: 'Vintage çantalar, yün paltolar ve sade detaylar.',
    isPrivate: true, // Onaylı takipçiler gönderilerini görebilir
  },
  {
    id: 'demo_ada',
    username: 'ada.wardrobe',
    displayName: 'Ada Çelik',
    avatarUrl: 'https://picsum.photos/seed/stilo-avatar-ada/160/160',
    bio: 'Ofis şıklığı ve hafta sonu rahat kombinleri.',
    isPrivate: false,
  },
  {
    id: 'demo_deniz',
    username: 'deniz.studio',
    displayName: 'Deniz Aksoy',
    avatarUrl: 'https://picsum.photos/seed/stilo-avatar-deniz/160/160',
    bio: 'Özel koleksiyon notları ve sezon geçişi kombinleri.',
    isPrivate: true, // Gizli hesap + demo kullanıcı için henüz onaylanmamış (pending)
  },
];
