import { NextRequest, NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { handleApiError } from '@/lib/apiUtils';
import { deleteComment, updateCommentStatus } from '@/lib/repositories/comments';

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = await requireEditor();
  if (auth.response) return auth.response;

  try {
    const { id } = await context.params;
    const body = (await req.json().catch(() => null)) as { status?: string } | null;
    const status = body?.status;

    if (status !== 'approved' && status !== 'rejected' && status !== 'pending') {
      return NextResponse.json(
        { error: 'status must be approved, pending, or rejected.' },
        { status: 400 }
      );
    }

    const updated = await updateCommentStatus(id, status);
    if (!updated) {
      return NextResponse.json({ error: 'Comment not found.' }, { status: 404 });
    }
    return NextResponse.json({ updated: true, status });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to update comment status');
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const auth = await requireEditor();
  if (auth.response) return auth.response;

  try {
    const { id } = await context.params;
    const deleted = await deleteComment(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Comment not found.' }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to delete comment');
  }
}
