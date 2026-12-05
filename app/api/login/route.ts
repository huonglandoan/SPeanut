import { NextResponse } from 'next/server';
import { createClient } from '@/lib/server';
import { getDayOfWeekFromDateStr, getTodayDateStr, parseDateParts } from '@/lib/payroll';

async function seedDemoUserDataIfNeeded(
  supabaseServer: Awaited<ReturnType<typeof createClient>>,
  userId: string
) {
  try {
    const { data: existingClasses } = await supabaseServer
      .from('classes')
      .select('id')
      .eq('user_id', userId)
      .limit(1);

    if (existingClasses && existingClasses.length > 0) {
      return;
    }

    const todayStr = getTodayDateStr();
    const { year, month } = parseDateParts(todayStr);

    const { data: insertedClasses } = await supabaseServer
      .from('classes')
      .insert([
        {
          user_id: userId,
          name: 'Tiếng Anh Giao Tiếp K12',
          short_name: 'TAGT',
          type: 'FIXED',
        },
        {
          user_id: userId,
          name: 'IELTS Master 6.5+',
          short_name: 'IELTS',
          type: 'FIXED',
        },
        {
          user_id: userId,
          name: 'Phụ đạo Luyện Đề Cuối Tuần',
          short_name: 'PDLT',
          type: 'EXTRA',
        },
      ])
      .select('id, short_name');

    const cls1 = insertedClasses?.find((c) => c.short_name === 'TAGT');
    const cls2 = insertedClasses?.find((c) => c.short_name === 'IELTS');
    const cls3 = insertedClasses?.find((c) => c.short_name === 'PDLT');

    const rateRows = [
      ...(cls1?.id
        ? [{ class_id: cls1.id, rate_per_session: 220000, valid_from: `${year}-01-01`, valid_to: null }]
        : []),
      ...(cls2?.id
        ? [{ class_id: cls2.id, rate_per_session: 250000, valid_from: `${year}-01-01`, valid_to: null }]
        : []),
      ...(cls3?.id
        ? [{ class_id: cls3.id, rate_per_session: 200000, valid_from: todayStr, valid_to: null }]
        : []),
    ];

    const scheduleRows = [
      ...(cls1?.id
        ? [
            { class_id: cls1.id, day_of_week: 1, start_time: '17:30:00', end_time: '19:30:00', valid_from: `${year}-01-01`, valid_to: null },
            { class_id: cls1.id, day_of_week: 3, start_time: '17:30:00', end_time: '19:30:00', valid_from: `${year}-01-01`, valid_to: null },
          ]
        : []),
      ...(cls2?.id
        ? [
            { class_id: cls2.id, day_of_week: 2, start_time: '19:30:00', end_time: '21:30:00', valid_from: `${year}-01-01`, valid_to: null },
            { class_id: cls2.id, day_of_week: 5, start_time: '19:30:00', end_time: '21:30:00', valid_from: `${year}-01-01`, valid_to: null },
          ]
        : []),
      ...(cls3?.id
        ? [
            {
              class_id: cls3.id,
              day_of_week: getDayOfWeekFromDateStr(todayStr),
              start_time: '09:00:00',
              end_time: '11:00:00',
              valid_from: todayStr,
              valid_to: todayStr,
            },
          ]
        : []),
    ];

    const parallelOps: PromiseLike<unknown>[] = [
      supabaseServer
        .from('users')
        .update({
          full_name: 'Trợ Giảng Mẫu (Demo Candidate)',
          bank_brand: 'MBBank',
          bank_number: '999988886666',
          bank_owner: 'TRO GIANG DEMO',
        })
        .eq('id', userId),
      supabaseServer
        .from('extra_incomes')
        .select('id')
        .eq('user_id', userId)
        .eq('year', year)
        .eq('month', month)
        .limit(1)
        .then(async ({ data: existingExtra }) => {
          if (!existingExtra || existingExtra.length === 0) {
            await supabaseServer.from('extra_incomes').insert([
              {
                user_id: userId,
                year,
                month,
                name: `Thưởng chuyên cần tháng ${month}`,
                amount: 300000,
                status: 'ACTIVE',
              },
              {
                user_id: userId,
                year,
                month,
                name: 'Trợ cấp soạn đề thi',
                amount: 200000,
                status: 'ACTIVE',
              },
            ]);
          }
        }),
    ];

    if (rateRows.length > 0) {
      parallelOps.push(supabaseServer.from('class_rates').insert(rateRows));
    }
    if (scheduleRows.length > 0) {
      parallelOps.push(supabaseServer.from('class_schedules').insert(scheduleRows));
    }

    await Promise.all(parallelOps);
  } catch (err) {
    console.error('Lỗi khi auto-seed dữ liệu demo:', err);
  }
}

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    if (!email) {
      return NextResponse.json(
        { error: 'Email hoặc tên đăng nhập là bắt buộc.' },
        { status: 400 }
      );
    }

    let targetEmail = (email || '').trim().toLowerCase();
    const isAdminMode = targetEmail === 'admin' || targetEmail === 'admin@speanut.com' || targetEmail === '111111@speanut.com';
    const isDemoMode = targetEmail === 'demo' || targetEmail === 'user' || targetEmail === 'demo@speanut.com' || targetEmail === 'user@speanut.com';

    if (!isAdminMode && !isDemoMode) {
      return NextResponse.json(
        { error: 'Hệ thống chỉ hỗ trợ đăng nhập bằng tài khoản Google.' },
        { status: 403 }
      );
    }

    const allowAdminDemoBypass =
      process.env.NODE_ENV !== 'production' || process.env.ENABLE_DEMO_ADMIN === 'true';

    let targetPassword = typeof password === 'string' ? password : '';
    if (isAdminMode) {
      if (!targetPassword && !allowAdminDemoBypass) {
        return NextResponse.json(
          { error: 'Chế độ Admin Demo không mật khẩu đã bị tắt trên môi trường production.' },
          { status: 403 }
        );
      }
      targetEmail = 'admin@speanut.com';
      targetPassword = targetPassword || process.env.ADMIN_DEMO_PASSWORD || '111111';
    } else if (isDemoMode) {
      targetEmail = 'demo@speanut.com';
      targetPassword = targetPassword || 'demo123456';
    }

    if (!targetPassword) {
      return NextResponse.json(
        { error: 'Vui lòng nhập mật khẩu.' },
        { status: 400 }
      );
    }

    // 1. Khởi tạo Supabase Server Client
    const supabaseServer = await createClient();

    // 2. Thử đăng nhập bằng Server Client
    let { data, error } = await supabaseServer.auth.signInWithPassword({
      email: targetEmail,
      password: targetPassword,
    });

    // Tự động tạo tài khoản admin chỉ trong chế độ dev/demo được cho phép
    if (
      error &&
      isAdminMode &&
      allowAdminDemoBypass &&
      (error.message.includes('Invalid login credentials') || error.message.toLowerCase().includes('invalid'))
    ) {
      const { data: signUpData, error: signUpError } = await supabaseServer.auth.signUp({
        email: targetEmail,
        password: targetPassword,
      });

      if (!signUpError && signUpData.user) {
        await supabaseServer.from('users').upsert([
          {
            id: signUpData.user.id,
            email: targetEmail,
            full_name: 'Admin SPeanut',
          }
        ]);

        const retryRes = await supabaseServer.auth.signInWithPassword({
          email: targetEmail,
          password: targetPassword,
        });
        data = retryRes.data;
        error = retryRes.error;
      }
    }

    // Tự động tạo và nạp dữ liệu cho tài khoản demo nếu chưa tồn tại
    if (error && isDemoMode && (error.message.includes('Invalid login credentials') || error.message.toLowerCase().includes('invalid'))) {
      console.log('Demo user does not exist. Creating demo account...');
      const { data: signUpData, error: signUpError } = await supabaseServer.auth.signUp({
        email: targetEmail,
        password: 'demo123456',
      });

      if (!signUpError && signUpData.user) {
        await supabaseServer.from('users').upsert([
          {
            id: signUpData.user.id,
            email: targetEmail,
            full_name: 'Trợ Giảng Mẫu (Demo Candidate)',
            bank_brand: 'MBBank',
            bank_number: '999988886666',
            bank_owner: 'TRO GIANG DEMO',
          }
        ]);

        const retryRes = await supabaseServer.auth.signInWithPassword({
          email: targetEmail,
          password: 'demo123456',
        });
        data = retryRes.data;
        error = retryRes.error;

        if (data?.user?.id) {
          await seedDemoUserDataIfNeeded(supabaseServer, data.user.id);
        }
      }
    }

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: 400 }
      );
    }

    if (!data.session) {
      return NextResponse.json(
        { error: 'Đăng nhập không thành công. Vui lòng thử lại.' },
        { status: 500 }
      );
    }

    // Đảm bảo dữ liệu demo luôn có lớp học đầy đủ
    if (isDemoMode && data?.user?.id) {
      await seedDemoUserDataIfNeeded(supabaseServer, data.user.id);
    }

    const redirectUrl = isAdminMode ? '/admin' : '/dashboard';

    return NextResponse.json({
      success: true,
      user: data.user,
      redirectUrl,
      role: isAdminMode ? 'admin' : 'user'
    }, { status: 200 });

  } catch (err: unknown) {
    console.error("Lỗi hệ thống tại API Login:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Lỗi hệ thống khi đăng nhập.' },
      { status: 500 }
    );
  }
}