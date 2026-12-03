import AsyncStorage from '@react-native-async-storage/async-storage';
import { getMockStories } from '@/data/mock';
import { storageService } from '@/services/storageService';
import { userService } from '@/services/userService';
import type { Poll, PollResult, Story, StoryRing, User } from '@/types/models';
import { isStoryActive } from '@/utils/story';
import { canViewStories } from '@/utils/visibility';

// ─────────────────────────────────────────────────────────────────────────────
// DEMO STORY & ANKET SERVİSİ (AsyncStorage)
// Kullanıcı story'leri, izlenen story ID'leri ve anket oyları AsyncStorage'da
// saklanır. Mock demo story'ler göreli tarihle üretilir ve 24 saat kuralı
// uygulanır. Backend (ör. Supabase) gelince yalnızca bu dosya değişecek.
// ─────────────────────────────────────────────────────────────────────────────
const USER_STORIES_KEY = 'mock:user_stories:v1';
const SEEN_STORIES_KEY = 'mock:story_seen:v1';
const POLL_VOTES_KEY = 'mock:story_votes:v1';

export const MAX_OVERLAY_TEXT_LENGTH = 120;
export const MAX_POLL_QUESTION_LENGTH = 80;
export const MAX_POLL_OPTION_LENGTH = 30;
export const MIN_POLL_OPTIONS = 2;
export const MAX_POLL_OPTIONS = 4;

type SeenMap = Record<string, string[]>; // viewerId -> storyId[]
type VotesMap = Record<string, Record<string, string>>; // voterId -> { pollId: optionId }

export type CreateStoryPollInput = {
  question: string;
  options: string[];
};

export type CreateStoryInput = {
  authorId: string;
  imageUri: string;
  overlayText?: string;
  poll?: CreateStoryPollInput;
};

export interface StoryService {
  getStoryRings(viewerId: string): Promise<StoryRing[]>;
  getUserStories(targetUserId: string, viewerId: string): Promise<{ user: User; stories: Story[] } | null>;
  createStory(input: CreateStoryInput): Promise<Story>;
  markSeen(viewerId: string, storyId: string): Promise<string[]>;
  vote(viewerId: string, storyId: string, pollId: string, optionId: string): Promise<PollResult | null>;
  getPollResults(viewerId: string, poll: Poll, ownerId: string): Promise<PollResult>;
}

async function loadUserStories(): Promise<Story[]> {
  try {
    const raw = await AsyncStorage.getItem(USER_STORIES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Story[]) : [];
  } catch {
    return [];
  }
}

async function saveUserStories(stories: Story[]): Promise<void> {
  await AsyncStorage.setItem(USER_STORIES_KEY, JSON.stringify(stories));
}

async function loadSeenMap(): Promise<SeenMap> {
  try {
    const raw = await AsyncStorage.getItem(SEEN_STORIES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as SeenMap) : {};
  } catch {
    return {};
  }
}

async function saveSeenMap(map: SeenMap): Promise<void> {
  await AsyncStorage.setItem(SEEN_STORIES_KEY, JSON.stringify(map));
}

async function loadVotesMap(): Promise<VotesMap> {
  try {
    const raw = await AsyncStorage.getItem(POLL_VOTES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as VotesMap) : {};
  } catch {
    return {};
  }
}

async function saveVotesMap(map: VotesMap): Promise<void> {
  await AsyncStorage.setItem(POLL_VOTES_KEY, JSON.stringify(map));
}

async function loadAllActiveStories(nowMs = Date.now()): Promise<Story[]> {
  const userStories = await loadUserStories();
  return [...userStories, ...getMockStories()].filter((s) => isStoryActive(s, nowMs));
}

