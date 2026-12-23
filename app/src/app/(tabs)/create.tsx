import { useRouter } from "expo-router";
import type { TFunction } from "i18next";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Alert, Pressable, StyleSheet, Text, TextInput, useColorScheme, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AuthGate } from "@/components/auth-gate";
import { RecipeEditor } from "@/components/create/recipe-editor";
import { UploadProgress } from "@/components/create/upload-progress";
import { VideoPreview } from "@/components/create/video-preview";
import { ThemedText } from "@/components/themed-text";
import { Button } from "@/components/ui/button";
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
import { useGoHome } from "@/hooks/use-go-home";
import { useRulesAcceptedOnReturn } from "@/hooks/use-rules-accepted-on-return";
import { track } from "@/lib/analytics";
import {
  CAN_RECORD_VIDEO,
  createId,
  MAX_CAPTION_LENGTH,
  MAX_TAGS,
  MAX_VIDEO_SECONDS,
  normalizeTags,
  pickVideo,
  POST_CATEGORIES,
  publishPost,
  type PickedVideo,
  type PostCategory,
  type PublishFailure,
} from "@/lib/create-post";
import { difficultyLabel } from "@/lib/format";
import {
  buildRecipePayload,
  DIFFICULTY_LEVELS,
  emptyRecipe,
  RECIPE_LIMITS,
  type Difficulty,
  type RecipeDraft,
  type RecipeIssue,
} from "@/lib/recipe-editor";
import { askToAcceptRules } from "@/lib/rules";
import { useAuth } from "@/providers/auth-context";

function publishFailureMessage(t: TFunction, reason: PublishFailure): string {
  switch (reason) {
    case "rules":
      return t("rules.acceptFirst");
    case "text":
      return t("rules.refused");
    default:
      return t(`create.errors.${reason}`);
  }
}

/** The limit each message mentions, if any. */
const RECIPE_ISSUE_LIMITS: Record<RecipeIssue, number> = {
  no_steps: 1,
  minutes: RECIPE_LIMITS.maxMinutes,
  step_too_long: RECIPE_LIMITS.maxInstruction,
  product_incomplete: 1,
  too_many_steps: RECIPE_LIMITS.maxSteps,
  too_many_products: RECIPE_LIMITS.maxProducts,
};

export default function CreateScreen() {
  return (
    <AuthGate returnTo="create">
      <CreateForm />
    </AuthGate>
  );
}

