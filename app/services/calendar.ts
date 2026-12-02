import { createClient } from '@/lib/server';
import type {
  CalendarBundle,
  ClassRateRecord,
  ClassRecord,
  ClassScheduleRecord,
  SessionOverrideRecord,
} from '@/lib/payroll';

export const CalendarService = {
  async fetchCalendarBundle(userId?: string): Promise<CalendarBundle> {
    const supabase = await createClient();
    let targetUserId = userId;
    if (!targetUserId) {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();
      if (error || !user) throw new Error('Phiên đăng nhập hết hạn.');
      targetUserId = user.id;
    }

    const { data: clsRows, error: clsErr } = await supabase
      .from('classes')
      .select('id, user_id, name, short_name, type, created_at')
      .eq('user_id', targetUserId)
      .order('created_at', { ascending: true });

    if (clsErr) throw new Error(clsErr.message || 'Lỗi tải lớp học');
    const classes = (clsRows || []) as ClassRecord[];
    if (classes.length === 0) {
      return { classes: [], rates: [], schedules: [], overrides: [] };
    }

    const classIds = classes.map((c) => c.id);
    const [ratesRes, schedsRes, overridesRes] = await Promise.all([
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
      supabase
        .from('session_overrides')
        .select('id, user_id, class_id, session_date, action, start_time, end_time, rate_override, note, created_at')
        .eq('user_id', targetUserId)
        .order('session_date', { ascending: true }),
    ]);

    if (ratesRes.error) throw new Error(ratesRes.error.message || 'Lỗi tải đơn giá');
    if (schedsRes.error) throw new Error(schedsRes.error.message || 'Lỗi tải lịch dạy');
    if (overridesRes.error) throw new Error(overridesRes.error.message || 'Lỗi tải ngày nghỉ/dạy bù');

    return {
      classes,
      rates: (ratesRes.data || []).map((r) => ({
        ...(r as ClassRateRecord),
        rate_per_session: Number(r.rate_per_session) || 0,
      })),
      schedules: (schedsRes.data || []) as ClassScheduleRecord[],
      overrides: (overridesRes.data || []).map((o) => ({
        ...(o as SessionOverrideRecord),
        rate_override: o.rate_override !== null && o.rate_override !== undefined ? Number(o.rate_override) : null,
      })),
    };
  },
};
