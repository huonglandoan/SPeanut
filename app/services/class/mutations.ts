import { createClient } from '@/lib/server';
import { getTodayDateStr } from '@/lib/payroll';
import { normalizeTime, sortDayIndices, type CreateClassInput } from './types';

export async function resolveUserId(
  supabase: Awaited<ReturnType<typeof createClient>>,
  providedUserId?: string
): Promise<string> {
  if (providedUserId) return providedUserId;
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) throw new Error('Phiên đăng nhập hết hạn.');
  return user.id;
}

export async function assertOwnedClass(
  supabase: Awaited<ReturnType<typeof createClient>>,
  classId: number,
  userId: string
) {
  const { data, error } = await supabase
    .from('classes')
    .select('id, user_id, name, short_name, type, created_at')
    .eq('id', classId)
    .eq('user_id', userId)
    .single();
  if (error || !data) {
    throw new Error('Không tìm thấy lớp học hoặc bạn không có quyền thao tác.');
  }
  return data;
}

export async function createClass(
  input: CreateClassInput,
  providedUserId?: string
): Promise<{ id: number }> {
  const supabase = await createClient();
  const userId = await resolveUserId(supabase, providedUserId);

  const cleanName = input.name.trim();
  const cleanShort = input.shortName.trim();
  if (!cleanName || !cleanShort) {
    throw new Error('Tên lớp và mã viết tắt không được để trống.');
  }
  if (!Array.isArray(input.daysOfWeek) || input.daysOfWeek.length === 0) {
    throw new Error('Vui lòng chọn ít nhất 1 thứ trong tuần.');
  }
  if (!Number.isFinite(input.ratePerSession) || input.ratePerSession < 0) {
    throw new Error('Đơn giá mỗi buổi không hợp lệ.');
  }

  const startTime = normalizeTime(input.startTime, '18:00');
  const endTime = normalizeTime(input.endTime, '19:30');
  if (startTime >= endTime) {
    throw new Error('Giờ kết thúc phải sau giờ bắt đầu.');
  }

  if (input.type === 'FIXED') {
    const { data: existingFixed } = await supabase
      .from('classes')
      .select('id, name, short_name')
      .eq('user_id', userId)
      .eq('type', 'FIXED');

    const conflict = (existingFixed || []).find(
      (c) =>
        c.name.trim().toLowerCase() === cleanName.toLowerCase() &&
        c.short_name.trim().toUpperCase() === cleanShort.toUpperCase()
    );
    if (conflict) {
      throw new Error(
        `Lớp cố định "${cleanName} (${cleanShort})" đã tồn tại. Hãy bấm Sửa trên thẻ lớp để đổi lịch hoặc đổi đơn giá.`
      );
    }
  }

  const validFrom = input.validFrom || getTodayDateStr();
  const validTo =
    input.type === 'EXTRA' ? (input.validTo ?? validFrom) : (input.validTo ?? null);
  const uniqueDays = sortDayIndices(input.daysOfWeek);

  const { data: created, error: createErr } = await supabase
    .from('classes')
    .insert({
      user_id: userId,
      name: cleanName,
      short_name: cleanShort,
      type: input.type,
    })
    .select('id')
    .single();

  if (createErr || !created) {
    throw new Error(createErr?.message || 'Lỗi tạo lớp học mới.');
  }

  try {
    const { error: rateErr } = await supabase.from('class_rates').insert({
      class_id: created.id,
      rate_per_session: input.ratePerSession,
      valid_from: validFrom,
      valid_to: null,
    });
    if (rateErr) throw new Error(rateErr.message || 'Lỗi lưu đơn giá lớp.');

    const scheduleRows = uniqueDays.map((dow) => ({
      class_id: created.id,
      day_of_week: dow,
      start_time: startTime,
      end_time: endTime,
      valid_from: validFrom,
      valid_to: validTo,
    }));
    const { error: schedErr } = await supabase.from('class_schedules').insert(scheduleRows);
    if (schedErr) throw new Error(schedErr.message || 'Lỗi lưu lịch học.');

    return { id: created.id };
  } catch (err) {
    await supabase.from('classes').delete().eq('id', created.id).eq('user_id', userId);
    throw err;
  }
}

export async function addExtraSession(
  input: {
    classId: number;
    sessionDate: string;
    startTime?: string;
    endTime?: string;
    rateOverride?: number | null;
    note?: string;
  },
  providedUserId?: string
): Promise<{ id: number }> {
  const supabase = await createClient();
  const userId = await resolveUserId(supabase, providedUserId);
  await assertOwnedClass(supabase, input.classId, userId);

  const startTime = input.startTime ? normalizeTime(input.startTime, '18:00') : null;
  const endTime = input.endTime ? normalizeTime(input.endTime, '19:30') : null;
  if (startTime && endTime && startTime >= endTime) {
    throw new Error('Giờ kết thúc buổi dạy bù phải sau giờ bắt đầu.');
  }

  const { data, error } = await supabase
    .from('session_overrides')
    .insert({
      user_id: userId,
      class_id: input.classId,
      session_date: input.sessionDate,
      action: 'EXTRA',
      start_time: startTime,
      end_time: endTime,
      rate_override: input.rateOverride ?? null,
      note: input.note?.trim() || null,
    })
    .select('id')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Lỗi thêm buổi dạy bù / ngoài lịch.');
  }
  return { id: data.id };
}

export async function deleteClass(classId: number, providedUserId?: string): Promise<void> {
  const supabase = await createClient();
  const userId = await resolveUserId(supabase, providedUserId);
  await assertOwnedClass(supabase, classId, userId);

  const { error } = await supabase
    .from('classes')
    .delete()
    .eq('id', classId)
    .eq('user_id', userId);

  if (error) {
    throw new Error(error.message || 'Lỗi xóa lớp học.');
  }
}
