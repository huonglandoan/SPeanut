import { NextResponse } from 'next/server';
import { createClient, getAuthenticatedUserId } from '@/lib/server';
import { normalizeTime } from '@/app/services/class/types';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function POST(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Phiên đăng nhập hết hạn.' }, { status: 401 });
    }

    const body = await request.json();
    const action = String(body?.action || '').toUpperCase();
    const classId = Number(body?.classId);
    const sessionDate = String(body?.sessionDate || '').slice(0, 10);

    if (!Number.isFinite(classId) || !DATE_RE.test(sessionDate)) {
      return NextResponse.json({ error: 'Thiếu classId hoặc ngày hợp lệ (YYYY-MM-DD).' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: cls } = await supabase
      .from('classes')
      .select('id')
      .eq('id', classId)
      .eq('user_id', userId)
      .maybeSingle();

    if (!cls) {
      return NextResponse.json({ error: 'Không tìm thấy lớp học hoặc bạn không có quyền.' }, { status: 403 });
    }

    if (action === 'TOGGLE_OFF' || action === 'SET_OFF') {
      const { data: existingOff } = await supabase
        .from('session_overrides')
        .select('*')
        .eq('user_id', userId)
        .eq('class_id', classId)
        .eq('session_date', sessionDate)
        .eq('action', 'OFF')
        .maybeSingle();

      const wantOff = action === 'TOGGLE_OFF' ? !existingOff : Boolean(body?.isOff);

      if (!wantOff) {
        if (existingOff) {
          const { error: delErr } = await supabase
            .from('session_overrides')
            .delete()
            .eq('id', existingOff.id)
            .eq('user_id', userId);
          if (delErr) throw new Error(delErr.message);
        }
        return NextResponse.json({ cancelled: false, override: null }, { status: 200 });
      }

      if (existingOff) {
        return NextResponse.json({ cancelled: true, override: existingOff }, { status: 200 });
      }

      const { data: inserted, error: insErr } = await supabase
        .from('session_overrides')
        .insert({
          user_id: userId,
          class_id: classId,
          session_date: sessionDate,
          action: 'OFF',
          note: body?.note ? String(body.note).trim() : null,
        })
        .select('*')
        .single();

      if (insErr) throw new Error(insErr.message);
      return NextResponse.json({ cancelled: true, override: inserted }, { status: 200 });
    }

    if (action === 'ADD_EXTRA') {
      const startTime = body?.startTime ? normalizeTime(String(body.startTime), '18:00') : null;
      const endTime = body?.endTime ? normalizeTime(String(body.endTime), '19:30') : null;
      if (startTime && endTime && startTime >= endTime) {
        return NextResponse.json({ error: 'Giờ kết thúc phải sau giờ bắt đầu.' }, { status: 400 });
      }

      const rateOverride =
        body?.rateOverride !== undefined && body?.rateOverride !== null
          ? Number(body.rateOverride)
          : null;
      if (rateOverride !== null && (!Number.isFinite(rateOverride) || rateOverride < 0)) {
        return NextResponse.json({ error: 'Đơn giá dạy bù không hợp lệ.' }, { status: 400 });
      }

      const { data: inserted, error: insErr } = await supabase
        .from('session_overrides')
        .insert({
          user_id: userId,
          class_id: classId,
          session_date: sessionDate,
          action: 'EXTRA',
          start_time: startTime,
          end_time: endTime,
          rate_override: rateOverride,
          note: body?.note ? String(body.note).trim() : null,
        })
        .select('*')
        .single();

      if (insErr) throw new Error(insErr.message);
      return NextResponse.json({ override: inserted }, { status: 201 });
    }

    return NextResponse.json({ error: 'Action không hợp lệ.' }, { status: 400 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Lỗi cập nhật trạng thái buổi dạy';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Phiên đăng nhập hết hạn.' }, { status: 401 });
    }

    const url = new URL(request.url);
    let rawId = url.searchParams.get('id');
    if (!rawId) {
      try {
        const body = await request.json();
        rawId = body?.id ?? body?.overrideId ?? null;
      } catch {
        rawId = null;
      }
    }

    const overrideId = Number(rawId);
    if (!Number.isFinite(overrideId)) {
      return NextResponse.json({ error: 'Thiếu ID buổi điều chỉnh cần xóa.' }, { status: 400 });
    }

    const supabase = await createClient();
    const { error } = await supabase
      .from('session_overrides')
      .delete()
      .eq('id', overrideId)
      .eq('user_id', userId);

    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Lỗi xóa buổi điều chỉnh';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
