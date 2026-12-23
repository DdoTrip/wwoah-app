import { sanitizeImage } from "@/lib/image-metadata";
import { supabase } from "@/lib/supabase";

const AVATAR_BUCKET = "avatars";

/** Keep aligned with the avatars bucket limit. */
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

/** Object names only need to be unique; access is enforced by Storage policies. */
function createObjectId(): string {
  return "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () =>
    Math.floor(Math.random() * 16).toString(16),
  );
}

function decodeBase64(base64: string): Uint8Array {
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

export function getAvatarUrl(avatarPath: string | null): string | null {
  if (!avatarPath) {
    return null;
  }

  return supabase.storage.from(AVATAR_BUCKET).getPublicUrl(avatarPath).data.publicUrl;
}

async function removeObject(path: string): Promise<void> {
  try {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
  } catch {
    // An orphaned object is harmless and must not fail the profile change.
  }
}

async function setAvatarPath(userId: string, avatarPath: string | null): Promise<void> {
  const { error } = await supabase
    .from("profiles")
    .update({ avatar_path: avatarPath })
    .eq("id", userId)
    .select("id")
    .single();

  if (error) {
    throw error;
  }
}

export type UploadAvatarResult =
  { status: "saved"; avatarPath: string } | { status: "unsupported" } | { status: "too_large" };

/**
 * Uploads a new immutable avatar, then points the profile at it.
 * Location and other personal metadata never leave the device.
 */
export async function uploadAvatar(
  userId: string,
  base64: string,
  previousPath: string | null,
): Promise<UploadAvatarResult> {
  const image = sanitizeImage(decodeBase64(base64));

  if (!image) {
    return { status: "unsupported" };
  }

  if (image.bytes.length > MAX_AVATAR_BYTES) {
    return { status: "too_large" };
  }

  const avatarPath = `${userId}/${createObjectId()}.${image.extension}`;

  const { error } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(avatarPath, image.bytes.buffer, { contentType: image.contentType, upsert: false });

  if (error) {
    throw error;
  }

  try {
    await setAvatarPath(userId, avatarPath);
  } catch (error: unknown) {
    await removeObject(avatarPath);
    throw error;
  }

  if (previousPath) {
    await removeObject(previousPath);
  }

  return { status: "saved", avatarPath };
}

export async function removeAvatar(userId: string, avatarPath: string): Promise<void> {
  await setAvatarPath(userId, null);
  await removeObject(avatarPath);
}
