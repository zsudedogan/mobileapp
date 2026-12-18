import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { EditPostModal } from '@/components/feed/EditPostModal';
import { PostCard } from '@/components/feed/PostCard';
import { InspirationSection } from '@/components/inspiration';
import { AppText, Avatar } from '@/components/ui';
import { shouldShowInspirationForPostType } from '@/services/inspirationService';
import { useAuthStore } from '@/store/authStore';
import { applyPostInteractions, mergePostComments, useFeedStore } from '@/store/feedStore';
import { useStylistStore } from '@/store/stylistStore';
import { colors, fonts, radius, spacing } from '@/theme';
import type { CommentWithAuthor } from '@/types/models';
import { formatRelativeTime } from '@/utils/relativeTime';

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const postId = Array.isArray(id) ? id[0] : id;

  const user = useAuthStore((s) => s.user);
  const viewerId = user?.id;

  const basePost = useFeedStore((s) => (postId ? s.postsById[postId] : undefined));
  const baseCommentsByPost = useFeedStore((s) => s.baseCommentsByPost);
  const likedByUser = useFeedStore((s) => s.likedByUser);
  const addedComments = useFeedStore((s) => s.addedComments);
  const loadPostDetail = useFeedStore((s) => s.loadPostDetail);
  const toggleLike = useFeedStore((s) => s.toggleLike);
  const addComment = useFeedStore((s) => s.addComment);
  const updatePost = useFeedStore((s) => s.updatePost);
  const deletePost = useFeedStore((s) => s.deletePost);
  const deleteComment = useFeedStore((s) => s.deleteComment);

  const [loadingDetail, setLoadingDetail] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [isSuggestion, setIsSuggestion] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [editingOpen, setEditingOpen] = useState(false);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    let active = true;
    if (!postId) {
      setLoadingDetail(false);
      return;
    }

    setLoadingDetail(true);
    loadPostDetail(postId, viewerId).finally(() => {
      if (active) setLoadingDetail(false);
    });

    return () => {
      active = false;
    };
  }, [postId, viewerId, loadPostDetail]);

  const post = useMemo(() => {
    if (!basePost) return null;
    return applyPostInteractions(basePost, viewerId, likedByUser, addedComments);
  }, [basePost, viewerId, likedByUser, addedComments]);

  const comments = useMemo(
    () => (postId ? mergePostComments(postId, baseCommentsByPost, addedComments) : []),
    [postId, baseCommentsByPost, addedComments],
  );

  const isPostOwner = Boolean(post && viewerId && post.authorId === viewerId);

  async function handleSendComment() {
    if (!postId || !user || !commentText.trim() || submitting) return;

    setSubmitting(true);
    setSubmitError(null);
    const draft = commentText;
    const suggestionFlag = isSuggestion;

    setCommentText('');
    setIsSuggestion(false);

    try {
      await addComment({
        postId,
        author: user,
        text: draft,
        isSuggestion: suggestionFlag,
      });
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch {
      setCommentText(draft);
      setIsSuggestion(suggestionFlag);
      setSubmitError('Yorum gönderilemedi. Tekrar dene.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeletePost() {
    if (!post) return;
    try {
      await deletePost(post.id);
      router.back();
    } catch (err) {
      Alert.alert(
        'Gönderi silinemedi',
        err instanceof Error && err.message ? err.message : 'Lütfen tekrar dene.',
      );
    }
  }

  function handleConfirmDeleteComment(commentId: string) {
    if (!postId) return;
    Alert.alert(
      'Yorumu sil',
      'Bu yorum kalıcı olarak silinecek. Devam etmek istiyor musun?',
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Sil',
          style: 'destructive',
          onPress: () => {
            deleteComment(postId, commentId).catch((err) => {
              Alert.alert(
                'Yorum silinemedi',
                err instanceof Error && err.message ? err.message : 'Lütfen tekrar dene.',
              );
            });
          },
        },
      ],
    );
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      {/* Üst başlık ve geri butonu */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Geri dön"
          style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.65 }]}
        >
          <Ionicons name="arrow-back" size={22} color={colors.black} />
        </Pressable>
        <AppText variant="title" style={styles.headerTitle}>Gönderi</AppText>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        {loadingDetail && !post ? (
          <View style={styles.centered}>
            <ActivityIndicator color={colors.brown} />
            <AppText variant="caption" muted>Gönderi yükleniyor…</AppText>
          </View>
        ) : !post ? (
          <View style={styles.centered}>
            <Ionicons name="lock-closed-outline" size={28} color={colors.brown} />
            <AppText variant="heading">Gönderi bulunamadı</AppText>
            <AppText variant="caption" muted style={{ textAlign: 'center' }}>
              Bu gönderi kaldırılmış veya yalnızca onaylı takipçilere açık olabilir.
            </AppText>
          </View>
        ) : (
          <>
            <ScrollView
              ref={scrollRef}
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <PostCard
                post={post}
                isOwner={isPostOwner}
                collapsibleCaption={false}
                onEdit={isPostOwner ? () => setEditingOpen(true) : undefined}
                onDelete={isPostOwner ? handleDeletePost : undefined}
                onToggleLike={() => {
                  if (!viewerId) return;
                  toggleLike(post.id, viewerId).catch((err) => {
                    Alert.alert(
                      'Beğeni güncellenemedi',
                      err instanceof Error && err.message ? err.message : 'Lütfen tekrar dene.',
                    );
                  });
                }}
              />

              {shouldShowInspirationForPostType(post.type) ? (
                <Pressable
                  onPress={() => {
                    const prompt = [post.question?.trim(), post.caption?.trim()]
                      .filter(Boolean)
                      .join(' — ');
                    useStylistStore.getState().setDraftInput(prompt, post.id);
                    router.push('/(tabs)/stylist');
                  }}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.askStylistBtn, pressed && { opacity: 0.78 }]}
                >
                  <Ionicons name="sparkles-outline" size={18} color={colors.brown} />
                  <AppText variant="caption" style={styles.askStylistText}>
                    Stilistten fikir al
                  </AppText>
                  <Ionicons name="chevron-forward" size={16} color={colors.brownSoft} />
                </Pressable>
              ) : null}

              <View style={styles.commentsSection}>
                <View style={styles.commentsHeader}>
                  <AppText variant="heading">Yorumlar ve öneriler</AppText>
                  <AppText variant="caption" muted>{comments.length}</AppText>
                </View>

                {comments.length === 0 ? (
                  <View style={styles.emptyComments}>
                    <AppText variant="caption" muted>
                      Henüz yorum yok. İlk fikri veya kombin önerisini sen yaz.
                    </AppText>
                  </View>
                ) : (
                  <View style={styles.commentList}>
                    {comments.map((comment) => (
                      <CommentRow
                        key={comment.id}
                        comment={comment}
                        canDelete={Boolean(viewerId && comment.authorId === viewerId && !comment.id.startsWith('temp_'))}
                        onDelete={() => handleConfirmDeleteComment(comment.id)}
                      />
                    ))}
                  </View>
                )}
              </View>

              {shouldShowInspirationForPostType(post.type) ? (
                <InspirationSection
                  queryText={`${post.question ?? ''} ${post.caption}`}
                  postType={post.type}
                  excludePostId={post.id}
                />
              ) : null}
            </ScrollView>

            {/* Yorum yazma alanı */}
            <View style={styles.composer}>
              <Pressable
                onPress={() => setIsSuggestion((v) => !v)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSuggestion }}
                style={[styles.suggestionToggle, isSuggestion && styles.suggestionToggleActive]}
              >
                <Ionicons
                  name={isSuggestion ? 'sparkles' : 'sparkles-outline'}
                  size={14}
                  color={isSuggestion ? colors.white : colors.brown}
                />
                <AppText
                  variant="caption"
                  style={[styles.suggestionToggleText, isSuggestion && styles.suggestionToggleTextActive]}
                >
                  Öneri olarak gönder
                </AppText>
              </Pressable>

              {submitError ? (
                <AppText variant="caption" style={{ color: colors.danger }}>
                  {submitError}
                </AppText>
              ) : null}

              <View style={styles.inputRow}>
                <TextInput
                  value={commentText}
                  onChangeText={setCommentText}
                  placeholder={isSuggestion ? 'Kombin veya parça önerini yaz…' : 'Yorumunu yaz…'}
                  placeholderTextColor={colors.brownSoft}
                  multiline
                  maxLength={400}
                  style={styles.input}
                />
                <Pressable
                  onPress={handleSendComment}
                  disabled={!commentText.trim() || submitting}
                  accessibilityRole="button"
                  accessibilityLabel="Gönder"
                  style={({ pressed }) => [
                    styles.sendButton,
                    (!commentText.trim() || submitting) && styles.sendButtonDisabled,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <Ionicons name="arrow-up" size={18} color={colors.white} />
                </Pressable>
              </View>
            </View>
          </>
        )}
      </KeyboardAvoidingView>

      <EditPostModal
        post={editingOpen && post ? post : null}
        onClose={() => setEditingOpen(false)}
        onSave={updatePost}
      />
    </SafeAreaView>
  );
}

