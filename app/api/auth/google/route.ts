import { NextResponse } from 'next/server';
import { createClient, ensureUserProfileExists } from '@/lib/server';

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const token = typeof body?.token === 'string' ? body.token.trim() : '';
    const nonce = typeof body?.nonce === 'string' ? body.nonce.trim() : '';

    if (!token) {
      return NextResponse.json(
        { error: 'Thiếu mã xác thực Google (ID token).' },
        { status: 400 }
      );
    }

    const supabaseServer = await createClient();
    const { data, error } = await supabaseServer.auth.signInWithIdToken({
      provider: 'google',
      token,
      ...(nonce ? { nonce } : {}),
    });

    if (error || !data?.user) {
      return NextResponse.json(
        { error: error?.message || 'Không thể xác thực tài khoản Google với hệ thống.' },
        { status: 401 }
      );
    }

    await ensureUserProfileExists(supabaseServer, data.user);

    const email = data.user.email || '';
    const redirectUrl =
      email === 'admin@speanut.com' || email === '111111@speanut.com' ? '/admin' : '/dashboard';

    return NextResponse.json(
      {
        success: true,
        redirectUrl,
        user: {
          id: data.user.id,
          email,
        },
      },
      { status: 200 }
    );
  } catch (err: unknown) {
    console.error('[api/auth/google] Lỗi xác thực Google:', err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Lỗi kết nối máy chủ xác thực. Vui lòng thử lại.',
      },
      { status: 500 }
    );
  }
}
