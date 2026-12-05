import crypto from 'crypto';
import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { formatMysqlDateTime, getDbPool, toIsoString } from '../db';
import { getTableNames } from '../env';
import { Article, Category } from '../types';

interface ArticleRow extends RowDataPacket {
  id: string;
  channel_id: string;
  category_id: string;
  title: string;
  title_en: string | null;
  summary: string | null;
  summary_en: string | null;
  content: string;
  content_en: string | null;
  image_url: string;
  video_url: string | null;
  source: string | null;
  source_name: string | null;
  source_url: string | null;
  external_id: string | null;
  imported_at: Date | string | null;
  import_status: 'none' | 'imported' | 'manual' | 'rejected' | null;
  author: string | null;
  status: 'draft' | 'published' | 'archived';
  is_breaking: number | boolean;
  published_at: Date | string;
  like_count: number;
  comment_count: number;
  created_at: Date | string;
}

interface CategoryRow extends RowDataPacket {
  id: string;
  channel_id: string;
  name: string;
  name_en: string;
  slug: string;
  icon: string | null;
  sort_order: number;
}

function mapArticleRow(row: ArticleRow): Article {
  return {
    id: String(row.id),
    channel_id: String(row.channel_id),
    category_id: String(row.category_id),
    title: String(row.title || ''),
    title_en: row.title_en ?? null,
    summary: row.summary ?? null,
    summary_en: row.summary_en ?? null,
    content: String(row.content || ''),
    content_en: row.content_en ?? null,
    image_url: String(row.image_url || ''),
    video_url: row.video_url ?? null,
    source: row.source ?? null,
    source_name: row.source_name ?? null,
    source_url: row.source_url ?? null,
    external_id: row.external_id ?? null,
    imported_at: row.imported_at ? toIsoString(row.imported_at) : null,
    import_status: row.import_status ?? null,
    author: row.author ?? null,
    status:
      row.status === 'draft' || row.status === 'archived' ? row.status : 'published',
    is_breaking: Boolean(row.is_breaking),
    published_at: toIsoString(row.published_at),
    like_count: Number(row.like_count ?? 0),
    comment_count: Number(row.comment_count ?? 0),
    created_at: toIsoString(row.created_at),
  };
}

export async function listCategories(channelId: string): Promise<Category[]> {
  const pool = getDbPool();
  const { categories: table } = getTableNames();
  const [rows] = await pool.execute<CategoryRow[]>(
    `SELECT id, channel_id, name, name_en, slug, icon, sort_order
     FROM \`${table}\`
     WHERE channel_id = ?
     ORDER BY sort_order ASC, name_en ASC`,
    [channelId]
  );

  return rows.map((row) => ({
    id: String(row.id),
    channel_id: String(row.channel_id),
    name: String(row.name),
    name_en: String(row.name_en),
    slug: String(row.slug),
    icon: row.icon || undefined,
    sort_order: Number(row.sort_order ?? 0),
  }));
}

export async function listArticles(channelId: string): Promise<Article[]> {
  const pool = getDbPool();
  const { articles: table } = getTableNames();
  const [rows] = await pool.execute<ArticleRow[]>(
    `SELECT id, channel_id, category_id, title, title_en, summary, summary_en,
            content, content_en, image_url, video_url, source, source_name,
            source_url, external_id, imported_at, import_status, author,
            status, is_breaking, published_at, like_count, comment_count, created_at
     FROM \`${table}\`
     WHERE channel_id = ?
     ORDER BY published_at DESC, created_at DESC`,
    [channelId]
  );
  return rows.map(mapArticleRow);
}

export async function getArticleById(id: string): Promise<Article | null> {
  const pool = getDbPool();
  const { articles: table } = getTableNames();
  const [rows] = await pool.execute<ArticleRow[]>(
    `SELECT id, channel_id, category_id, title, title_en, summary, summary_en,
            content, content_en, image_url, video_url, source, source_name,
            source_url, external_id, imported_at, import_status, author,
            status, is_breaking, published_at, like_count, comment_count, created_at
     FROM \`${table}\`
     WHERE id = ?
     LIMIT 1`,
    [id]
  );
  return rows.length ? mapArticleRow(rows[0]) : null;
}

