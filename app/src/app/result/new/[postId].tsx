import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import type { TFunction } from "i18next";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { UploadProgress } from "@/components/create/upload-progress";
import { VideoPreview } from "@/components/create/video-preview";
import { FeedMessage } from "@/components/feed/feed-states";
import { ResultHeader } from "@/components/result/result-header";
import { ResultOrigin } from "@/components/result/result-origin";
import { FormScrollView } from "@/components/ui/form-scroll-view";
import {
  BrandColors,
  Colors,
  ControlSize,
  FontFamily,
  Radius,
  Space,
  Typography,
} from "@/constants/theme";
import { useConnectivity } from "@/hooks/use-connectivity";
import { useRulesAcceptedOnReturn } from "@/hooks/use-rules-accepted-on-return";
import { track } from "@/lib/analytics";
import { openPost } from "@/lib/open-content";
import { CAN_RECORD_VIDEO, createId, MAX_VIDEO_SECONDS, pickVideo } from "@/lib/create-post";
import { fetchRecipe, type RecipeDetail } from "@/lib/recipe";
import { setAttempts, useRecreateAttempt } from "@/lib/recreate-store";
import { fetchAttempt, recreateState } from "@/lib/recreations";
import { clearResultDraft, readResultDraft, writeResultDraft } from "@/lib/result-draft";
import { MAX_RESULT_CAPTION, publishResult, type ResultFailure } from "@/lib/results";
import { askToAcceptRules } from "@/lib/rules";
import { useAuth } from "@/providers/auth-context";

const PREVIEW_WIDTH = 200;

function failureMessage(t: TFunction, reason: ResultFailure): string {
  switch (reason) {
    case "rules":
      return t("rules.acceptFirst");
    case "text":
      return t("rules.refused");
    default:
      return t(`result.errors.${reason}`);
  }
}

/**
 * "Show your result": full screen, no tabs. Reached only from a completed
 * recreation; Back leaves it completed and keeps the draft.
 */
export default function NewResultScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isLoading } = useAuth();
  const { postId = "" } = useLocalSearchParams<{ postId: string }>();
  const viewerId = user?.id ?? null;
  const attempt = useRecreateAttempt(viewerId, postId);

  useEffect(() => {
    if (!viewerId) {
      return;
    }

    let isActive = true;

    // Offline the composer still opens; publishing checks the attempt again.
    fetchAttempt(viewerId, postId).then(
      (loaded) => isActive && setAttempts(viewerId, [[postId, loaded]]),
      () => undefined,
    );

    return () => {
      isActive = false;
    };
  }, [viewerId, postId]);

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const isNotFinished =
    attempt !== undefined && ["not_started", "in_progress"].includes(recreateState(attempt));

  const renderBody = () => {
    if (isLoading) {
      return null;
    }

    if (!viewerId || isNotFinished) {
      return (
        <FeedMessage
          title={t("result.finishFirst.title")}
          message={t("result.finishFirst.message")}
          actionLabel={t("result.finishFirst.action")}
          onAction={() => router.dismissTo({ pathname: "/recipe/[postId]", params: { postId } })}
        />
      );
    }

    return <Composer key={`${viewerId}:${postId}`} viewerId={viewerId} originalPostId={postId} />;
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar style="light" />
      <ResultHeader title={t("result.yours")} onBack={goBack} />
      {renderBody()}
    </View>
  );
}

