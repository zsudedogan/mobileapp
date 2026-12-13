// Veri modeli: ileride veritabanı tablolarına (ör. Supabase) birebir karşılık gelecek.
export type PostType = 'daily_outfit' | 'outfit_request' | 'styling_question' | 'undecided';

export type User = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  isPrivate: boolean; // gizli hesap: gönderiler yalnızca onaylı takipçilere açık
  joinedAt?: string; // önerilen kullanıcılarda yeni katılanları öne almak için
};

export type Follow = { followerId: string; followingId: string; status: 'pending' | 'accepted' };

export type Post = {
  id: string;
  authorId: string;
  type: PostType;
  imageUrls: string[];
  imagePaths?: string[]; // Özel bucket'taki kalıcı yollar (expo-image cacheKey için)
  caption: string;
  question?: string;
  likeCount: number;
  createdAt: string;
};

export type Comment = { id: string; postId: string; authorId: string; text: string; isSuggestion: boolean; createdAt: string };

export type PollOption = { id: string; label: string; voteCount: number };
export type Poll = { id: string; question: string; options: PollOption[] };
export type Story = {
  id: string;
  authorId: string;
  imageUrl: string;
  imagePath?: string; // Özel story-images bucket yolu (expo-image cacheKey için)
  overlayText?: string;
  poll?: Poll;
  createdAt: string;
  expiresAt?: string;
  seen?: boolean;
};

// Hava durumu: ileride havaya göre kombin önerisinde kullanılacak yapılandırılmış model.
export type WeatherCondition = 'clear' | 'partly_cloudy' | 'cloudy' | 'rain' | 'snow' | 'storm' | 'fog';

export type WeatherData = {
  city: string;
  temperatureC: number;
  weatherCode: number;
  condition: WeatherCondition;
  isDay: boolean;
  isDefaultLocation: boolean;
};

// Feed ve detay ekranlarında yazar ve etkileşim bilgileriyle birlikte kullanılan görünümler.
export type FeedPost = Post & {
  author: User;
  likedByMe: boolean;
  commentCount: number;
};

export type CommentWithAuthor = Comment & {
  author: User;
};

// Story çubuğu ve anket sonuç görünümleri.
export type StoryRing = {
  user: User;
  stories: Story[];
  hasUnseen: boolean;
  latestCreatedAt: string | null;
  isSelf: boolean;
};

export type PollOptionResult = {
  id: string;
  label: string;
  voteCount: number;
  percentage: number;
};

export type PollResult = {
  pollId: string;
  question: string;
  options: PollOptionResult[];
  totalVotes: number;
  userVotedOptionId: string | null;
  isOwner: boolean;
};

// Explore kombin keşfi ve cursor tabanlı sayfalama görünümleri.
export type ExplorePostItem = {
  post: FeedPost;
  aspectRatio: number;
};

export type ExplorePostsPage = {
  items: ExplorePostItem[];
  nextCursor: string | null;
  total: number;
};