function CreateForm() {
  const { t } = useTranslation();
  const router = useRouter();
  const goHome = useGoHome();
  const { user } = useAuth();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const colors = isDark ? Colors.dark : Colors.light;
  // Same error colors as Edit profile.
  const errorColor = isDark ? "#FF8A80" : "#C62828";
  const connectivity = useConnectivity();

  const [video, setVideo] = useState<PickedVideo | null>(null);
  // Renewed with each picked video, so retrying does not upload it again.
  const [postId, setPostId] = useState(createId);
  const [caption, setCaption] = useState("");
  const [category, setCategory] = useState<PostCategory | null>(null);
  const [tagsInput, setTagsInput] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null);
  const [recipe, setRecipe] = useState<RecipeDraft | null>(null);
  const [isPicking, setIsPicking] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const isPublishing = progress !== null;
  const tags = normalizeTags(tagsInput);
  const isOffline = connectivity === "offline";

  const clearMessage = useCallback(() => setMessage(null), []);
  useRulesAcceptedOnReturn(message === t("rules.acceptFirst"), user?.id, clearMessage);

  const reset = () => {
    setVideo(null);
    setCaption("");
    setCategory(null);
    setTagsInput("");
    setDifficulty(null);
    setRecipe(null);
    setProgress(null);
    setMessage(null);
  };

  const hasRecipeText =
    recipe !== null &&
    (recipe.minutes !== "" ||
      recipe.products.length > 0 ||
      recipe.steps.some((step) => step.title !== "" || step.instruction !== ""));

  /** A Recipe takes time to write: ask before throwing it away. */
  const confirmLoss = (title: string, action: string, hasText: boolean, onConfirm: () => void) => {
    if (!hasText) {
      onConfirm();
      return;
    }

    Alert.alert(title, t("create.lossMessage"), [
      { text: t("common.keepEditing"), style: "cancel" },
      { text: action, style: "destructive", onPress: onConfirm },
    ]);
  };

  const handleDiscard = () =>
    confirmLoss(
      t("create.discardTitle"),
      t("common.discard"),
      hasRecipeText || caption.trim() !== "",
      reset,
    );

  const handleRemoveRecipe = () =>
    confirmLoss(t("create.removeRecipeTitle"), t("common.remove"), hasRecipeText, () =>
      setRecipe(null),
    );

  const handlePick = async (source: "library" | "camera") => {
    setIsPicking(true);
    setMessage(null);

    try {
      const result = await pickVideo(source);

      if (result.status === "picked") {
        if (!video) {
          track("post_creation_started", { source });
        }

        setVideo(result.video);
        setPostId(createId());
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
    if (!user || !video || isPublishing) {
      return;
    }

    setMessage(null);

    // Validate the Recipe before uploading anything.
    const built = recipe ? buildRecipePayload(recipe) : null;

    if (built && !built.ok) {
      setMessage(
        t(`create.recipeErrors.${built.issue}`, { max: RECIPE_ISSUE_LIMITS[built.issue] }),
      );
      return;
    }

    setProgress(0);

    const result = await publishPost({
      postId,
      authorId: user.id,
      video,
      caption,
      category,
      tags,
      difficulty,
      recipe: built?.payload ?? null,
      onProgress: setProgress,
    });

    if (result.status === "published") {
      reset();
      // Home shows the new post first (see the `published` param there).
      goHome({ published: result.postId });
      return;
    }

    setProgress(null);
    setMessage(publishFailureMessage(t, result.reason));

    if (result.reason === "rules") {
      askToAcceptRules(router);
    }
  };

  const renderStart = () => (
    <View style={styles.start}>
      <ThemedText type="body" style={{ color: colors.textSecondary }}>
        {t("create.intro", { seconds: MAX_VIDEO_SECONDS })}
      </ThemedText>

      <View style={styles.actions}>
        <Button
          label={t("common.video.choose")}
          onPress={() => handlePick("library")}
          isBusy={isPicking}
        />
        {CAN_RECORD_VIDEO ? (
          <Button
            label={t("common.video.record")}
            variant="outline"
            onPress={() => handlePick("camera")}
            disabled={isPicking}
          />
        ) : null}
      </View>
    </View>
  );

  const renderForm = (picked: PickedVideo) => (
    <View style={styles.form}>
      <View style={styles.previewRow}>
        <VideoPreview uri={picked.uri} width={120} />

        <View style={styles.previewActions}>
          <Button
            label={t("common.video.change")}
            variant="outline"
            onPress={() => handlePick("library")}
            disabled={isPublishing || isPicking}
          />
          <Button
            label={t("common.discard")}
            variant="ghost"
            onPress={handleDiscard}
            disabled={isPublishing}
            accessibilityHint={t("create.discardHint")}
          />
        </View>
      </View>

      <View style={styles.field}>
        <ThemedText type="bodySmall">{t("create.caption")}</ThemedText>
        <TextInput
          value={caption}
          onChangeText={setCaption}
          editable={!isPublishing}
          multiline
          maxLength={MAX_CAPTION_LENGTH}
          placeholder={t("create.captionPlaceholder")}
          placeholderTextColor={colors.placeholder}
          accessibilityLabel={t("create.caption")}
          accessibilityHint={t("common.maxCharacters", { max: MAX_CAPTION_LENGTH })}
          style={[
            styles.input,
            styles.captionInput,
            {
              backgroundColor: colors.backgroundElement,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
        />
        <Text style={[styles.helper, styles.counter, { color: colors.textSecondary }]}>
          {caption.length}/{MAX_CAPTION_LENGTH}
        </Text>
      </View>

      <View style={styles.field}>
        <ThemedText type="bodySmall" accessibilityRole="header">
          {t("create.category")}
        </ThemedText>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {POST_CATEGORIES.map((value) => {
            const isSelected = category === value;

            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityLabel={t(`common.categories.${value}`)}
                accessibilityState={{ checked: isSelected, disabled: isPublishing }}
                disabled={isPublishing}
                onPress={() => setCategory(isSelected ? null : value)}
                style={({ pressed }) => [
                  styles.chip,
                  { borderColor: colors.border },
                  isSelected && styles.chipSelected,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.chipLabel,
                    { color: isSelected ? BrandColors.text.primary : colors.text },
                  ]}
                >
                  {t(`common.categories.${value}`)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.field}>
        <ThemedText type="bodySmall">{t("create.tags")}</ThemedText>
        <TextInput
          value={tagsInput}
          onChangeText={setTagsInput}
          editable={!isPublishing}
          autoCapitalize="none"
          autoCorrect={false}
          placeholder={t("create.tagsPlaceholder")}
          placeholderTextColor={colors.placeholder}
          accessibilityLabel={t("create.tags")}
          accessibilityHint={t("create.tagsHint", { max: MAX_TAGS })}
          style={[
            styles.input,
            {
              backgroundColor: colors.backgroundElement,
              borderColor: colors.border,
              color: colors.text,
            },
          ]}
        />
        <Text style={[styles.helper, { color: colors.textSecondary }]}>
          {tags.length > 0
            ? tags.map((tag) => `#${tag}`).join("  ")
            : t("create.tagsHint", { max: MAX_TAGS })}
        </Text>
      </View>

      <View style={styles.field}>
        <ThemedText type="bodySmall" accessibilityRole="header">
          {t("create.difficulty")}
        </ThemedText>
        <View style={styles.chips} accessibilityRole="radiogroup">
          {DIFFICULTY_LEVELS.map((value) => {
            const isSelected = difficulty === value;
            const label = difficultyLabel(t, value) ?? String(value);

            return (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityLabel={label}
                accessibilityState={{ checked: isSelected, disabled: isPublishing }}
                disabled={isPublishing}
                onPress={() => setDifficulty(isSelected ? null : value)}
                style={({ pressed }) => [
                  styles.chip,
                  { borderColor: colors.border },
                  isSelected && styles.chipSelected,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.chipLabel,
                    { color: isSelected ? BrandColors.text.primary : colors.text },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.field}>
        <View style={styles.sectionHeader}>
          <ThemedText type="subtitle" accessibilityRole="header">
            {t("create.recipeTitle")}
          </ThemedText>
          {recipe && (
            <Button
              label={t("create.removeRecipe")}
              variant="ghost"
              onPress={handleRemoveRecipe}
              disabled={isPublishing}
              accessibilityHint={t("create.removeRecipeHint")}
            />
          )}
        </View>

        {recipe ? (
          <RecipeEditor draft={recipe} onChange={setRecipe} disabled={isPublishing} />
        ) : (
          <>
            <Text style={[styles.helper, { color: colors.textSecondary }]}>
              {t("create.recipeIntro")}
            </Text>
            <Button
              label={t("create.addRecipe")}
              variant="outline"
              onPress={() => setRecipe(emptyRecipe())}
              disabled={isPublishing}
            />
          </>
        )}
      </View>

      {message && (
        <Text accessibilityRole="alert" style={[styles.helper, { color: errorColor }]}>
          {message}
        </Text>
      )}

      {/* Only a notice: the OS can be wrong, and a real outage fails safely. */}
      {isOffline && !isPublishing && !message && (
        <Text
          accessibilityRole="alert"
          style={[styles.helper, styles.notice, { color: colors.textSecondary }]}
        >
          {t("create.offlineNotice")}
        </Text>
      )}

      <View style={styles.publish}>
        {isPublishing && <UploadProgress fraction={progress} labelColor={colors.textSecondary} />}
        <Button label={t("create.publish")} onPress={handlePublish} isBusy={isPublishing} />
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={["top"]} style={[styles.flex, { backgroundColor: colors.background }]}>
      {/* Remounting resets the scroll: after publishing from the bottom of a
            long form, the short start view would otherwise be out of sight. */}
      <FormScrollView key={video ? "form" : "start"} contentContainerStyle={styles.content}>
        <ThemedText type="h1" accessibilityRole="header">
          {t("create.title")}
        </ThemedText>

        {/* With a video, errors show next to Publish (see renderForm). */}
        {message && !video && (
          <Text accessibilityRole="alert" style={[styles.helper, { color: errorColor }]}>
            {message}
          </Text>
        )}

        {video ? renderForm(video) : renderStart()}
      </FormScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },

  content: {
    flexGrow: 1,
    gap: Space[6],
    paddingHorizontal: Space[4],
    paddingTop: Space[3],
    paddingBottom: Space[8],
  },

  start: {
    gap: Space[6],
  },

  actions: {
    gap: Space[2],
  },

  form: {
    gap: Space[6],
  },

  previewRow: {
    flexDirection: "row",
    gap: Space[4],
  },

  previewActions: {
    flex: 1,
    justifyContent: "center",
    gap: Space[2],
  },

  field: {
    gap: Space[2],
  },

  input: {
    ...Typography.body,
    // Multiline text inputs clip ascenders with a fixed line height.
    lineHeight: undefined,
    minHeight: ControlSize.minTouchTarget,
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: Space[4],
    paddingVertical: Space[3],
  },

  captionInput: {
    minHeight: 96,
    textAlignVertical: "top",
  },

  helper: {
    ...Typography.caption,
  },

  counter: {
    textAlign: "right",
  },

  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Space[2],
  },

  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Space[2],
  },

  chip: {
    minHeight: ControlSize.minTouchTarget,
    justifyContent: "center",
    paddingHorizontal: Space[4],
    borderWidth: 1,
    borderRadius: Radius.full,
  },

  chipSelected: {
    borderColor: BrandColors.accent.primary,
    backgroundColor: BrandColors.accent.subtle,
  },

  chipLabel: {
    fontFamily: FontFamily.meta,
    fontSize: 15,
    lineHeight: 20,
  },

  pressed: {
    opacity: 0.7,
  },

  notice: {
    textAlign: "center",
  },

  publish: {
    gap: Space[3],
  },
});
