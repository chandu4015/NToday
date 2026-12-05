import { NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { handleApiError } from '@/lib/apiUtils';
import { listComments } from '@/lib/repositories/comments';

export async function GET() {
  const auth = await requireEditor();
  if (auth.response) return auth.response;

  try {
    const comments = await listComments();
    return NextResponse.json({ comments });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to load comments from MySQL');
  }
}
