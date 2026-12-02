import { createClient } from '@/lib/server';
import type { ClassRateRecord, ClassRecord, ClassScheduleRecord } from '@/lib/payroll';
import { groupClassesFromV2Records, type GroupedClassDisplay } from './types';

export async function fetchClasses(userId?: string): Promise<GroupedClassDisplay[]> {
  const supabase = await createClient();
  let targetUserId = userId;
  if (!targetUserId) {
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();
    if (authErr || !user) throw new Error('Phiên đăng nhập hết hạn.');
    targetUserId = user.id;
  }

  const { data: clsRows, error: clsErr } = await supabase
    .from('classes')
    .select('id, user_id, name, short_name, type, created_at')
    .eq('user_id', targetUserId)
    .order('created_at', { ascending: true });

  if (clsErr) throw new Error(clsErr.message || 'Lỗi tải danh sách lớp học');
  const classes = (clsRows || []) as ClassRecord[];
  if (classes.length === 0) return [];

  const classIds = classes.map((c) => c.id);
  const [ratesRes, schedsRes] = await Promise.all([
    supabase
      .from('class_rates')
      .select('id, class_id, rate_per_session, valid_from, valid_to, created_at')
      .in('class_id', classIds)
      .order('valid_from', { ascending: true }),
    supabase
      .from('class_schedules')
      .select('id, class_id, day_of_week, start_time, end_time, valid_from, valid_to')
      .in('class_id', classIds)
      .order('valid_from', { ascending: true }),
  ]);

  if (ratesRes.error) throw new Error(ratesRes.error.message || 'Lỗi tải lịch sử đơn giá');
  if (schedsRes.error) throw new Error(schedsRes.error.message || 'Lỗi tải lịch dạy');

  return groupClassesFromV2Records(
    classes,
    (ratesRes.data || []) as ClassRateRecord[],
    (schedsRes.data || []) as ClassScheduleRecord[]
  );
}
