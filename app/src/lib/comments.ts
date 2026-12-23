import { getAvatarUrl } from "@/lib/avatar";
import { supabase } from "@/lib/supabase";

/**
 * Comments on a post. Anyone who may read the post may read its comments;
 * only signed-in users write, as themselves (RLS). The server sets the time.
 */

export const COMMENT_MAX_LENGTH = 1000;
export const COMMENTS_PAGE_SIZE = 20;

export type CommentAuthor = {
  id: string;
  username: string | null;
  avatarUrl: string | null;
};

export type PostComment = {
  id: string;
  postId: string;
  body: string;
  createdAt: string;
  author: CommentAuthor;
};

export type CommentsCursor = { createdAt: string; id: string };

export type CommentsPage = {
  comments: PostComment[];
  nextCursor: CommentsCursor | null;
};

type CommentRow = {
  id: string;
  post_id: string;
  body: string;
  created_at: string;
  author: { id: string; username: string | null; avatar_path: string | null } | null;
};

const COMMENT_COLUMNS = `
  id, post_id, body, created_at,
  author:profiles!comments_user_id_fkey(id, username, avatar_path)
`;

function toComment(row: CommentRow): PostComment {
  return {
    id: row.id,
    postId: row.post_id,
    body: row.body,
    createdAt: row.created_at,
    author: {
      id: row.author?.id ?? "",
      username: row.author?.username ?? null,
      avatarUrl: getAvatarUrl(row.author?.avatar_path ?? null),
    },
  };
}

/** Trimmed body, or null when it is empty or too long to send. */
export function normalizeCommentBody(body: string): string | null {
  const trimmed = body.trim();

  return trimmed.length > 0 && trimmed.length <= COMMENT_MAX_LENGTH ? trimmed : null;
}

/** Newest first, with a keyset cursor so pages stay stable as people comment. */
export async function fetchComments(
  postId: string,
  cursor: CommentsCursor | null = null,
  pageSize = COMMENTS_PAGE_SIZE,
): Promise<CommentsPage> {
  let query = supabase
    .from("comments")
    .select(COMMENT_COLUMNS)
    .eq("post_id", postId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(pageSize + 1);

  if (cursor) {
    query = query.or(
      `created_at.lt."${cursor.createdAt}",and(created_at.eq."${cursor.createdAt}",id.lt.${cursor.id})`,
    );
  }

  const { data, error } = await query.returns<CommentRow[]>();

  if (error) {
    throw error;
  }

  const rows = data.slice(0, pageSize);
  const last = rows.at(-1);

  return {
    comments: rows.map(toComment),
    nextCursor: data.length > pageSize && last ? { createdAt: last.created_at, id: last.id } : null,
  };
}

export async function addComment(
  viewerId: string,
  postId: string,
  body: string,
): Promise<PostComment> {
  const normalized = normalizeCommentBody(body);

  if (!normalized) {
    throw new Error("Comment body is empty or too long");
  }

  const { data, error } = await supabase
    .from("comments")
    .insert({ user_id: viewerId, post_id: postId, body: normalized })
    .select(COMMENT_COLUMNS)
    .single<CommentRow>();

  if (error) {
    throw error;
  }

  return toComment(data);
}

/** Deletes one of the viewer's own comments (RLS refuses anyone else's). */
export async function deleteComment(viewerId: string, commentId: string): Promise<void> {
  const { error } = await supabase
    .from("comments")
    .delete()
    .eq("id", commentId)
    .eq("user_id", viewerId);

  if (error) {
    throw error;
  }
}