function Composer({ viewerId, originalPostId }: { viewerId: string; originalPostId: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const connectivity = useConnectivity();

  const [draft, setDraft] = useState(() => readResultDraft(viewerId, originalPostId));
  const [original, setOriginal] = useState<RecipeDetail | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [isVideoMissing, setIsVideoMissing] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const isMounted = useRef(true);

  const { video, caption } = draft;
  const isPublishing = progress !== null;
  const canPublish = video !== null && !isVideoMissing;

  const clearMessage = useCallback(() => setMessage(null), []);
  useRulesAcceptedOnReturn(message === t("rules.acceptFirst"), viewerId, clearMessage);

  useEffect(() => {
    isMounted.current = true;

    return () => {
      isMounted.current = false;
    };
  }, []);

  // Only a reference: without it the Result can still be prepared.
  useEffect(() => {
    let isActive = true;

    fetchRecipe(originalPostId).then(
      (recipe) => isActive && setOriginal(recipe),
      () => undefined,
    );

    return () => {
      isActive = false;
    };
  }, [originalPostId, connectivity]);

  const updateDraft = (changes: Partial<typeof draft>) => {
    const next = { ...draft, ...changes };

    setDraft(next);
    writeResultDraft(viewerId, originalPostId, next);
  };

  const handleVideoError = useCallback(() => setIsVideoMissing(true), []);

  const handlePick = async (source: "library" | "camera") => {
    setIsPicking(true);
    setMessage(null);

    try {
      const result = await pickVideo(source);

      if (result.status === "picked") {
        if (!video) {
          track("result_creation_started", { original_post_id: originalPostId, source });
        }

        // Another video is another post: its files are named after the id.
        updateDraft({ postId: createId(), video: result.video });
        setIsVideoMissing(false);
      } else if (result.status !== "cancelled") {
        setMessage(t(`common.video.${result.status}`, { seconds: MAX_VIDEO_SECONDS }));
      }
    } catch {
      setMessage(t("common.video.openFailed"));
    } finally {
      setIsPicking(false);
    }
  };

  const handlePublish = async () => {
    if (!canPublish || isPublishing) {
      return;
    }

    setMessage(null);
    setProgress(0);

    const result = await publishResult(viewerId, originalPostId, draft, setProgress);

    if (result.status === "published") {
      clearResultDraft(viewerId, originalPostId);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    }

    // The viewer left while it was uploading: do not take them anywhere.
    if (!isMounted.current) {
      return;
    }

    if (result.status === "failed") {
      setProgress(null);
      setMessage(failureMessage(t, result.reason));

      if (result.reason === "rules") {
        askToAcceptRules(router);
      }

      return;
    }

    openPost(router, result.postId, {
      overTabs: true,
      published: result.status === "published",
    });
  };

  const alert = message ?? (isVideoMissing ? t("result.missingVideo") : null);
  const isBusy = isPublishing || isPicking;

  return (
    <>
      <FormScrollView contentContainerStyle={styles.content} style={styles.flex}>
        <View style={styles.videoArea}>
          {canPublish ? (
            <VideoPreview
              key={video.uri}
              uri={video.uri}
              width={PREVIEW_WIDTH}
              onError={handleVideoError}
            />
          ) : (
            <View style={styles.placeholder}>
              <Text style={styles.placeholderText}>
                {t("result.intro", { seconds: MAX_VIDEO_SECONDS })}
              </Text>
            </View>
          )}

          <View style={styles.videoActions}>
            <PillButton
              label={canPublish ? t("common.video.change") : t("common.video.choose")}
              onPress={() => void handlePick("library")}
              disabled={isBusy}
            />
            {CAN_RECORD_VIDEO && !canPublish && (
              <PillButton
                label={t("common.video.record")}
                onPress={() => void handlePick("camera")}
                disabled={isBusy}
              />
            )}
          </View>
        </View>

        {original && (
          <ResultOrigin
            caption={original.caption}
            creatorUsername={original.creatorUsername}
            posterUrl={original.posterUrl}
          />
        )}

        <View style={styles.field}>
          <Text style={styles.label}>{t("result.caption")}</Text>
          <TextInput
            value={caption}
            onChangeText={(text) => updateDraft({ caption: text })}
            editable={!isPublishing}
            multiline
            maxLength={MAX_RESULT_CAPTION}
            placeholder={t("result.captionPlaceholder")}
            placeholderTextColor={Colors.dark.placeholder}
            selectionColor={BrandColors.accent.primary}
            keyboardAppearance="dark"
            accessibilityLabel={t("result.captionLabel")}
            accessibilityHint={t("common.maxCharacters", { max: MAX_RESULT_CAPTION })}
            style={styles.input}
          />
          <Text style={styles.counter}>
            {caption.length}/{MAX_RESULT_CAPTION}
          </Text>
        </View>
      </FormScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + Space[3] }]}>
        {alert ? (
          <Text style={styles.alert} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {alert}
          </Text>
        ) : (
          connectivity === "offline" &&
          !isPublishing && <Text style={styles.notice}>{t("result.offlineNotice")}</Text>
        )}

        {isPublishing && (
          <UploadProgress fraction={progress} labelColor={Colors.dark.textSecondary} />
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={message && canPublish ? t("common.tryAgain") : t("result.publish")}
          accessibilityState={{ disabled: !canPublish || isBusy, busy: isPublishing }}
          disabled={!canPublish || isBusy}
          onPress={() => void handlePublish()}
          style={({ pressed }) => [
            styles.publish,
            (pressed || !canPublish || isBusy) && styles.inactive,
          ]}
        >
          <Text style={styles.publishLabel}>
            {isPublishing
              ? t("result.publishing")
              : message && canPublish
                ? t("common.tryAgain")
                : t("result.publish")}
          </Text>
        </Pressable>
      </View>
    </>
  );
}

function PillButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, (pressed || disabled) && styles.inactive]}
    >
      <Text style={styles.pillLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },

  container: {
    flex: 1,
    backgroundColor: BrandColors.background.inverse,
  },

  content: {
    flexGrow: 1,
    gap: Space[4],
    paddingHorizontal: Space[4],
    paddingTop: Space[2],
    paddingBottom: Space[6],
  },

  videoArea: {
    alignItems: "center",
    gap: Space[3],
  },

  placeholder: {
    width: PREVIEW_WIDTH,
    aspectRatio: 9 / 16,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Space[4],
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.dark.border,
    backgroundColor: Colors.dark.backgroundElement,
  },

  placeholderText: {
    ...Typography.bodySmall,
    color: Colors.dark.textSecondary,
    textAlign: "center",
  },

  videoActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: Space[2],
  },

  pill: {
    minHeight: ControlSize.minTouchTarget,
    justifyContent: "center",
    paddingHorizontal: Space[4],
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: BrandColors.text.inverse,
  },

  pillLabel: {
    color: BrandColors.text.inverse,
    fontFamily: FontFamily.button,
    fontSize: 14,
    lineHeight: 20,
  },

  field: {
    gap: Space[2],
  },

  label: {
    ...Typography.caption,
    color: Colors.dark.textSecondary,
  },

  input: {
    ...Typography.body,
    // Multiline text inputs clip ascenders with a fixed line height.
    lineHeight: undefined,
    minHeight: 72,
    padding: Space[3],
    borderWidth: 1,
    borderRadius: Radius.md,
    borderColor: Colors.dark.border,
    backgroundColor: Colors.dark.backgroundElement,
    color: BrandColors.text.inverse,
    textAlignVertical: "top",
  },

  counter: {
    ...Typography.caption,
    color: Colors.dark.textSecondary,
    textAlign: "right",
  },

  footer: {
    gap: Space[3],
    paddingHorizontal: Space[4],
    paddingTop: Space[3],
  },

  alert: {
    ...Typography.caption,
    color: "#FF8A80",
    textAlign: "center",
  },

  notice: {
    ...Typography.caption,
    color: Colors.dark.textSecondary,
    textAlign: "center",
  },

  publish: {
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: Radius.full,
    backgroundColor: BrandColors.accent.primary,
  },

  publishLabel: {
    ...Typography.button,
    color: BrandColors.text.primary,
  },

  inactive: {
    opacity: 0.6,
  },
});
