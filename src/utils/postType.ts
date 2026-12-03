import type { ComponentProps } from 'react';
import type { Ionicons } from '@expo/vector-icons';
import type { PostType } from '@/types/models';

type IconName = ComponentProps<typeof Ionicons>['name'];

export const POST_TYPE_LABELS: Record<PostType, string> = {
  daily_outfit: 'Günlük kombin',
  outfit_request: 'Kombin önerisi',
  styling_question: 'Kombinleme sorusu',
  undecided: 'Kararsızım',
};

export type PostTypeConfig = {
  type: PostType;
  label: string;
  createTitle: string;
  createHint: string;
  icon: IconName;
  requiresQuestion: boolean;
  sampleQuestions: string[];
};

export const POST_TYPE_CONFIGS: PostTypeConfig[] = [
  {
    type: 'daily_outfit',
    label: POST_TYPE_LABELS.daily_outfit,
    createTitle: 'Günlük kombin',
    createHint: 'Bugünkü stilini paylaş',
    icon: 'shirt-outline',
    requiresQuestion: false,
    sampleQuestions: [
      'Bugünkü kombin nasıl olmuş?',
      'Sizce buna ne eklemeliyim?',
      'Bu ton uyumu yakışmış mı?',
    ],
  },
  {
    type: 'outfit_request',
    label: POST_TYPE_LABELS.outfit_request,
    createTitle: 'Kombin önerisi isteme',
    createHint: 'Bir plan ya da parça için öneri al',
    icon: 'sparkles-outline',
    requiresQuestion: true,
    sampleQuestions: [
      'Sizce buna ne eklemeliyim?',
      'Akşam yemeği için nasıl tamamlamalıyım?',
      'Üstüne nasıl bir ceket önerirsiniz?',
    ],
  },
  {
    type: 'styling_question',
    label: POST_TYPE_LABELS.styling_question,
    createTitle: 'Kombinleme sorusu',
    createHint: 'Kıyafet veya aksesuar eşleştirme sor',
    icon: 'bag-handle-outline',
    requiresQuestion: true,
    sampleQuestions: [
      'Bu çantayı nasıl kombinleyebilirim?',
      'Buna hangi ayakkabı gider?',
      'Altına hangi renk pantolon uyar?',
    ],
  },
  {
    type: 'undecided',
    label: POST_TYPE_LABELS.undecided,
    createTitle: 'Kararsız kaldım',
    createHint: 'Seçenekler arasında fikir al',
    icon: 'help-circle-outline',
    requiresQuestion: true,
    sampleQuestions: [
      'Sizce hangisini seçmeliyim?',
      '1. mi yoksa 2. kombin mi daha iyi?',
      'Hangi ayakkabı daha dengeli durur?',
    ],
  },
];

export function getPostTypeLabel(type: PostType): string {
  return POST_TYPE_LABELS[type];
}

export function getPostTypeConfig(type: PostType): PostTypeConfig {
  return POST_TYPE_CONFIGS.find((c) => c.type === type) ?? POST_TYPE_CONFIGS[0];
}

export function isQuestionRequiredForType(type: PostType): boolean {
  return getPostTypeConfig(type).requiresQuestion;
}
