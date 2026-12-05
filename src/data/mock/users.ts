import type { User } from '@/types/models';

// ─────────────────────────────────────────────────────────────────────────────
// GEÇİCİ DEMO VERİSİ: Gerçek kullanıcı profilleri ve uzak sunucu henüz yok.
// Avatar görselleri telifsiz, sabit seed'li picsum.photos yer tutucularıdır.
// joinedAt alanları önerilen kullanıcıları yeni katılanlara göre sıralamak içindir.
// ─────────────────────────────────────────────────────────────────────────────
export const MOCK_USERS: User[] = [
  {
    id: 'demo_selin',
    username: 'selin.atelier',
    displayName: 'Selin Kaya',
    avatarUrl: 'https://picsum.photos/seed/stilo-avatar-selin/160/160',
    bio: 'Kapsül gardırop, keten dokular ve sıcak nötr tonlar.',
    isPrivate: false,
    joinedAt: '2026-09-12T10:00:00.000Z',
  },
  {
    id: 'demo_defne',
    username: 'defne.edit',
    displayName: 'Defne Arslan',
    avatarUrl: 'https://picsum.photos/seed/stilo-avatar-defne/160/160',
    bio: 'İstanbul sokak stili ve zamansız dış giyim.',
    isPrivate: false,
    joinedAt: '2026-09-18T14:30:00.000Z',
  },
  {
    id: 'demo_mert',
    username: 'mert.linen',
    displayName: 'Mert Demir',
    avatarUrl: 'https://picsum.photos/seed/stilo-avatar-mert/160/160',
    bio: 'Minimalist günlük kombinler ve toprak paletleri.',
    isPrivate: false,
    joinedAt: '2026-10-02T09:15:00.000Z',
  },
  {
    id: 'demo_zeynep',
    username: 'zeynep.archive',
    displayName: 'Zeynep Yıldız',
    avatarUrl: 'https://picsum.photos/seed/stilo-avatar-zeynep/160/160',
    bio: 'Vintage çantalar, yün paltolar ve sade detaylar.',
    isPrivate: true, // Onaylı takipçiler gönderilerini görebilir
    joinedAt: '2026-10-14T16:20:00.000Z',
  },
  {
    id: 'demo_ada',
    username: 'ada.wardrobe',
    displayName: 'Ada Çelik',
    avatarUrl: 'https://picsum.photos/seed/stilo-avatar-ada/160/160',
    bio: 'Ofis şıklığı ve hafta sonu rahat kombinleri.',
    isPrivate: false,
    joinedAt: '2026-10-25T11:45:00.000Z',
  },
  {
    id: 'demo_deniz',
    username: 'deniz.studio',
    displayName: 'Deniz Aksoy',
    avatarUrl: 'https://picsum.photos/seed/stilo-avatar-deniz/160/160',
    bio: 'Özel koleksiyon notları ve sezon geçişi kombinleri.',
    isPrivate: true, // Gizli hesap + başlangıçta bekleyen istek (pending)
    joinedAt: '2026-11-04T08:00:00.000Z',
  },
  {
    id: 'demo_ceren',
    username: 'ceren.minimal',
    displayName: 'Ceren Şahin',
    avatarUrl: 'https://picsum.photos/seed/stilo-avatar-ceren/160/160',
    bio: 'Sade triko kombinleri, ekru tonlar ve günlük şıklık.',
    isPrivate: false, // Başlangıçta takip edilmiyor -> Explore önerilerinde görünür
    joinedAt: '2026-11-28T13:10:00.000Z',
  },
  {
    id: 'demo_kaan',
    username: 'kaan.atelier',
    displayName: 'Kaan Öztürk',
    avatarUrl: 'https://picsum.photos/seed/stilo-avatar-kaan/160/160',
    bio: 'Oversize trençkotlar, loafer seçkileri ve şehir stili.',
    isPrivate: false, // Başlangıçta takip edilmiyor -> Explore önerilerinde görünür
    joinedAt: '2026-12-01T17:40:00.000Z',
  },
  {
    id: 'demo_elif',
    username: 'elif.curated',
    displayName: 'Elif Çiçek',
    avatarUrl: 'https://picsum.photos/seed/stilo-avatar-elif/160/160',
    bio: 'Seçkin aksesuar notları ve akşam kombin fikirleri.',
    isPrivate: true, // Gizli + takip edilmiyor -> Explore'da istek gönderme testi için
    joinedAt: '2026-12-03T12:00:00.000Z',
  },
];
