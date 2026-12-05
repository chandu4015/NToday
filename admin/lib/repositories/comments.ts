import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getDbPool, toIsoString } from '../db';
import { getTableNames } from '../env';
import { Comment } from '../types';

interface CommentsShape {
  hasArticleId: boolean;
  hasNewsId: boolean;
  hasUserId: boolean;
  hasUserName: boolean;
  hasContent: boolean;
  hasCommentText: boolean;
  hasLikesCount: boolean;
  hasStatus: boolean;
  hasUsersTable: boolean;
}

declare global {
  var __ntodayCommentsShape: CommentsShape | undefined;
}

async function detectCommentsShape(): Promise<CommentsShape> {
  if (globalThis.__ntodayCommentsShape) {
    return globalThis.__ntodayCommentsShape;
  }

  const pool = getDbPool();
  const { comments: commentsTable } = getTableNames();

  const [colRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?`,
    [commentsTable]
  );
  const cols = new Set(colRows.map((r) => String(r.COLUMN_NAME).toLowerCase()));

  const [userTableRows] = await pool.execute<RowDataPacket[]>(
    `SELECT TABLE_NAME
     FROM INFORMATION_SCHEMA.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`
  );

  const shape: CommentsShape = {
    hasArticleId: cols.has('article_id'),
    hasNewsId: cols.has('news_id'),
    hasUserId: cols.has('user_id'),
    hasUserName: cols.has('user_name'),
    hasContent: cols.has('content'),
    hasCommentText: cols.has('comment_text'),
    hasLikesCount: cols.has('likes_count'),
    hasStatus: cols.has('status'),
    hasUsersTable: userTableRows.length > 0,
  };

  globalThis.__ntodayCommentsShape = shape;
  return shape;
}

interface JoinedCommentRow extends RowDataPacket {
  id: string | number;
  article_id: string | null;
  user_name: string | null;
  content: string | null;
  likes_count: number | null;
  status: 'approved' | 'pending' | 'rejected' | null;
  created_at: Date | string;
  article_title: string | null;
}

export async function listComments(): Promise<Comment[]> {
  const pool = getDbPool();
  const { comments: commentsTable, articles: articlesTable } = getTableNames();
  const shape = await detectCommentsShape();

  const articleIdExpr =
    shape.hasArticleId && shape.hasNewsId
      ? 'COALESCE(c.article_id, c.news_id)'
      : shape.hasNewsId
      ? 'c.news_id'
      : 'c.article_id';

  const joinUsers = shape.hasUserId && shape.hasUsersTable;
  const userNameExpr =
    shape.hasUserName && joinUsers
      ? "COALESCE(NULLIF(c.user_name, ''), u.name, 'Reader')"
      : joinUsers
      ? "COALESCE(u.name, 'Reader')"
      : shape.hasUserName
      ? "COALESCE(NULLIF(c.user_name, ''), 'Reader')"
      : "'Reader'";

  const contentExpr =
    shape.hasContent && shape.hasCommentText
      ? 'COALESCE(c.content, c.comment_text)'
      : shape.hasCommentText
      ? 'c.comment_text'
      : 'c.content';

  const likesExpr = shape.hasLikesCount ? 'COALESCE(c.likes_count, 0)' : '0';
  const statusExpr = shape.hasStatus ? "COALESCE(c.status, 'approved')" : "'approved'";

  const sql = `
    SELECT
      c.id,
      ${articleIdExpr} AS article_id,
      ${userNameExpr} AS user_name,
      ${contentExpr} AS content,
      ${likesExpr} AS likes_count,
      ${statusExpr} AS status,
      c.created_at,
      a.title AS article_title
    FROM \`${commentsTable}\` c
    ${joinUsers ? 'LEFT JOIN users u ON u.id = c.user_id' : ''}
    LEFT JOIN \`${articlesTable}\` a ON a.id = ${articleIdExpr}
    ORDER BY c.created_at DESC
  `;

  const [rows] = await pool.execute<JoinedCommentRow[]>(sql);
  return rows.map((row) => ({
    id: String(row.id),
    article_id: String(row.article_id || ''),
    user_name: String(row.user_name || 'Reader'),
    content: String(row.content || ''),
    likes_count: Number(row.likes_count ?? 0),
    status:
      row.status === 'pending' || row.status === 'rejected' ? row.status : 'approved',
    created_at: toIsoString(row.created_at),
    articles: row.article_title ? { title: String(row.article_title) } : undefined,
  }));
}

export async function updateCommentStatus(
  id: string,
  status: 'approved' | 'pending' | 'rejected'
): Promise<boolean> {
  const pool = getDbPool();
  const { comments: commentsTable } = getTableNames();
  const shape = await detectCommentsShape();

  if (!shape.hasStatus) {
    throw new Error(
      'comments.status column does not exist yet. Run `npm run migrate` inside admin/ to enable moderation statuses.'
    );
  }

  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE \`${commentsTable}\` SET status = ? WHERE id = ?`,
    [status, id]
  );
  return result.affectedRows > 0;
}

export async function deleteComment(id: string): Promise<boolean> {
  const pool = getDbPool();
  const { comments: commentsTable } = getTableNames();
  const [result] = await pool.execute<ResultSetHeader>(
    `DELETE FROM \`${commentsTable}\` WHERE id = ?`,
    [id]
  );
  return result.affectedRows > 0;
}
