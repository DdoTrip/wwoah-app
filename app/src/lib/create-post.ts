import * as ImagePicker from "expo-image-picker";
import * as VideoThumbnails from "expo-video-thumbnails";
import { Platform } from "react-native";

import { track } from "@/lib/analytics";
import { classifyRequestFailure } from "@/lib/network";
import { saveRecipe, type Difficulty, type RecipePayload } from "@/lib/recipe-editor";
import { isRulesError, isTextRefused } from "@/lib/rules";
import { supabase } from "@/lib/supabase";
import { eraseVideoMetadata } from "@/lib/video-metadata";

/**
 * Publishing an original post (Create): pick or record a video, upload it,
 * then create the post that points to it.
 *
 * Authorization lives in RLS, Storage policies and migration 007: the video
 * must be uploaded to the author's own folder before the post can exist.
 * Limits here only give early, friendly feedback.
 */

const VIDEO_BUCKET = "post-videos";
const POSTER_BUCKET = "post-posters";
const UNIQUE_VIOLATION = "23505";

/** Keep aligned with posts_category_allowed (migration 007). */
export const POST_CATEGORIES = ["makeup", "skincare", "natural", "glam", "eyes", "lips"] as const;
export type PostCategory = (typeof POST_CATEGORIES)[number];

/** Supabase Free allows 50 MB per file; about 60 s of 720p video. */
export const MAX_VIDEO_SECONDS = 60;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

/** Keep aligned with posts_caption_length and posts_tags_are_valid. */
export const MAX_CAPTION_LENGTH = 2200;
export const MAX_TAGS = 10;
export const MAX_TAG_LENGTH = 30;

// Small tolerance: pickers report durations rounded up.
const DURATION_TOLERANCE_MS = 500;

export type PickedVideo = {
  uri: string;
  durationMs: number | null;
  fileSize: number | null;
};

export type PickVideoResult =
  | { status: "picked"; video: PickedVideo }
  | { status: "cancelled" }
  | { status: "permission_denied" }
  | { status: "too_long" }
  | { status: "too_large" }
  | { status: "unsupported" };

// The iOS camera picker always returns QuickTime (.mov) and post-videos only
// accepts MP4, so recording is hidden on iOS until it is verified on a real
// iPhone. iOS users record with the Camera app and choose the video instead.
export const CAN_RECORD_VIDEO = Platform.OS !== "ios";

export type PublishFailure = "offline" | "too_large" | "invalid" | "rules" | "text" | "server";

export type PublishResult =
  { status: "published"; postId: string } | { status: "failed"; reason: PublishFailure };

/**
 * React Native counts every uploaded byte twice on Android (its
 * ProgressRequestBody), so progress reached 200%. Check it again when
 * updating React Native.
 */
const UPLOADED_BYTE_COUNT = Platform.OS === "android" ? 2 : 1;

/** Object names and post ids only need to be unique; the database enforces it. */
export function createId(): string {
  return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () =>
    Math.floor(Math.random() * 16).toString(16),
  );
}

/**
 * Opens the library or the camera for one video.
 *
 * On iOS the library picker transcodes the result to 720p H.264 MP4 (the
 * bucket only accepts MP4). Editing stays off: with it, iOS returns a
 * QuickTime (.mov) file instead, so videos over the limit are rejected
 * rather than trimmed here.
 */
export async function pickVideo(source: "library" | "camera"): Promise<PickVideoResult> {
  if (source === "camera") {
    // The OS asks for the microphone itself when recording starts.
    const camera = await ImagePicker.requestCameraPermissionsAsync();

    if (!camera.granted) {
      return { status: "permission_denied" };
    }
  }

  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["videos"],
    allowsEditing: false,
    videoMaxDuration: MAX_VIDEO_SECONDS,
    videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
    quality: 1,
  };

  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);

  const asset = result.canceled ? null : result.assets[0];

  if (!asset) {
    return { status: "cancelled" };
  }

  const isMp4 = asset.mimeType === "video/mp4" || asset.uri.toLowerCase().endsWith(".mp4");

  if (!isMp4) {
    return { status: "unsupported" };
  }

  if (asset.duration && asset.duration > MAX_VIDEO_SECONDS * 1000 + DURATION_TOLERANCE_MS) {
    return { status: "too_long" };
  }

  if (asset.fileSize && asset.fileSize > MAX_VIDEO_BYTES) {
    return { status: "too_large" };
  }

  return {
    status: "picked",
    video: {
      uri: asset.uri,
      durationMs: asset.duration ?? null,
      fileSize: asset.fileSize ?? null,
    },
  };
}

