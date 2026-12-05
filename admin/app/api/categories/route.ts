import { NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { handleApiError } from '@/lib/apiUtils';
import { CHANNEL_ID } from '@/lib/env';
import { listCategories } from '@/lib/repositories/articles';

export async function GET() {
  const auth = await requireEditor();
  if (auth.response) return auth.response;

  try {
    const categories = await listCategories(CHANNEL_ID);
    return NextResponse.json({ categories });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to load categories');
  }
}
