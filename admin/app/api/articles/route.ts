import { NextRequest, NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { handleApiError } from '@/lib/apiUtils';
import { CHANNEL_ID } from '@/lib/env';
import { createArticle, listArticles } from '@/lib/repositories/articles';

export async function GET() {
  const auth = await requireEditor();
  if (auth.response) return auth.response;

  try {
    const articles = await listArticles(CHANNEL_ID);
    return NextResponse.json({ articles });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to load articles from MySQL');
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireEditor();
  if (auth.response) return auth.response;

  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const title = String(body?.title || '').trim();
    const content = String(body?.content || '').trim();
    const imageUrl = String(body?.image_url || '').trim();
    const categoryId = String(body?.category_id || 'cat-politics').trim();

    if (!title || !content) {
      return NextResponse.json(
        { error: 'Headline and Story Content in Telugu are mandatory.' },
        { status: 400 }
      );
    }

    if (!imageUrl) {
      return NextResponse.json(
        { error: 'Please upload an image or provide a valid image URL.' },
        { status: 400 }
      );
    }

    const article = await createArticle({
      channel_id: String(body?.channel_id || CHANNEL_ID).trim() || CHANNEL_ID,
      category_id: categoryId,
      title,
      title_en: typeof body?.title_en === 'string' ? body.title_en : null,
      summary: typeof body?.summary === 'string' ? body.summary : null,
      summary_en: typeof body?.summary_en === 'string' ? body.summary_en : null,
      content,
      content_en: typeof body?.content_en === 'string' ? body.content_en : null,
      image_url: imageUrl,
      video_url: typeof body?.video_url === 'string' ? body.video_url : null,
      source: typeof body?.source === 'string' ? body.source : 'NTODAY NEWS',
      author: typeof body?.author === 'string' ? body.author : 'Desk Reporter',
      status:
        body?.status === 'draft' || body?.status === 'archived' ? body.status : 'published',
      is_breaking: Boolean(body?.is_breaking),
      published_at: typeof body?.published_at === 'string' ? body.published_at : null,
    });

    return NextResponse.json({ article }, { status: 201 });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to create article in MySQL');
  }
}