function CommentRow({
  comment,
  canDelete,
  onDelete,
}: {
  comment: CommentWithAuthor;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const isSuggestion = comment.isSuggestion;
  const openAuthor = () => {
    router.push({ pathname: '/user/[username]', params: { username: comment.author.username } });
  };

  return (
    <View style={[styles.commentCard, isSuggestion && styles.suggestionCard]}>
      <Pressable onPress={openAuthor} hitSlop={6} style={({ pressed }) => pressed && { opacity: 0.72 }}>
        <Avatar
          uri={comment.author.avatarUrl}
          name={comment.author.displayName || comment.author.username}
          size={32}
        />
      </Pressable>
      <View style={styles.commentBody}>
        <View style={styles.commentMetaRow}>
          <Pressable onPress={openAuthor} hitSlop={6} style={({ pressed }) => pressed && { opacity: 0.72 }}>
            <AppText variant="caption" style={styles.commentUsername} numberOfLines={1}>
              @{comment.author.username}
            </AppText>
          </Pressable>
          <View style={styles.commentMetaRight}>
            <AppText variant="caption" muted style={styles.commentTime}>
              {formatRelativeTime(comment.createdAt)}
            </AppText>
            {canDelete ? (
              <Pressable
                onPress={onDelete}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Yorumu sil"
                style={({ pressed }) => pressed && { opacity: 0.6 }}
              >
                <Ionicons name="trash-outline" size={14} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
        </View>

        {isSuggestion ? (
          <View style={styles.suggestionPill}>
            <Ionicons name="sparkles" size={11} color={colors.brown} />
            <AppText variant="caption" style={styles.suggestionPillText}>
              Kombin önerisi
            </AppText>
          </View>
        ) : null}

        <AppText variant="body" style={styles.commentText}>
          {comment.text}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    backgroundColor: colors.cream,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    textAlign: 'center',
  },
  headerSpacer: {
    width: 36,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.sm,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
  },
  askStylistBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 13,
    borderRadius: radius.md,
    backgroundColor: colors.beige,
    borderWidth: 1,
    borderColor: colors.beigeDeep,
  },
  askStylistText: {
    flex: 1,
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.black,
  },
  commentsSection: {
    gap: spacing.md,
  },
  commentsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  emptyComments: {
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  commentList: {
    gap: spacing.sm + 2,
  },
  commentCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm + 2,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  suggestionCard: {
    backgroundColor: colors.beige,
    borderColor: colors.beigeDeep,
    borderLeftWidth: 3,
    borderLeftColor: colors.brown,
  },
  commentBody: {
    flex: 1,
    gap: 4,
  },
  commentMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  commentMetaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  commentUsername: {
    fontFamily: fonts.bodyMedium,
    color: colors.black,
    flexShrink: 1,
  },
  commentTime: {
    fontSize: 12,
  },
  suggestionPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: colors.cream,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.beigeDeep,
  },
  suggestionPillText: {
    fontSize: 11,
    lineHeight: 15,
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
  },
  commentText: {
    fontSize: 14,
    lineHeight: 20,
  },
  composer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm + 2,
    paddingBottom: spacing.sm + 2,
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.cream,
  },
  suggestionToggle: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  suggestionToggleActive: {
    backgroundColor: colors.brown,
    borderColor: colors.brown,
  },
  suggestionToggleText: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
  },
  suggestionToggleTextActive: {
    color: colors.white,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.black,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.35,
  },
});