export interface CreateArticleInput {
  channel_id: string;
  category_id: string;
  title: string;
  title_en?: string | null;
  summary?: string | null;
  summary_en?: string | null;
  content: string;
  content_en?: string | null;
  image_url: string;
  video_url?: string | null;
  source?: string | null;
  author?: string | null;
  status?: 'draft' | 'published' | 'archived';
  is_breaking?: boolean;
  published_at?: string | null;
}

export async function createArticle(input: CreateArticleInput): Promise<Article> {
  const pool = getDbPool();
  const { articles: table } = getTableNames();
  const id = crypto.randomUUID();
  const publishedAt = formatMysqlDateTime(input.published_at || new Date());
  const status =
    input.status === 'draft' || input.status === 'archived' ? input.status : 'published';
  const sourceVal = (input.source || 'NTODAY NEWS').trim();

  await pool.execute<ResultSetHeader>(
    `INSERT INTO \`${table}\` (
      id, channel_id, category_id, title, title_en, summary, summary_en,
      content, content_en, image_url, video_url, source, source_name,
      import_status, author, status, is_breaking, published_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?, ?, ?, ?)`,
    [
      id,
      input.channel_id,
      input.category_id,
      input.title.trim(),
      input.title_en?.trim() || null,
      input.summary?.trim() || null,
      input.summary_en?.trim() || null,
      input.content.trim(),
      input.content_en?.trim() || null,
      input.image_url.trim(),
      input.video_url?.trim() || null,
      sourceVal,
      sourceVal,
      input.author?.trim() || 'Desk Reporter',
      status,
      input.is_breaking ? 1 : 0,
      publishedAt,
    ]
  );

  const created = await getArticleById(id);
  if (!created) {
    throw new Error('Article was inserted but could not be loaded.');
  }
  return created;
}

export async function updateArticle(
  id: string,
  patch: Partial<CreateArticleInput>
): Promise<Article | null> {
  const pool = getDbPool();
  const { articles: table } = getTableNames();

  const assignments: string[] = [];
  const params: Array<string | number | null> = [];

  const assignNullableString = (col: string, val: string | null | undefined) => {
    if (val === undefined) return;
    assignments.push(`\`${col}\` = ?`);
    params.push(val === null ? null : val.trim() || null);
  };

  if (patch.category_id !== undefined) {
    assignments.push('`category_id` = ?');
    params.push(patch.category_id.trim());
  }
  if (patch.title !== undefined) {
    assignments.push('`title` = ?');
    params.push(patch.title.trim());
  }
  assignNullableString('title_en', patch.title_en);
  assignNullableString('summary', patch.summary);
  assignNullableString('summary_en', patch.summary_en);
  if (patch.content !== undefined) {
    assignments.push('`content` = ?');
    params.push(patch.content.trim());
  }
  assignNullableString('content_en', patch.content_en);
  if (patch.image_url !== undefined) {
    assignments.push('`image_url` = ?');
    params.push(patch.image_url.trim());
  }
  assignNullableString('video_url', patch.video_url);
  if (patch.source !== undefined) {
    const val = patch.source?.trim() || 'NTODAY NEWS';
    assignments.push('`source` = ?', '`source_name` = ?');
    params.push(val, val);
  }
  assignNullableString('author', patch.author);
  if (patch.status !== undefined) {
    const status =
      patch.status === 'draft' || patch.status === 'archived' ? patch.status : 'published';
    assignments.push('`status` = ?');
    params.push(status);
  }
  if (patch.is_breaking !== undefined) {
    assignments.push('`is_breaking` = ?');
    params.push(patch.is_breaking ? 1 : 0);
  }
  if (patch.published_at !== undefined && patch.published_at) {
    assignments.push('`published_at` = ?');
    params.push(formatMysqlDateTime(patch.published_at));
  }

  if (assignments.length === 0) {
    return getArticleById(id);
  }

  params.push(id);
  await pool.execute<ResultSetHeader>(
    `UPDATE \`${table}\`
     SET ${assignments.join(', ')}, updated_at = CURRENT_TIMESTAMP(3)
     WHERE id = ?`,
    params
  );

  return getArticleById(id);
}

export async function deleteArticle(id: string): Promise<boolean> {
  const pool = getDbPool();
  const { articles: table } = getTableNames();
  const [result] = await pool.execute<ResultSetHeader>(
    `DELETE FROM \`${table}\` WHERE id = ?`,
    [id]
  );
  return result.affectedRows > 0;
}
