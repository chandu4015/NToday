import { NextRequest, NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { handleApiError } from '@/lib/apiUtils';
import { deleteArticle, getArticleById, updateArticle } from '@/lib/repositories/articles';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  const auth = await requireEditor();
  if (auth.response) return auth.response;

  try {
    const { id } = await context.params;
    const article = await getArticleById(id);
    if (!article) {
      return NextResponse.json({ error: 'Story not found.' }, { status: 404 });
    }
    return NextResponse.json({ article });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to load article');
  }
}

export async function PATCH(req: NextRequest, context: RouteContext) {
  const auth = await requireEditor();
  if (auth.response) return auth.response;

  try {
    const { id } = await context.params;
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) {
      return NextResponse.json({ error: 'Request body is required.' }, { status: 400 });
    }

    const updated = await updateArticle(id, {
      category_id: typeof body.category_id === 'string' ? body.category_id : undefined,
      title: typeof body.title === 'string' ? body.title : undefined,
      title_en: body.title_en === null || typeof body.title_en === 'string' ? body.title_en : undefined,
      summary: body.summary === null || typeof body.summary === 'string' ? body.summary : undefined,
      summary_en:
        body.summary_en === null || typeof body.summary_en === 'string'
          ? body.summary_en
          : undefined,
      content: typeof body.content === 'string' ? body.content : undefined,
      content_en:
        body.content_en === null || typeof body.content_en === 'string'
          ? body.content_en
          : undefined,
      image_url: typeof body.image_url === 'string' ? body.image_url : undefined,
      video_url:
        body.video_url === null || typeof body.video_url === 'string' ? body.video_url : undefined,
      source: body.source === null || typeof body.source === 'string' ? body.source : undefined,
      author: body.author === null || typeof body.author === 'string' ? body.author : undefined,
      status:
        body.status === 'draft' || body.status === 'published' || body.status === 'archived'
          ? body.status
          : undefined,
      is_breaking: typeof body.is_breaking === 'boolean' ? body.is_breaking : undefined,
      published_at: typeof body.published_at === 'string' ? body.published_at : undefined,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Story not found.' }, { status: 404 });
    }

    return NextResponse.json({ article: updated });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to update article');
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const auth = await requireEditor();
  if (auth.response) return auth.response;

  try {
    const { id } = await context.params;
    const deleted = await deleteArticle(id);
    if (!deleted) {
      return NextResponse.json({ error: 'Story not found.' }, { status: 404 });
    }
    return NextResponse.json({ deleted: true });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to delete article');
  }
}
