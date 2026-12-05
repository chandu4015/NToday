import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { requireEditor } from '@/lib/auth';
import { handleApiError } from '@/lib/apiUtils';
import { getUploadRootDir } from '@/lib/env';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export async function POST(req: NextRequest) {
  const auth = await requireEditor();
  if (auth.response) return auth.response;

  try {
    const formData = await req.formData();
    const entry = formData.get('file');
    if (!(entry instanceof File)) {
      return NextResponse.json({ error: 'No image file provided.' }, { status: 400 });
    }

    if (entry.size <= 0 || entry.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'Image size must be between 1 byte and 10 MB.' },
        { status: 400 }
      );
    }

    const ext = MIME_TO_EXT[entry.type.toLowerCase()];
    if (!ext) {
      return NextResponse.json(
        { error: 'Unsupported image format. Allowed: JPG, PNG, WEBP, GIF.' },
        { status: 400 }
      );
    }

    const uploadDir = path.join(getUploadRootDir(), 'news');
    await fs.mkdir(uploadDir, { recursive: true });

    const fileName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const targetPath = path.join(uploadDir, fileName);

    const buffer = Buffer.from(await entry.arrayBuffer());
    await fs.writeFile(targetPath, buffer);

    return NextResponse.json(
      {
        url: `/api/uploads/news/${fileName}`,
        fileName,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to upload image');
  }
}
