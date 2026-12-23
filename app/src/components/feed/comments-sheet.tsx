import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useColorScheme,
  View,
} from "react-native";

import { SafetySheet } from "@/components/safety/safety-sheet";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { UserAvatar } from "@/components/user-avatar";
import {
  BrandColors,
  Colors,
  ControlSize,
  FontFamily,
  Radius,
  Space,
  Typography,
} from "@/constants/theme";
import { track } from "@/lib/analytics";
import {
  addComment,
  COMMENT_MAX_LENGTH,
  type CommentsCursor,
  deleteComment,
  fetchComments,
  normalizeCommentBody,
  type PostComment,
} from "@/lib/comments";
import { formatAge } from "@/lib/format";
import { classifyRequestFailure } from "@/lib/network";
import { useIsBlocked } from "@/lib/removed-content";
import { askToAcceptRules, isRulesError, isTextRefused } from "@/lib/rules";
import type { SafetyTarget } from "@/lib/safety";

type CommentsSheetProps = {
  /** The post whose comments are shown; null hides the sheet. */
  postId: string | null;
  viewerId: string | null;
  /** Where it was opened, for analytics. */
  source: string;
  onClose: () => void;
  /** The sheet has finished closing. */
  onClosed?: () => void;
  onOpenProfile: (userId: string) => void;
  /** Guest tapped the composer: the screen opens the AuthGate. */
  onRequireAuth: () => void;
  /** Keeps the feed's comment counter in step (+1 / -1). */
  onCountChange: (postId: string, delta: number) => void;
};

type LoadStatus = "loading" | "ready" | "error";

/**
 * Comments for one post, newest first, in a sheet that keeps the video visible.
 * Anyone who can see the post can read; writing needs an account.
 * Nothing is shown as posted until the server has it.
 */
