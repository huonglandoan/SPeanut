import { NextResponse } from 'next/server';
import { createClient } from '@/lib/server';

const ADMIN_EMAILS = ['admin@speanut.com', '111111@speanut.com'];

export async function GET() {
  try {
    const supabaseServer = await createClient();
    const {
      data: { user },
    } = await supabaseServer.auth.getUser();

    if (!user || !ADMIN_EMAILS.includes(user.email || '')) {
      return NextResponse.json(
        { error: 'Unauthorized: Bạn không có quyền quản trị.' },
        { status: 401 }
      );
    }

    const { data, error } = await supabaseServer.rpc('get_admin_dashboard_data');
    if (error) {
      if (error.code === 'PGRST501' || error.message.includes('does not exist')) {
        return NextResponse.json(
          {
            error:
              'Chưa khởi tạo hàm RPC get_admin_dashboard_data() V2. Vui lòng chạy supabase_migrate_to_v2.sql trong Supabase SQL Editor.',
          },
          { status: 500 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(data, { status: 200 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi hệ thống khi tải dữ liệu admin.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

interface IncomingExtraItem {
  id?: string;
  name: string;
  amount: number;
  status?: 'ACTIVE' | 'REJECTED';
  reject_reason?: string | null;
}

export async function PUT(request: Request) {
  try {
    const supabaseServer = await createClient();
    const {
      data: { user },
    } = await supabaseServer.auth.getUser();

    if (!user || !ADMIN_EMAILS.includes(user.email || '')) {
      return NextResponse.json(
        { error: 'Unauthorized: Bạn không có quyền quản trị.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const userId = String(body?.userId || '').trim();
    const year = Number(body?.year);
    const month = Number(body?.month);
    const items = Array.isArray(body?.items) ? (body.items as IncomingExtraItem[]) : [];

    if (!userId || !Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) {
      return NextResponse.json({ error: 'Thiếu thông tin người dùng hoặc tháng/năm.' }, { status: 400 });
    }

    const { data: existingRows, error: fetchErr } = await supabaseServer
      .from('extra_incomes')
      .select('id, name, amount, status, reject_reason')
      .eq('user_id', userId)
      .eq('year', year)
      .eq('month', month);

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 400 });
    }

    const existingMap = new Map((existingRows || []).map((r) => [r.id, r]));
    const keptIds = new Set<string>();

    for (const item of items) {
      const cleanName = String(item.name || '').trim();
      const amt = Number(item.amount);
      if (!cleanName || !Number.isFinite(amt) || amt <= 0) continue;

      const status = item.status === 'REJECTED' ? 'REJECTED' : 'ACTIVE';
      const rejectReason = status === 'REJECTED' ? (item.reject_reason || 'Không hợp lệ').trim() : null;

      if (item.id && existingMap.has(item.id)) {
        keptIds.add(item.id);
        const old = existingMap.get(item.id)!;
        if (
          old.name !== cleanName ||
          Number(old.amount) !== amt ||
          old.status !== status ||
          (old.reject_reason || null) !== rejectReason
        ) {
          const { error: updErr } = await supabaseServer
            .from('extra_incomes')
            .update({ name: cleanName, amount: amt, status, reject_reason: rejectReason })
            .eq('id', item.id)
            .eq('user_id', userId);
          if (updErr) return NextResponse.json({ error: updErr.message }, { status: 400 });
        }
      } else {
        const { error: insErr } = await supabaseServer.from('extra_incomes').insert({
          user_id: userId,
          year,
          month,
          name: cleanName,
          amount: amt,
          status,
          reject_reason: rejectReason,
        });
        if (insErr) return NextResponse.json({ error: insErr.message }, { status: 400 });
      }
    }

    const toDeleteIds = Array.from(existingMap.keys()).filter((id) => !keptIds.has(id));
    if (toDeleteIds.length > 0) {
      const { error: delErr } = await supabaseServer
        .from('extra_incomes')
        .delete()
        .in('id', toDeleteIds)
        .eq('user_id', userId);
      if (delErr) return NextResponse.json({ error: delErr.message }, { status: 400 });
    }

    const { data: updatedRows } = await supabaseServer
      .from('extra_incomes')
      .select('id, user_id, year, month, name, amount, status, reject_reason, created_at')
      .eq('user_id', userId)
      .eq('year', year)
      .eq('month', month)
      .order('created_at', { ascending: true });

    return NextResponse.json({ items: updatedRows || [] }, { status: 200 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi hệ thống.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
