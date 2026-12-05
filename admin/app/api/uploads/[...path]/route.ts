import fs from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { getUploadRootDir } from '@/lib/env';

type RouteContext = { params: Promise<{ path: string[] }> };

const EXT_TO_MIME: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
};

export async function GET(_req: NextRequest, context: RouteContext) {
  try {
    const { path: segments } = await context.params;
    if (!Array.isArray(segments) || segments.length === 0) {
      return NextResponse.json({ error: 'File path required.' }, { status: 400 });
    }

    const uploadRoot = path.resolve(getUploadRootDir());
    const resolved = path.resolve(uploadRoot, ...segments);

    if (!resolved.startsWith(uploadRoot + path.sep)) {
      return NextResponse.json({ error: 'Invalid path.' }, { status: 400 });
    }

    const ext = path.extname(resolved).toLowerCase();
    const contentType = EXT_TO_MIME[ext];
    if (!contentType) {
      return NextResponse.json({ error: 'Unsupported file type.' }, { status: 400 });
    }

    const data = await fs.readFile(resolved);
    return new NextResponse(data, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch {
    return NextResponse.json({ error: 'File not found.' }, { status: 404 });
  }
}
