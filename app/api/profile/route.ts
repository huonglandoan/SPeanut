import { NextResponse } from 'next/server';
import {
  createClient,
  ensureUserProfileExists,
  extractGoogleUserMetadata,
} from '@/lib/server';

const PROFILE_SELECT =
  'id, email, full_name, avatar, bank_brand, bank_number, bank_owner, qr_code';

export async function GET() {
  try {
    const supabaseServer = await createClient();
    const {
      data: { user },
    } = await supabaseServer.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
    }

    const { data, error } = await supabaseServer
      .from('users')
      .select(PROFILE_SELECT)
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      return NextResponse.json(
        { error: error.message || 'Lỗi truy vấn profile.' },
        { status: 500 }
      );
    }

    const { fullName, avatar } = extractGoogleUserMetadata(user);

    if (!data) {
      const { data: inserted } = await supabaseServer
        .from('users')
        .upsert(
          {
            id: user.id,
            email: user.email,
            full_name: fullName,
            avatar,
          },
          { onConflict: 'id' }
        )
        .select(PROFILE_SELECT)
        .maybeSingle();

      return NextResponse.json(
        inserted || {
          id: user.id,
          email: user.email,
          full_name: fullName,
          avatar: avatar || '',
          bank_brand: '',
          bank_number: '',
          bank_owner: '',
          qr_code: '',
        },
        { status: 200 }
      );
    }

    // Chỉ cập nhật bổ sung avatar/tên Google khi hồ sơ hiện tại còn thiếu.
    const emailPrefix = user.email?.split('@')[0] || '';
    const backfill: Record<string, unknown> = {};
    if (!data.avatar && avatar) backfill.avatar = avatar;
    if (
      (!data.full_name || data.full_name === emailPrefix || data.full_name === 'User') &&
      fullName &&
      fullName !== emailPrefix
    ) {
      backfill.full_name = fullName;
    }

    if (Object.keys(backfill).length > 0) {
      const { data: updated } = await supabaseServer
        .from('users')
        .update(backfill)
        .eq('id', user.id)
        .select(PROFILE_SELECT)
        .maybeSingle();
      return NextResponse.json(updated || { ...data, ...backfill }, { status: 200 });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi hệ thống.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const supabaseServer = await createClient();
    const {
      data: { user },
    } = await supabaseServer.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Chưa đăng nhập.' }, { status: 401 });
    }

    await ensureUserProfileExists(supabaseServer, user);
    const body = await request.json();

    const allowedFields = [
      'full_name',
      'avatar',
      'qr_code',
      'bank_brand',
      'bank_number',
      'bank_owner',
    ];
    const updateData: Record<string, unknown> = {};
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: 'Không có dữ liệu để cập nhật.' }, { status: 400 });
    }

    updateData.last_active_at = new Date().toISOString();

    const { data, error } = await supabaseServer
      .from('users')
      .update(updateData)
      .eq('id', user.id)
      .select(PROFILE_SELECT)
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message || 'Không thể lưu thông tin cá nhân.' },
        { status: 500 }
      );
    }

    return NextResponse.json(data, { status: 200 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi hệ thống.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