/**
 * Turns free text ("#glam, Eyes soft-glam") into valid tags: lowercase,
 * no "#", no whitespace, no duplicates, at most MAX_TAGS.
 */
export function normalizeTags(input: string): string[] {
  const tags = input
    .split(/[\s,]+/)
    .map((tag) => tag.replace(/^#+/, "").toLowerCase())
    .filter((tag) => tag.length > 0 && tag.length <= MAX_TAG_LENGTH);

  return [...new Set(tags)].slice(0, MAX_TAGS);
}

class UploadError extends Error {
  constructor(readonly reason: PublishFailure) {
    super(`Upload failed: ${reason}`);
    this.name = "UploadError";
  }
}

/**
 * True when Storage says the object is already there. Object names are random
 * and belong to one file, so it can only be that same file, sent by an
 * earlier attempt whose answer never arrived.
 */
function isAlreadyUploaded(message: string): boolean {
  return /already exists|duplicate/i.test(message);
}

/**
 * Uploads a local file to a signed upload URL, reporting progress.
 *
 * Storage checks the insert policy when the URL is signed and enforces the
 * bucket's size and type limits on upload. The file is streamed from disk
 * (React Native FormData) instead of being loaded into JS memory.
 */
async function uploadFile(
  bucket: string,
  path: string,
  file: { uri: string; name: string; type: string },
  onProgress?: (fraction: number) => void,
): Promise<void> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUploadUrl(path);

  if (error && isAlreadyUploaded(error.message)) {
    onProgress?.(1);
    return;
  }

  if (error || !data) {
    throw new UploadError(error ? classifyRequestFailure(error) : "server");
  }

  const body = new FormData();
  // React Native reads { uri, name, type } parts straight from disk.
  body.append("file", file as unknown as Blob);

  await new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();

    request.open("PUT", data.signedUrl);
    request.setRequestHeader("x-upsert", "false");

    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(Math.min(1, event.loaded / UPLOADED_BYTE_COUNT / event.total));
      }
    };

    request.onload = () => {
      if (
        (request.status >= 200 && request.status < 300) ||
        isAlreadyUploaded(request.responseText)
      ) {
        onProgress?.(1);
        resolve();
      } else {
        reject(new UploadError(request.status === 413 ? "too_large" : "server"));
      }
    };

    request.onerror = () => reject(new UploadError("offline"));
    request.ontimeout = () => reject(new UploadError("offline"));

    request.send(body);
  });
}

/**
 * Best effort: a poster makes the feed feel instant, but a post without
 * one still plays. Returns the uploaded poster path or null.
 *
 * The post-posters bucket enforces its 512 KB limit (migration 006), so the
 * file is not read into JS memory to measure it first: an oversized poster is
 * rejected on upload and the post goes out without one.
 */
async function uploadPoster(
  authorId: string,
  postId: string,
  videoUri: string,
): Promise<string | null> {
  try {
    const thumbnail = await VideoThumbnails.getThumbnailAsync(videoUri, {
      time: 0,
      quality: 0.7,
    });

    const posterPath = `${authorId}/${postId}.jpg`;

    await uploadFile(POSTER_BUCKET, posterPath, {
      uri: thumbnail.uri,
      name: "poster.jpg",
      type: "image/jpeg",
    });

    return posterPath;
  } catch {
    return null;
  }
}

export function toPublishFailure(error: unknown): PublishFailure {
  if (error instanceof UploadError) {
    return error.reason;
  }

  if (isRulesError(error)) {
    return "rules";
  }

  if (isTextRefused(error)) {
    return "text";
  }

  const { code } = (error ?? {}) as { code?: string };

  // The post or its Recipe broke a rule (category, tags, caption, limits...).
  if (code === "23514" || code === "22001" || code === "22023") {
    return "invalid";
  }

  return classifyRequestFailure(error);
}

