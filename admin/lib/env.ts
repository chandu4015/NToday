import path from 'path';

const SAFE_IDENT_REGEX = /^[a-zA-Z0-9_]+$/;
let warnedMissingSecret = false;

export const CHANNEL_ID =
  (process.env.NEXT_PUBLIC_CHANNEL_ID || 'ntoday-news').trim() || 'ntoday-news';

export function validateSqlIdentifier(raw: string | undefined, fallback: string): string {
  const value = (raw || fallback).trim();
  if (!SAFE_IDENT_REGEX.test(value)) {
    throw new Error(`Invalid SQL identifier configured: "${value}"`);
  }
  return value;
}

export function getTableNames() {
  return {
    articles: validateSqlIdentifier(process.env.MYSQL_ARTICLES_TABLE, 'articles'),
    categories: validateSqlIdentifier(process.env.MYSQL_CATEGORIES_TABLE, 'categories'),
    comments: validateSqlIdentifier(process.env.MYSQL_COMMENTS_TABLE, 'comments'),
  };
}

export function getDbConfig() {
  const host = (process.env.DB_HOST || '127.0.0.1').trim();
  const port = Number(process.env.DB_PORT || '3306');
  const user = (process.env.DB_USER || '').trim();
  const password = process.env.DB_PASSWORD ?? '';
  const database = (process.env.DB_NAME || '').trim();
  const connectionLimit = Math.max(1, Number(process.env.DB_CONNECTION_LIMIT || '10'));

  return {
    host,
    port: Number.isFinite(port) && port > 0 ? port : 3306,
    user,
    password,
    database,
    connectionLimit,
  };
}

export function isDbConfigured(): boolean {
  const cfg = getDbConfig();
  return Boolean(cfg.user && cfg.database);
}

export function getSessionSecret(): string {
  const secret = (process.env.ADMIN_SESSION_SECRET || process.env.JWT_SECRET || '').trim();
  if (secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'ADMIN_SESSION_SECRET (at least 16 characters) must be configured in production.'
    );
  }
  if (!warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      '[admin-auth] ADMIN_SESSION_SECRET not set in .env.local; using development fallback secret.'
    );
  }
  return 'ntoday-admin-local-dev-secret-change-before-production';
}

export function getUploadRootDir(): string {
  const custom = (process.env.UPLOAD_DIR || '').trim();
  if (custom) {
    return path.isAbsolute(custom) ? custom : path.resolve(process.cwd(), custom);
  }
  return path.resolve(process.cwd(), 'storage', 'uploads');
}
