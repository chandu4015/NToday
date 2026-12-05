import mysql, { Pool } from 'mysql2/promise';
import { getDbConfig, isDbConfigured } from './env';

export class DbNotConfiguredError extends Error {
  constructor(
    message = 'MySQL is not configured. Set DB_HOST, DB_USER, DB_PASSWORD, and DB_NAME in admin/.env.local.'
  ) {
    super(message);
    this.name = 'DbNotConfiguredError';
  }
}

declare global {
  var __ntodayAdminMysqlPool: Pool | undefined;
}

export function getDbPool(): Pool {
  if (!isDbConfigured()) {
    throw new DbNotConfiguredError();
  }

  if (!globalThis.__ntodayAdminMysqlPool) {
    const cfg = getDbConfig();
    globalThis.__ntodayAdminMysqlPool = mysql.createPool({
      host: cfg.host,
      port: cfg.port,
      user: cfg.user,
      password: cfg.password,
      database: cfg.database,
      waitForConnections: true,
      connectionLimit: cfg.connectionLimit,
      queueLimit: 0,
      charset: 'utf8mb4',
      timezone: 'Z',
    });
  }

  return globalThis.__ntodayAdminMysqlPool;
}

export async function checkDbHealth(): Promise<{ connected: boolean; error?: string }> {
  try {
    const pool = getDbPool();
    await pool.execute('SELECT 1 AS ok');
    return { connected: true };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to reach MySQL server';
    return { connected: false, error: msg };
  }
}

/**
 * Formats an ISO or Date value into MySQL DATETIME(3) UTC string (`YYYY-MM-DD HH:MM:SS.mmm`).
 */
export function formatMysqlDateTime(input?: string | Date | null): string {
  const date = input ? new Date(input) : new Date();
  const validDate = Number.isNaN(date.getTime()) ? new Date() : date;
  return validDate.toISOString().slice(0, 23).replace('T', ' ');
}

export function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  const parsed = new Date(String(val));
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}