/**
 * Uploads the video of a post and its poster, both named after the post, so
 * retrying the same post never uploads a file twice.
 */
export async function uploadPostMedia(
  authorId: string,
  postId: string,
  video: PickedVideo,
  onProgress?: (fraction: number) => void,
): Promise<{ videoPath: string; posterPath: string | null }> {
  if (video.fileSize && video.fileSize > MAX_VIDEO_BYTES) {
    throw new UploadError("too_large");
  }

  try {
    eraseVideoMetadata(video.uri);
  } catch {
    // Better not to publish than to publish where it was recorded.
    throw new UploadError("invalid");
  }

  const videoPath = `${authorId}/${postId}.mp4`;

  await uploadFile(
    VIDEO_BUCKET,
    videoPath,
    { uri: video.uri, name: `${postId}.mp4`, type: "video/mp4" },
    onProgress,
  );

  return { videoPath, posterPath: await uploadPoster(authorId, postId, video.uri) };
}

export type PublishPostInput = {
  /** One id per picked video: retrying reuses what is already uploaded. */
  postId: string;
  authorId: string;
  video: PickedVideo;
  caption: string;
  category: PostCategory | null;
  tags: string[];
  difficulty: Difficulty | null;
  /** Optional WOAH Recipe, already validated with buildRecipePayload. */
  recipe: RecipePayload | null;
  /** Video upload progress, 0 to 1. */
  onProgress?: (fraction: number) => void;
};

/**
 * Uploads the video (and its poster), then creates the published post.
 *
 * With a Recipe, the post is created as a draft, the Recipe is saved
 * atomically, and only then is the post published, so nobody ever sees a
 * tutorial without its Recipe. If the Recipe fails, the draft is deleted.
 *
 * If the post cannot be created the uploaded objects stay orphaned: clients
 * may not delete Storage objects (by design), so cleanup belongs to a
 * trusted backend job.
 */
export async function publishPost(input: PublishPostInput): Promise<PublishResult> {
  const { postId, authorId, video, category, difficulty, recipe, onProgress } = input;
  const caption = input.caption.trim();
  const tags = normalizeTags(input.tags.join(" "));

  try {
    const { videoPath, posterPath } = await uploadPostMedia(authorId, postId, video, onProgress);

    const post = {
      id: postId,
      author_id: authorId,
      video_path: videoPath,
      poster_path: posterPath,
      caption: caption.length > 0 ? caption.slice(0, MAX_CAPTION_LENGTH) : null,
      category,
      difficulty,
      tags,
      is_published: recipe === null,
    };

    let { error } = await supabase.from("posts").insert(post);

    // An earlier attempt got through but its reply was lost: replace it with
    // what the form says now.
    if (error?.code === UNIQUE_VIOLATION) {
      const { error: deleteError } = await supabase.from("posts").delete().eq("id", postId);

      if (deleteError) {
        throw deleteError;
      }

      ({ error } = await supabase.from("posts").insert(post));
    }

    if (error) {
      throw error;
    }

    if (recipe) {
      await publishWithRecipe(postId, difficulty, recipe);
    }

    track("post_published", {
      category,
      tag_count: tags.length,
      has_poster: posterPath !== null,
      has_recipe: recipe !== null,
      recipe_steps: recipe?.steps.length ?? 0,
      recipe_products: recipe?.products.length ?? 0,
    });

    return { status: "published", postId };
  } catch (error: unknown) {
    const reason = toPublishFailure(error);

    track("post_publish_failed", { reason });

    return { status: "failed", reason };
  }
}

/** Draft post → Recipe → publish. Removes the draft if any step fails. */
async function publishWithRecipe(
  postId: string,
  difficulty: Difficulty | null,
  recipe: RecipePayload,
): Promise<void> {
  try {
    await saveRecipe(postId, difficulty, recipe);

    const { error } = await supabase.from("posts").update({ is_published: true }).eq("id", postId);

    if (error) {
      throw error;
    }
  } catch (error: unknown) {
    // Best effort: the draft is invisible to others either way, and its
    // Recipe rows go with it (on delete cascade).
    await supabase.from("posts").delete().eq("id", postId);
    throw error;
  }
}
