import type { PostType } from '@/types/models';

export const POST_TYPE_LABELS: Record<PostType, string> = {
  daily_outfit: 'Günlük kombin',
  outfit_request: 'Kombin önerisi',
  styling_question: 'Kombinleme sorusu',
  undecided: 'Kararsızım',
};

export function getPostTypeLabel(type: PostType): string {
  return POST_TYPE_LABELS[type];
}
