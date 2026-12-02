import { NextResponse } from 'next/server';
import { getAuthenticatedUserId } from '@/lib/server';
import { CalendarService } from '@/app/services/calendar';

export async function GET() {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Phiên đăng nhập hết hạn.' }, { status: 401 });
    }
    const bundle = await CalendarService.fetchCalendarBundle(userId);
    return NextResponse.json(bundle, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Lỗi tải dữ liệu lịch dạy';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
