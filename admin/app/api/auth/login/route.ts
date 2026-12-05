import { NextRequest, NextResponse } from 'next/server';
import { attachSessionCookie, createSessionToken, findEditorByEmail } from '@/lib/auth';
import { handleApiError } from '@/lib/apiUtils';
import { verifyPassword } from '@/lib/password';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as {
      email?: string;
      password?: string;
    } | null;

    const email = String(body?.email || '').trim().toLowerCase();
    const password = String(body?.password || '');

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const editor = await findEditorByEmail(email);
    if (!editor || !verifyPassword(password, editor.password_hash)) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    if (!editor.is_active) {
      return NextResponse.json(
        {
          error:
            'Access Denied: Your account is not active as an editor in the MySQL editors table.',
        },
        { status: 403 }
      );
    }

    const token = createSessionToken(editor);
    const res = NextResponse.json({
      editor: {
        id: editor.id,
        email: editor.email,
        name: editor.name,
        role: editor.role,
        channel_id: editor.channel_id,
      },
    });
    return attachSessionCookie(res, token);
  } catch (err: unknown) {
    return handleApiError(err, 'Login failed');
  }
}
