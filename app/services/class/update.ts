import { createClient } from '@/lib/server';
import {
  addDaysToDateStr,
  formatFullVNDate,
  getTodayDateStr,
  type ClassRateRecord,
  type ClassScheduleRecord,
} from '@/lib/payroll';
import { assertOwnedClass, resolveUserId } from './mutations';
import { applyRateFromDate, applySchedulesFromDate } from './periods';
import {
  buildPeriodsFromSchedules,
  normalizeTime,
  type UpdateClassAllInOneInput,
} from './types';

export async function updateClassAllInOne(
  input: UpdateClassAllInOneInput,
  providedUserId?: string
): Promise<void> {
  const supabase = await createClient();
  const userId = await resolveUserId(supabase, providedUserId);
  const existingClass = await assertOwnedClass(supabase, input.classId, userId);

  const nextName = input.name !== undefined ? input.name.trim() : existingClass.name;
  const nextShort = input.shortName !== undefined ? input.shortName.trim() : existingClass.short_name;
  if (!nextName || !nextShort) throw new Error('Tên lớp và mã viết tắt không được để trống.');

  if (nextName !== existingClass.name || nextShort !== existingClass.short_name) {
    if (existingClass.type === 'FIXED') {
      const { data: sameType } = await supabase
        .from('classes')
        .select('id, name, short_name')
        .eq('user_id', userId)
        .eq('type', 'FIXED')
        .neq('id', input.classId);

      const conflict = (sameType || []).find(
        (c) =>
          c.name.trim().toLowerCase() === nextName.toLowerCase() &&
          c.short_name.trim().toUpperCase() === nextShort.toUpperCase()
      );
      if (conflict) {
        throw new Error(`Đã có lớp cố định "${nextName} (${nextShort})" rồi.`);
      }
    }

    const { error: updErr } = await supabase
      .from('classes')
      .update({ name: nextName, short_name: nextShort })
      .eq('id', input.classId)
      .eq('user_id', userId);
    if (updErr) throw new Error(updErr.message || 'Lỗi cập nhật thông tin lớp.');
  }

  const [ratesRes, schedsRes] = await Promise.all([
    supabase
      .from('class_rates')
      .select('id, class_id, rate_per_session, valid_from, valid_to')
      .eq('class_id', input.classId)
      .order('valid_from', { ascending: true }),
    supabase
      .from('class_schedules')
      .select('id, class_id, day_of_week, start_time, end_time, valid_from, valid_to')
      .eq('class_id', input.classId)
      .order('valid_from', { ascending: true }),
  ]);

  const rates = (ratesRes.data || []) as ClassRateRecord[];
  const schedules = (schedsRes.data || []) as ClassScheduleRecord[];
  const periods = buildPeriodsFromSchedules(schedules);
  const earliestDate =
    input.fromStartDate ||
    [...schedules.map((s) => s.valid_from), ...rates.map((r) => r.valid_from)].sort()[0] ||
    getTodayDateStr();

  const mode = input.effectiveMode || 'EFFECTIVE_DATE';
  const effectiveDate = input.effectiveDate || getTodayDateStr();

  if (input.newRate !== undefined && Number.isFinite(input.newRate)) {
    if (input.newRate < 0) throw new Error('Đơn giá phải >= 0.');
    await applyRateFromDate(supabase, input.classId, input.newRate, mode, effectiveDate, earliestDate);
  } else if (mode === 'FROM_START' && input.fromStartDate && rates.length === 1) {
    if (rates[0].valid_from !== input.fromStartDate) {
      await supabase
        .from('class_rates')
        .update({ valid_from: input.fromStartDate })
        .eq('id', rates[0].id);
    }
  }

  const wantsScheduleUpdate =
    input.daysOfWeek !== undefined ||
    input.startTime !== undefined ||
    input.endTime !== undefined ||
    (mode === 'FROM_START' && Boolean(input.fromStartDate));

  if (wantsScheduleUpdate) {
    const fallbackPeriod = periods[periods.length - 1];
    const targetDays = input.daysOfWeek || fallbackPeriod?.daysOfWeek || [];
    if (targetDays.length === 0) throw new Error('Vui lòng chọn ít nhất 1 thứ trong tuần.');

    const targetStart = input.startTime || fallbackPeriod?.startTime || '18:00';
    const targetEnd = input.endTime || fallbackPeriod?.endTime || '19:30';
    const latestValidTo = fallbackPeriod?.validTo ?? null;
    const preserveValidTo =
      existingClass.type === 'EXTRA'
        ? mode === 'FROM_START'
          ? earliestDate
          : latestValidTo
        : latestValidTo && latestValidTo >= effectiveDate
          ? latestValidTo
          : null;

    await applySchedulesFromDate(
      supabase,
      input.classId,
      targetDays,
      targetStart,
      targetEnd,
      mode,
      effectiveDate,
      earliestDate,
      preserveValidTo
    );
  }
}

