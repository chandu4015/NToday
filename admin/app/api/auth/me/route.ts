import { NextResponse } from 'next/server';
import { getActiveEditorFromRequest } from '@/lib/auth';
import { handleApiError } from '@/lib/apiUtils';

export async function GET() {
  try {
    const editor = await getActiveEditorFromRequest();
    if (!editor) {
      return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 });
    }
    return NextResponse.json({ editor });
  } catch (err: unknown) {
    return handleApiError(err, 'Unable to verify session');
  }
}