export function CommentsSheet({
  postId,
  viewerId,
  source,
  onClose,
  onClosed,
  onOpenProfile,
  onRequireAuth,
  onCountChange,
}: CommentsSheetProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = colorScheme === "dark" ? Colors.dark : Colors.light;

  const [comments, setComments] = useState<PostComment[]>([]);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [nextCursor, setNextCursor] = useState<CommentsCursor | null>(null);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [safetyTarget, setSafetyTarget] = useState<SafetyTarget | null>(null);
  const isBlocked = useIsBlocked(viewerId);
  const loadingMoreRef = useRef(false);
  const draftOwnerRef = useRef<string | null>(null);

  // Each opening starts clean and loads the first page.
  useEffect(() => {
    if (!postId) {
      return;
    }

    let isActive = true;
    setComments([]);
    setNextCursor(null);
    setStatus("loading");
    setSendError(null);

    fetchComments(postId).then(
      (page) => {
        if (isActive) {
          setComments(page.comments);
          setNextCursor(page.nextCursor);
          setStatus("ready");
        }
      },
      () => {
        if (isActive) {
          setStatus("error");
        }
      },
    );

    return () => {
      isActive = false;
    };
  }, [postId, attempt]);

  // A draft belongs to one viewer and one post: never carry it to another. Closing
  // the sheet keeps it, so accepting the rules does not lose what was written.
  useEffect(() => {
    if (!postId) {
      return;
    }

    const owner = `${viewerId}:${postId}`;

    if (draftOwnerRef.current !== owner) {
      draftOwnerRef.current = owner;
      setDraft("");
    }
  }, [postId, viewerId]);

  const loadMore = useCallback(() => {
    if (!postId || !nextCursor || loadingMoreRef.current) {
      return;
    }

    loadingMoreRef.current = true;
    setIsLoadingMore(true);

    fetchComments(postId, nextCursor)
      .then(
        (page) => {
          setComments((current) => {
            const seen = new Set(current.map((comment) => comment.id));
            return [...current, ...page.comments.filter((comment) => !seen.has(comment.id))];
          });
          setNextCursor(page.nextCursor);
        },
        () => {
          // Keep what is loaded; reaching the end again retries.
        },
      )
      .finally(() => {
        loadingMoreRef.current = false;
        setIsLoadingMore(false);
      });
  }, [postId, nextCursor]);

  const handleSend = useCallback(async () => {
    if (!postId || !viewerId || isSending) {
      return;
    }

    const body = normalizeCommentBody(draft);

    if (!body) {
      return;
    }

    setIsSending(true);
    setSendError(null);

    try {
      const comment = await addComment(viewerId, postId, body);
      setComments((current) => [comment, ...current]);
      setDraft("");
      onCountChange(postId, 1);
      track("comment_created", { post_id: postId, source });
    } catch (error) {
      if (isRulesError(error)) {
        askToAcceptRules(router, onClose);
        return;
      }

      // The draft stays so nothing the viewer wrote is lost.
      if (isTextRefused(error)) {
        setSendError(t("rules.refused"));
        return;
      }

      setSendError(
        classifyRequestFailure(error) === "offline"
          ? t("feed.comments.sendOffline")
          : t("feed.comments.sendFailed"),
      );
    } finally {
      setIsSending(false);
    }
  }, [postId, viewerId, source, isSending, draft, onCountChange, router, onClose, t]);

  const handleDelete = useCallback(
    (comment: PostComment) => {
      if (!viewerId) {
        return;
      }

      Alert.alert(t("feed.comments.deleteTitle"), t("common.cannotBeUndone"), [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.delete"),
          style: "destructive",
          onPress: () => {
            deleteComment(viewerId, comment.id).then(
              () => {
                setComments((current) => current.filter((item) => item.id !== comment.id));
                onCountChange(comment.postId, -1);
                track("comment_deleted", { post_id: comment.postId, source });
              },
              (error: unknown) => {
                Alert.alert(
                  t("feed.comments.deleteFailed"),
                  classifyRequestFailure(error) === "offline"
                    ? t("feed.comments.deleteOffline")
                    : t("feed.comments.retry"),
                );
              },
            );
          },
        },
      ]);
    },
    [viewerId, source, onCountChange, t],
  );

  // The server already leaves them out; this is for the ones on screen.
  const handleBlocked = (userId: string) => {
    if (postId) {
      onCountChange(postId, -comments.filter((comment) => comment.author.id === userId).length);
    }
  };

  const canSend = normalizeCommentBody(draft) !== null && !isSending;
  const remaining = COMMENT_MAX_LENGTH - draft.length;

  const renderComment = ({ item }: { item: PostComment }) => {
    const handle = item.author.username ? `@${item.author.username}` : t("common.member");
    const isOwn = item.author.id === viewerId;
    const age = formatAge(t, item.createdAt);

    return (
      <View style={styles.comment}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.openProfileOf", { handle })}
          hitSlop={6}
          onPress={() => onOpenProfile(item.author.id)}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <UserAvatar
            uri={item.author.avatarUrl}
            size={32}
            accessibilityLabel={t("common.photoOf", { handle })}
          />
        </Pressable>

        <View
          style={styles.commentBody}
          accessible
          accessibilityLabel={`${handle}, ${age}: ${item.body}`}
        >
          <Text style={[styles.meta, { color: colors.textSecondary }]}>
            <Text style={[styles.handle, { color: colors.text }]}>{handle}</Text>
            {`  ${age}`}
          </Text>
          <Text style={[styles.text, { color: colors.text }]}>{item.body}</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            isOwn ? t("feed.comments.deleteOwn") : t("feed.comments.moreAbout", { handle })
          }
          accessibilityHint={isOwn ? undefined : t("feed.comments.moreHint")}
          onPress={() =>
            isOwn
              ? handleDelete(item)
              : setSafetyTarget({
                  type: "comment",
                  id: item.id,
                  userId: item.author.id,
                  username: item.author.username,
                })
          }
          style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
        >
          <Ionicons
            name={isOwn ? "trash-outline" : "ellipsis-horizontal"}
            size={18}
            color={colors.textSecondary}
          />
        </Pressable>
      </View>
    );
  };

  const renderBody = () => {
    if (status === "loading") {
      return (
        <View style={styles.center}>
          <ActivityIndicator
            color={BrandColors.accent.primary}
            accessibilityLabel={t("feed.comments.loading")}
          />
        </View>
      );
    }

    if (status === "error") {
      return (
        <View style={styles.center}>
          <Text style={[styles.text, styles.centered, { color: colors.text }]}>
            {t("feed.comments.loadFailed")}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("common.tryAgain")}
            onPress={() => setAttempt((value) => value + 1)}
            style={({ pressed }) => [styles.retry, pressed && styles.pressed]}
          >
            <Text style={styles.retryLabel}>{t("common.tryAgain")}</Text>
          </Pressable>
        </View>
      );
    }

    const visible = comments.filter((comment) => !isBlocked(comment.author.id));

    return (
      <FlatList
        data={visible}
        keyExtractor={(comment) => comment.id}
        renderItem={renderComment}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={visible.length === 0 ? styles.emptyContainer : styles.list}
        ListEmptyComponent={
          <View style={styles.center}>
            <Ionicons name="chatbubble-ellipses-outline" size={28} color={colors.textSecondary} />
            <Text style={[styles.text, styles.centered, { color: colors.textSecondary }]}>
              {t("feed.comments.empty")}
            </Text>
          </View>
        }
        ListFooterComponent={
          isLoadingMore ? (
            <ActivityIndicator style={styles.footer} color={BrandColors.accent.primary} />
          ) : null
        }
      />
    );
  };

  return (
    <BottomSheet
      visible={postId !== null}
      onClose={onClose}
      onClosed={onClosed}
      heightRatio={0.7}
      closeLabel={t("feed.comments.close")}
      header={
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
            {t("feed.comments.title")}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("feed.comments.close")}
            onPress={onClose}
            style={({ pressed }) => [styles.close, pressed && styles.pressed]}
          >
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
        </View>
      }
    >
      <View style={styles.container}>{renderBody()}</View>

      <View style={[styles.composer, { borderTopColor: colors.border }]}>
        {sendError && (
          <Text
            accessibilityRole="alert"
            style={[styles.error, { color: colorScheme === "dark" ? "#FF8A80" : "#C62828" }]}
          >
            {sendError}
          </Text>
        )}

        {viewerId ? (
          <View style={styles.inputRow}>
            <TextInput
              value={draft}
              onChangeText={(value) => {
                setDraft(value);
                setSendError(null);
              }}
              placeholder={t("feed.comments.placeholder")}
              placeholderTextColor={colors.placeholder}
              accessibilityLabel={t("feed.comments.inputLabel")}
              maxLength={COMMENT_MAX_LENGTH}
              multiline
              editable={!isSending}
              style={[
                styles.input,
                { color: colors.text, backgroundColor: colors.backgroundElement },
              ]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("feed.comments.send")}
              accessibilityState={{ disabled: !canSend, busy: isSending }}
              disabled={!canSend}
              onPress={() => {
                void handleSend();
              }}
              style={({ pressed }) => [styles.send, (!canSend || pressed) && styles.sendInactive]}
            >
              {isSending ? (
                <ActivityIndicator color={BrandColors.text.primary} />
              ) : (
                <Ionicons name="arrow-up" size={20} color={BrandColors.text.primary} />
              )}
            </Pressable>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("feed.comments.logIn")}
            accessibilityHint={t("common.hints.opensSignIn")}
            onPress={onRequireAuth}
            style={({ pressed }) => [
              styles.input,
              styles.guestPrompt,
              { backgroundColor: colors.backgroundElement },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.text, { color: colors.textSecondary }]}>
              {t("feed.comments.logIn")}
            </Text>
          </Pressable>
        )}

        {viewerId && remaining <= 100 && (
          <Text style={[styles.counter, { color: colors.textSecondary }]}>
            {t("feed.comments.remaining", { count: remaining })}
          </Text>
        )}
      </View>

      {/* Inside this sheet: iOS only opens a modal over the one in front. */}
      <SafetySheet
        target={safetyTarget}
        viewerId={viewerId}
        source="comments"
        onClose={() => setSafetyTarget(null)}
        onRequireAuth={onRequireAuth}
        onBlocked={handleBlocked}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },

  header: {
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  title: {
    fontFamily: FontFamily.heading,
    fontSize: 16,
    lineHeight: 22,
  },

  close: {
    position: "absolute",
    right: Space[2],
    width: ControlSize.minTouchTarget,
    height: ControlSize.minTouchTarget,
    alignItems: "center",
    justifyContent: "center",
  },

  list: {
    paddingVertical: Space[2],
  },

  emptyContainer: {
    flexGrow: 1,
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Space[3],
    padding: Space[6],
  },

  centered: {
    textAlign: "center",
  },

  comment: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: Space[3],
    paddingHorizontal: Space[4],
    paddingVertical: Space[3],
  },

  commentBody: {
    flex: 1,
    gap: 2,
  },

  meta: {
    ...Typography.meta,
  },

  handle: {
    fontFamily: FontFamily.meta,
  },

  text: {
    ...Typography.bodySmall,
  },

  iconButton: {
    width: ControlSize.minTouchTarget,
    height: ControlSize.minTouchTarget,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -Space[3],
  },

  footer: {
    paddingVertical: Space[4],
  },

  retry: {
    minHeight: ControlSize.minTouchTarget,
    justifyContent: "center",
    paddingHorizontal: Space[4],
  },

  retryLabel: {
    color: BrandColors.accent.primary,
    fontFamily: FontFamily.button,
    fontSize: 15,
  },

  composer: {
    gap: Space[2],
    paddingHorizontal: Space[4],
    paddingVertical: Space[3],
    borderTopWidth: StyleSheet.hairlineWidth,
  },

  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: Space[2],
  },

  input: {
    flex: 1,
    minHeight: ControlSize.minTouchTarget,
    maxHeight: 120,
    paddingHorizontal: Space[4],
    paddingTop: Space[3],
    paddingBottom: Space[3],
    borderRadius: Radius.lg,
    fontFamily: FontFamily.body,
    fontSize: 15,
    lineHeight: 20,
  },

  guestPrompt: {
    justifyContent: "center",
    paddingTop: 0,
    paddingBottom: 0,
  },

  send: {
    width: ControlSize.minTouchTarget,
    height: ControlSize.minTouchTarget,
    borderRadius: Radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: BrandColors.accent.primary,
  },

  sendInactive: {
    opacity: 0.4,
  },

  counter: {
    ...Typography.meta,
    textAlign: "right",
  },

  error: {
    ...Typography.bodySmall,
  },

  pressed: {
    opacity: 0.6,
  },
});