export async function stopClassFromDate(
  classId: number,
  stopFromDate: string,
  providedUserId?: string
): Promise<void> {
  const supabase = await createClient();
  const userId = await resolveUserId(supabase, providedUserId);
  await assertOwnedClass(supabase, classId, userId);

  const { data: schedRows } = await supabase
    .from('class_schedules')
    .select('id, valid_from, valid_to')
    .eq('class_id', classId)
    .order('valid_from', { ascending: true });

  const schedules = schedRows || [];
  if (schedules.length > 0) {
    const earliestValidFrom = schedules.map((s) => s.valid_from).sort()[0];
    if (stopFromDate < earliestValidFrom) {
      throw new Error(
        `Ngày ngừng (${formatFullVNDate(stopFromDate)}) không được trước ngày bắt đầu lớp (${formatFullVNDate(earliestValidFrom)}). Nếu lớp chưa dạy buổi nào, hãy bấm Xóa lớp.`
      );
    }
  }

  await supabase
    .from('class_schedules')
    .delete()
    .eq('class_id', classId)
    .gt('valid_from', stopFromDate);

  const toCloseIds = schedules
    .filter((s) => s.valid_from <= stopFromDate && (!s.valid_to || s.valid_to > stopFromDate))
    .map((s) => s.id);

  if (toCloseIds.length > 0) {
    const { error } = await supabase
      .from('class_schedules')
      .update({ valid_to: stopFromDate })
      .in('id', toCloseIds);
    if (error) throw new Error(error.message || 'Lỗi ngừng lớp học.');
  }

  await supabase.from('class_rates').delete().eq('class_id', classId).gt('valid_from', stopFromDate);
  const { data: remainingRates } = await supabase
    .from('class_rates')
    .select('id, valid_to')
    .eq('class_id', classId)
    .order('valid_from', { ascending: false })
    .limit(1);

  if (remainingRates && remainingRates[0] && remainingRates[0].valid_to) {
    await supabase.from('class_rates').update({ valid_to: null }).eq('id', remainingRates[0].id);
  }
}

export async function reopenClassFromDate(
  classId: number,
  reopenFromDate: string = getTodayDateStr(),
  providedUserId?: string
): Promise<void> {
  const supabase = await createClient();
  const userId = await resolveUserId(supabase, providedUserId);
  await assertOwnedClass(supabase, classId, userId);

  const { data: schedRows } = await supabase
    .from('class_schedules')
    .select('id, class_id, day_of_week, start_time, end_time, valid_from, valid_to')
    .eq('class_id', classId)
    .order('valid_from', { ascending: true });

  const periods = buildPeriodsFromSchedules((schedRows || []) as ClassScheduleRecord[]);
  const lastPeriod = periods[periods.length - 1];
  if (!lastPeriod) {
    throw new Error('Lớp chưa có lịch cũ để mở lại. Vui lòng bấm Sửa để thiết lập lịch dạy.');
  }
  if (!lastPeriod.validTo) return;

  const dayAfterStop = addDaysToDateStr(lastPeriod.validTo, 1);
  if (reopenFromDate === dayAfterStop) {
    const { error } = await supabase
      .from('class_schedules')
      .update({ valid_to: null })
      .in('id', lastPeriod.scheduleIds);
    if (error) throw new Error(error.message || 'Lỗi mở lại lớp.');
    return;
  }

  if (reopenFromDate > dayAfterStop) {
    const newRows = lastPeriod.daysOfWeek.map((dow) => ({
      class_id: classId,
      day_of_week: dow,
      start_time: normalizeTime(lastPeriod.startTime, '18:00'),
      end_time: normalizeTime(lastPeriod.endTime, '19:30'),
      valid_from: reopenFromDate,
      valid_to: null,
    }));
    const { error } = await supabase.from('class_schedules').insert(newRows);
    if (error) throw new Error(error.message || 'Lỗi mở lại lớp từ ngày mới.');
    return;
  }

  await applySchedulesFromDate(
    supabase,
    classId,
    lastPeriod.daysOfWeek,
    lastPeriod.startTime,
    lastPeriod.endTime,
    'EFFECTIVE_DATE',
    reopenFromDate,
    reopenFromDate,
    null
  );
}

export async function cancelScheduledStop(
  classId: number,
  providedUserId?: string
): Promise<void> {
  const supabase = await createClient();
  const userId = await resolveUserId(supabase, providedUserId);
  await assertOwnedClass(supabase, classId, userId);

  const { data: schedRows } = await supabase
    .from('class_schedules')
    .select('id, class_id, day_of_week, start_time, end_time, valid_from, valid_to')
    .eq('class_id', classId)
    .order('valid_from', { ascending: true });

  const periods = buildPeriodsFromSchedules((schedRows || []) as ClassScheduleRecord[]);
  const lastPeriod = periods[periods.length - 1];
  if (!lastPeriod || !lastPeriod.validTo) return;

  const { error } = await supabase
    .from('class_schedules')
    .update({ valid_to: null })
    .in('id', lastPeriod.scheduleIds);
  if (error) throw new Error(error.message || 'Lỗi hủy lịch ngừng lớp.');
}
