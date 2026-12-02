import { NextResponse } from 'next/server';
import { createClient, getAuthenticatedUserId } from '@/lib/server';

export async function GET(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Phiên đăng nhập hết hạn.' }, { status: 401 });
    }

    const url = new URL(request.url);
    const yearParam = url.searchParams.get('year');
    const monthParam = url.searchParams.get('month');

    const supabase = await createClient();
    let query = supabase
      .from('extra_incomes')
      .select('id, user_id, year, month, name, amount, status, reject_reason, created_at')
      .eq('user_id', userId)
      .order('year', { ascending: false })
      .order('month', { ascending: false })
      .order('created_at', { ascending: true });

    if (yearParam && Number.isFinite(Number(yearParam))) {
      query = query.eq('year', Number(yearParam));
    }
    if (monthParam && Number.isFinite(Number(monthParam))) {
      query = query.eq('month', Number(monthParam));
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);

    const rows = (data || []).map((item) => ({
      ...item,
      amount: Number(item.amount) || 0,
    }));
    return NextResponse.json(rows, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Lỗi tải khoản thu thêm';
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
    const year = Number(body?.year);
    const month = Number(body?.month);
    const name = String(body?.name || '').trim();
    const amount = Number(body?.amount);

    if (!Number.isInteger(year) || year < 2000 || year > 2100 || !Number.isInteger(month) || month < 1 || month > 12) {
      return NextResponse.json({ error: 'Tháng hoặc năm không hợp lệ.' }, { status: 400 });
    }
    if (!name || !Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Tên khoản thu và số tiền phải hợp lệ (> 0).' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from('extra_incomes')
      .insert({
        user_id: userId,
        year,
        month,
        name,
        amount,
        status: 'ACTIVE',
      })
      .select('id, user_id, year, month, name, amount, status, reject_reason, created_at')
      .single();

    if (error || !data) throw new Error(error?.message || 'Không thể lưu khoản thu thêm.');
    return NextResponse.json({ ...data, amount: Number(data.amount) || 0 }, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Lỗi lưu khoản thu thêm';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const userId = await getAuthenticatedUserId();
    if (!userId) {
      return NextResponse.json({ error: 'Phiên đăng nhập hết hạn.' }, { status: 401 });
    }

    const body = await request.json();
    const id = String(body?.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Thiếu ID khoản thu thêm.' }, { status: 400 });
    }

    const patch: Record<string, unknown> = {};
    if (body?.name !== undefined) {
      const cleanName = String(body.name).trim();
      if (!cleanName) return NextResponse.json({ error: 'Tên khoản thu không được trống.' }, { status: 400 });
      patch.name = cleanName;
    }
    if (body?.amount !== undefined) {
      const amt = Number(body.amount);
      if (!Number.isFinite(amt) || amt <= 0) {
        return NextResponse.json({ error: 'Số tiền phải lớn hơn 0.' }, { status: 400 });
      }
      patch.amount = amt;
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: 'Không có thông tin cần cập nhật.' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from('extra_incomes')
      .update(patch)
      .eq('id', id)
      .eq('user_id', userId)
      .eq('status', 'ACTIVE')
      .select('id, user_id, year, month, name, amount, status, reject_reason, created_at')
      .single();

    if (error || !data) {
      throw new Error(error?.message || 'Không thể sửa khoản thu này.');
    }
    return NextResponse.json({ ...data, amount: Number(data.amount) || 0 }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Lỗi sửa khoản thu thêm';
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
        rawId = body?.id ?? null;
      } catch {
        rawId = null;
      }
    }

    const id = String(rawId || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Thiếu ID khoản thu cần xóa.' }, { status: 400 });
    }

    const supabase = await createClient();
    const { error } = await supabase
      .from('extra_incomes')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (error) throw new Error(error.message);
    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Lỗi xóa khoản thu thêm';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
