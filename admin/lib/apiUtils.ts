import { NextResponse } from 'next/server';
import { DbNotConfiguredError } from './db';

export function handleApiError(err: unknown, fallbackMessage: string) {
  if (err instanceof DbNotConfiguredError) {
    return NextResponse.json({ error: err.message }, { status: 503 });
  }
  const message = err instanceof Error ? err.message : fallbackMessage;
  console.error('[admin-api]', err);
  return NextResponse.json({ error: message || fallbackMessage }, { status: 500 });
}
