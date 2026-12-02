import { createClient } from '@/lib/server';
import {
  addDaysToDateStr,
  formatTimeShort,
  type ClassRateRecord,
  type ClassScheduleRecord,
} from '@/lib/payroll';
import { normalizeTime, sortDayIndices } from './types';

export type SupabaseServer = Awaited<ReturnType<typeof createClient>>;

export async function applyRateFromDate(
  supabase: SupabaseServer,
  classId: number,
  newRate: number,
  mode: 'FROM_START' | 'EFFECTIVE_DATE',
  effectiveDate: string,
  earliestDate: string
): Promise<void> {
  if (mode === 'FROM_START') {
    const { error: delErr } = await supabase.from('class_rates').delete().eq('class_id', classId);
    if (delErr) throw new Error(delErr.message || 'Lỗi cập nhật đơn giá.');
    const { error: insErr } = await supabase.from('class_rates').insert({
      class_id: classId,
      rate_per_session: newRate,
      valid_from: earliestDate,
      valid_to: null,
    });
    if (insErr) throw new Error(insErr.message || 'Lỗi lưu đơn giá mới.');
    return;
  }

  const { error: delFutureErr } = await supabase
    .from('class_rates')
    .delete()
    .eq('class_id', classId)
    .gte('valid_from', effectiveDate);
  if (delFutureErr) throw new Error(delFutureErr.message || 'Lỗi dọn đơn giá tương lai.');

  const { data: priorRows } = await supabase
    .from('class_rates')
    .select('id, class_id, rate_per_session, valid_from, valid_to')
    .eq('class_id', classId)
    .lt('valid_from', effectiveDate)
    .order('valid_from', { ascending: false });

  const latestPrior = ((priorRows || []) as ClassRateRecord[])[0];
  const dayBefore = addDaysToDateStr(effectiveDate, -1);

  if (latestPrior) {
    if (
      Number(latestPrior.rate_per_session) === newRate &&
      (!latestPrior.valid_to || latestPrior.valid_to >= dayBefore)
    ) {
      const { error: extendErr } = await supabase
        .from('class_rates')
        .update({ valid_to: null })
        .eq('id', latestPrior.id);
      if (extendErr) throw new Error(extendErr.message || 'Lỗi khôi phục đơn giá.');
      return;
    }

    if (!latestPrior.valid_to || latestPrior.valid_to >= effectiveDate) {
      const { error: trimErr } = await supabase
        .from('class_rates')
        .update({ valid_to: dayBefore })
        .eq('id', latestPrior.id);
      if (trimErr) throw new Error(trimErr.message || 'Lỗi đóng mốc đơn giá cũ.');
    }
  }

  const { error: insErr } = await supabase.from('class_rates').insert({
    class_id: classId,
    rate_per_session: newRate,
    valid_from: effectiveDate,
    valid_to: null,
  });
  if (insErr) throw new Error(insErr.message || 'Lỗi thêm mốc đơn giá mới.');
}

export async function applySchedulesFromDate(
  supabase: SupabaseServer,
  classId: number,
  daysOfWeek: number[],
  startTime: string,
  endTime: string,
  mode: 'FROM_START' | 'EFFECTIVE_DATE',
  effectiveDate: string,
  fromStartDate: string,
  targetValidTo: string | null
): Promise<void> {
  const uniqueDays = sortDayIndices(daysOfWeek);
  const startNorm = normalizeTime(startTime, '18:00');
  const endNorm = normalizeTime(endTime, '19:30');
  if (startNorm >= endNorm) throw new Error('Giờ kết thúc phải sau giờ bắt đầu.');

  if (mode === 'FROM_START') {
    const { error: delErr } = await supabase.from('class_schedules').delete().eq('class_id', classId);
    if (delErr) throw new Error(delErr.message || 'Lỗi cập nhật lịch học.');

    const rows = uniqueDays.map((dow) => ({
      class_id: classId,
      day_of_week: dow,
      start_time: startNorm,
      end_time: endNorm,
      valid_from: fromStartDate,
      valid_to: targetValidTo,
    }));
    const { error: insErr } = await supabase.from('class_schedules').insert(rows);
    if (insErr) throw new Error(insErr.message || 'Lỗi lưu lịch học.');
    return;
  }

  const { error: delFutureErr } = await supabase
    .from('class_schedules')
    .delete()
    .eq('class_id', classId)
    .gte('valid_from', effectiveDate);
  if (delFutureErr) throw new Error(delFutureErr.message || 'Lỗi cập nhật lịch tương lai.');

  const dayBefore = addDaysToDateStr(effectiveDate, -1);
  const { data: priorRows } = await supabase
    .from('class_schedules')
    .select('id, class_id, day_of_week, start_time, end_time, valid_from, valid_to')
    .eq('class_id', classId)
    .lt('valid_from', effectiveDate);

  const priors = (priorRows || []) as ClassScheduleRecord[];
  const overlappingIds = priors
    .filter((s) => !s.valid_to || s.valid_to >= effectiveDate)
    .map((s) => s.id);

  if (overlappingIds.length > 0) {
    const { error: trimErr } = await supabase
      .from('class_schedules')
      .update({ valid_to: dayBefore })
      .in('id', overlappingIds);
    if (trimErr) throw new Error(trimErr.message || 'Lỗi đóng lịch cũ.');
  }

  const refreshedPriors = priors.map((p) =>
    overlappingIds.includes(p.id) ? { ...p, valid_to: dayBefore } : p
  );
  const daysToInsert: number[] = [];
  const startShort = startNorm.slice(0, 5);
  const endShort = endNorm.slice(0, 5);

  for (const dow of uniqueDays) {
    const touchSame = refreshedPriors.find(
      (s) =>
        s.day_of_week === dow &&
        s.valid_to === dayBefore &&
        formatTimeShort(s.start_time) === startShort &&
        formatTimeShort(s.end_time) === endShort
    );
    if (touchSame) {
      const { error: mergeErr } = await supabase
        .from('class_schedules')
        .update({ valid_to: targetValidTo })
        .eq('id', touchSame.id);
      if (mergeErr) throw new Error(mergeErr.message || 'Lỗi gộp lịch học.');
    } else {
      daysToInsert.push(dow);
    }
  }

  if (daysToInsert.length > 0) {
    const newRows = daysToInsert.map((dow) => ({
      class_id: classId,
      day_of_week: dow,
      start_time: startNorm,
      end_time: endNorm,
      valid_from: effectiveDate,
      valid_to: targetValidTo,
    }));
    const { error: insErr } = await supabase.from('class_schedules').insert(newRows);
    if (insErr) throw new Error(insErr.message || 'Lỗi lưu lịch học mới.');
  }
}
