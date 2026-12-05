import crypto from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { RowDataPacket } from 'mysql2/promise';
import { DbNotConfiguredError, getDbPool, toIsoString } from './db';
import { getSessionSecret } from './env';
import { Editor } from './types';

export const ADMIN_SESSION_COOKIE = 'ntoday_admin_session';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AdminSessionPayload {
  sub: string;
  email: string;
  role: 'admin' | 'editor';
  channel_id: string;
  exp: number;
}

interface EditorRow extends RowDataPacket {
  id: string;
  email: string;
  name: string;
  password_hash: string;
  role: 'admin' | 'editor';
  channel_id: string;
  is_active: number | boolean;
  created_at: Date | string;
}

function signData(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', getSessionSecret())
    .update(encodedPayload)
    .digest('base64url');
}

export function createSessionToken(editor: Pick<Editor, 'id' | 'email' | 'role' | 'channel_id'>): string {
  const payload: AdminSessionPayload = {
    sub: editor.id,
    email: editor.email,
    role: editor.role,
    channel_id: editor.channel_id,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signData(encoded);
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string | undefined | null): AdminSessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;

  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  try {
    const expectedSig = signData(encoded);
    const sigBuf = Buffer.from(sig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as AdminSessionPayload;

    if (!decoded?.sub || !decoded?.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export async function findEditorByEmail(
  email: string
): Promise<(Editor & { password_hash: string }) | null> {
  const pool = getDbPool();
  const [rows] = await pool.execute<EditorRow[]>(
    `SELECT id, email, name, password_hash, role, channel_id, is_active, created_at
     FROM editors
     WHERE email = ?
     LIMIT 1`,
    [email.trim().toLowerCase()]
  );

  if (!rows.length) return null;
  const row = rows[0];
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name || 'NTODAY Editor'),
    password_hash: String(row.password_hash),
    role: row.role === 'admin' ? 'admin' : 'editor',
    channel_id: String(row.channel_id || 'ntoday-news'),
    is_active: Boolean(row.is_active),
    created_at: toIsoString(row.created_at),
  };
}

export async function getActiveEditorFromRequest(): Promise<Editor | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const pool = getDbPool();
  const [rows] = await pool.execute<EditorRow[]>(
    `SELECT id, email, name, role, channel_id, is_active, created_at
     FROM editors
     WHERE id = ? AND is_active = 1
     LIMIT 1`,
    [payload.sub]
  );

  if (!rows.length) return null;
  const row = rows[0];
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name || 'NTODAY Editor'),
    role: row.role === 'admin' ? 'admin' : 'editor',
    channel_id: String(row.channel_id || 'ntoday-news'),
    is_active: true,
    created_at: toIsoString(row.created_at),
  };
}

export async function requireEditor(): Promise<
  { editor: Editor; response?: undefined } | { editor?: undefined; response: NextResponse }
> {
  try {
    const editor = await getActiveEditorFromRequest();
    if (!editor) {
      return {
        response: NextResponse.json(
          { error: 'Authentication required. Please sign in as an active editor.' },
          { status: 401 }
        ),
      };
    }
    return { editor };
  } catch (err: unknown) {
    if (err instanceof DbNotConfiguredError) {
      return {
        response: NextResponse.json({ error: err.message }, { status: 503 }),
      };
    }
    const message = err instanceof Error ? err.message : 'Database connection error';
    return {
      response: NextResponse.json({ error: message }, { status: 503 }),
    };
  }
}

export function attachSessionCookie(response: NextResponse, token: string): NextResponse {
  response.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
  return response;
}

export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set(ADMIN_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
  return response;
}
