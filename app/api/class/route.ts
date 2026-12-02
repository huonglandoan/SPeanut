import { NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/server';
import { ClassService, type CreateClassInput, type UpdateClassAllInOneInput } from '@/app/services/class';

export async function GET() {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Phiên đăng nhập hết hạn.' }, { status: 401 });
    }
    const classes = await ClassService.fetchClasses(userId);
    return NextResponse.json(classes, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Lỗi tải danh sách lớp';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Phiên đăng nhập hết hạn.' }, { status: 401 });
    }

    const body = await request.json();
    if (body?.action === 'ADD_EXTRA_SESSION') {
      const classId = Number(body.classId);
      if (!Number.isFinite(classId) || !body.sessionDate) {
        return NextResponse.json({ error: 'Thiếu classId hoặc sessionDate.' }, { status: 400 });
      }
      const created = await ClassService.addExtraSession(
        {
          classId,
          sessionDate: body.sessionDate,
          startTime: body.startTime,
          endTime: body.endTime,
          rateOverride: body.rateOverride !== undefined && body.rateOverride !== null ? Number(body.rateOverride) : null,
          note: body.note,
        },
        userId
      );
      return NextResponse.json({ success: true, id: created.id }, { status: 201 });
    }

    const payload = body as CreateClassInput;
    if (!payload.name?.trim() || !payload.shortName?.trim() || !Array.isArray(payload.daysOfWeek) || payload.daysOfWeek.length === 0) {
      return NextResponse.json({ error: 'Vui lòng điền đầy đủ tên lớp, mã viết tắt và lịch dạy.' }, { status: 400 });
    }
    if (typeof payload.ratePerSession !== 'number' || payload.ratePerSession < 0) {
      return NextResponse.json({ error: 'Đơn giá mỗi buổi không hợp lệ.' }, { status: 400 });
    }

    const created = await ClassService.createClass(payload, userId);
    return NextResponse.json({ success: true, id: created.id }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Lỗi tạo lớp học';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Phiên đăng nhập hết hạn.' }, { status: 401 });
    }

    const body = await request.json();
    const classId = Number(body?.classId);
    if (!Number.isFinite(classId)) {
      return NextResponse.json({ error: 'Thiếu classId hợp lệ.' }, { status: 400 });
    }

    if (body.action === 'STOP_FROM_DATE') {
      if (!body.stopFromDate) {
        return NextResponse.json({ error: 'Vui lòng chọn ngày ngừng lớp.' }, { status: 400 });
      }
      await ClassService.stopClassFromDate(classId, body.stopFromDate, userId);
      return NextResponse.json({ success: true }, { status: 200 });
    }

    if (body.action === 'REOPEN_CLASS') {
      await ClassService.reopenClassFromDate(classId, body.reopenFromDate, userId);
      return NextResponse.json({ success: true }, { status: 200 });
    }

    if (body.action === 'CANCEL_SCHEDULED_STOP') {
      await ClassService.cancelScheduledStop(classId, userId);
      return NextResponse.json({ success: true }, { status: 200 });
    }

    await ClassService.updateClassAllInOne(body as UpdateClassAllInOneInput, userId);
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Lỗi cập nhật lớp học';
    return NextResponse.json({ error: message }, { status: 400 });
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
        rawId = body?.id ?? body?.classId ?? null;
      } catch {
        rawId = null;
      }
    }

    const classId = Number(rawId);
    if (!Number.isFinite(classId)) {
      return NextResponse.json({ error: 'Thiếu mã lớp hợp lệ cần xóa.' }, { status: 400 });
    }

    await ClassService.deleteClass(classId, userId);
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Lỗi xóa lớp học';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