function computePollResult(
  viewerId: string,
  poll: Poll,
  ownerId: string,
  votesMap: VotesMap,
): PollResult {
  const extraVotesByOption: Record<string, number> = {};
  for (const voterVotes of Object.values(votesMap)) {
    const chosen = voterVotes?.[poll.id];
    if (chosen) {
      extraVotesByOption[chosen] = (extraVotesByOption[chosen] ?? 0) + 1;
    }
  }

  const countedOptions = poll.options.map((opt) => ({
    id: opt.id,
    label: opt.label,
    voteCount: opt.voteCount + (extraVotesByOption[opt.id] ?? 0),
  }));

  const totalVotes = countedOptions.reduce((sum, opt) => sum + opt.voteCount, 0);

  return {
    pollId: poll.id,
    question: poll.question,
    options: countedOptions.map((opt) => ({
      ...opt,
      percentage: totalVotes > 0 ? Math.round((opt.voteCount / totalVotes) * 100) : 0,
    })),
    totalVotes,
    userVotedOptionId: votesMap[viewerId]?.[poll.id] ?? null,
    isOwner: viewerId === ownerId,
  };
}

export const storyService: StoryService = {
  async getStoryRings(viewerId) {
    const [activeStories, follows, seenMap, selfUser] = await Promise.all([
      loadAllActiveStories(),
      userService.getFollowsForViewer(viewerId),
      loadSeenMap(),
      userService.getUserById(viewerId),
    ]);

    const seenSet = new Set(seenMap[viewerId] ?? []);
    const acceptedFollowingIds = new Set(
      follows.filter((f) => f.followerId === viewerId && f.status === 'accepted').map((f) => f.followingId),
    );

    const authorIds = Array.from(new Set([viewerId, ...activeStories.map((s) => s.authorId)]));
    const usersMap = await userService.getUsersByIds(authorIds);

    const byAuthor: Record<string, Story[]> = {};
    for (const story of activeStories) {
      const owner = usersMap[story.authorId];
      if (!owner) continue;

      const isSelfOrFollowed = story.authorId === viewerId || acceptedFollowingIds.has(story.authorId);
      if (!isSelfOrFollowed) continue;
      if (!canViewStories({ id: viewerId }, owner, follows)) continue;

      if (!byAuthor[story.authorId]) byAuthor[story.authorId] = [];
      byAuthor[story.authorId].push(story);
    }

    // Her kullanıcının kendi story'leri kronolojik (eskiden yeniye) sıralanır.
    for (const list of Object.values(byAuthor)) {
      list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    }

    const otherRings: StoryRing[] = [];
    for (const [authorId, stories] of Object.entries(byAuthor)) {
      if (authorId === viewerId) continue;
      const user = usersMap[authorId];
      if (!user || stories.length === 0) continue;

      const hasUnseen = stories.some((s) => !seenSet.has(s.id));
      const latestCreatedAt = stories[stories.length - 1]?.createdAt ?? null;
      otherRings.push({
        user,
        stories,
        hasUnseen,
        latestCreatedAt,
        isSelf: false,
      });
    }

    // Görülmemiş story'ler öne gelir; aynı grupta en yeni story önce gösterilir.
    otherRings.sort((a, b) => {
      if (a.hasUnseen !== b.hasUnseen) return a.hasUnseen ? -1 : 1;
      const timeA = a.latestCreatedAt ? new Date(a.latestCreatedAt).getTime() : 0;
      const timeB = b.latestCreatedAt ? new Date(b.latestCreatedAt).getTime() : 0;
      return timeB - timeA;
    });

    const rings: StoryRing[] = [];
    const resolvedSelf = selfUser ?? usersMap[viewerId];
    if (resolvedSelf) {
      const myStories = byAuthor[viewerId] ?? [];
      rings.push({
        user: resolvedSelf,
        stories: myStories,
        hasUnseen: myStories.some((s) => !seenSet.has(s.id)),
        latestCreatedAt: myStories[myStories.length - 1]?.createdAt ?? null,
        isSelf: true,
      });
    }

    return [...rings, ...otherRings];
  },

  async getUserStories(targetUserId, viewerId) {
    const [owner, follows, activeStories] = await Promise.all([
      userService.getUserById(targetUserId),
      userService.getFollowsForViewer(viewerId),
      loadAllActiveStories(),
    ]);

    if (!owner) return null;
    if (!canViewStories({ id: viewerId }, owner, follows)) return null;

    const stories = activeStories
      .filter((s) => s.authorId === targetUserId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    return { user: owner, stories };
  },

  async createStory({ authorId, imageUri, overlayText, poll }) {
    if (!imageUri) {
      throw new Error('Story paylaşmak için bir fotoğraf seçmelisin.');
    }

    const cleanedOverlay = overlayText?.trim() ?? '';
    if (cleanedOverlay.length > MAX_OVERLAY_TEXT_LENGTH) {
      throw new Error(`Üst yazı en fazla ${MAX_OVERLAY_TEXT_LENGTH} karakter olabilir.`);
    }

    let builtPoll: Poll | undefined;
    if (poll) {
      const cleanedQuestion = poll.question.trim();
      if (!cleanedQuestion) {
        throw new Error('Anket sorusunu yazmalısın.');
      }
      if (cleanedQuestion.length > MAX_POLL_QUESTION_LENGTH) {
        throw new Error(`Anket sorusu en fazla ${MAX_POLL_QUESTION_LENGTH} karakter olabilir.`);
      }
      if (poll.options.length < MIN_POLL_OPTIONS || poll.options.length > MAX_POLL_OPTIONS) {
        throw new Error(`Ankette ${MIN_POLL_OPTIONS} ile ${MAX_POLL_OPTIONS} arasında seçenek olmalı.`);
      }

      const cleanedOptions = poll.options.map((o) => o.trim());
      if (cleanedOptions.some((o) => !o)) {
        throw new Error('Boş anket seçeneği bırakılamaz.');
      }
      if (cleanedOptions.some((o) => o.length > MAX_POLL_OPTION_LENGTH)) {
        throw new Error(`Her anket seçeneği en fazla ${MAX_POLL_OPTION_LENGTH} karakter olabilir.`);
      }

      const pollId = `poll_u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      builtPoll = {
        id: pollId,
        question: cleanedQuestion,
        options: cleanedOptions.map((label, idx) => ({
          id: `${pollId}_opt_${idx}`,
          label,
          voteCount: 0,
        })),
      };
    }

    // Önce görsel kalıcı klasöre kaydedilir; başarısız olursa story oluşmaz.
    const savedUri = await storageService.saveImage(imageUri);

    const newStory: Story = {
      id: `story_u_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      authorId,
      imageUrl: savedUri,
      overlayText: cleanedOverlay || undefined,
      poll: builtPoll,
      createdAt: new Date().toISOString(),
    };

    const existing = await loadUserStories();
    await saveUserStories([...existing, newStory]);

    return newStory;
  },

  async markSeen(viewerId, storyId) {
    const seenMap = await loadSeenMap();
    const current = seenMap[viewerId] ?? [];
    if (current.includes(storyId)) return current;

    const next = [...current, storyId];
    await saveSeenMap({ ...seenMap, [viewerId]: next });
    return next;
  },

  async vote(viewerId, storyId, pollId, optionId) {
    const activeStories = await loadAllActiveStories();
    const story = activeStories.find((s) => s.id === storyId && s.poll?.id === pollId);
    if (!story?.poll) return null;

    const votesMap = await loadVotesMap();

    // Story sahibi kendi anketinde oylayamaz; her kullanıcı poll başına yalnızca 1 kez oy verebilir.
    const isOwner = story.authorId === viewerId;
    const alreadyVoted = Boolean(votesMap[viewerId]?.[pollId]);
    const validOption = story.poll.options.some((o) => o.id === optionId);

    if (!isOwner && !alreadyVoted && validOption) {
      const nextVotes: VotesMap = {
        ...votesMap,
        [viewerId]: {
          ...(votesMap[viewerId] ?? {}),
          [pollId]: optionId,
        },
      };
      await saveVotesMap(nextVotes);
      return computePollResult(viewerId, story.poll, story.authorId, nextVotes);
    }

    return computePollResult(viewerId, story.poll, story.authorId, votesMap);
  },

  async getPollResults(viewerId, poll, ownerId) {
    const votesMap = await loadVotesMap();
    return computePollResult(viewerId, poll, ownerId, votesMap);
  },
};
