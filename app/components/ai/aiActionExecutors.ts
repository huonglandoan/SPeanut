import { getDayOfWeekFromDateStr, getTodayDateStr } from '@/lib/payroll';
import { recordCalendarInteraction } from '../calendar/calendarSyncTracker';
import type {
  AddExtraSessionPayload,
  CancelAndMakeupPayload,
  CancelSessionPayload,
  ClassPayload,
  DeleteClassPayload,
  DemoClassItem,
  UpdateRatePayload,
  UpdateSchedulePayload,
} from './types';

function delay(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function executeCreateClassAction(
  payload: ClassPayload,
  isDemoMode: boolean,
  setDemoClasses: React.Dispatch<React.SetStateAction<DemoClassItem[]>>,
  syncAppData: () => Promise<void>
): Promise<string> {
  if (isDemoMode) {
    await delay(800);
    const newClass: DemoClassItem = {
      id: Date.now(),
      name: payload.name,
      short_name: payload.short_name,
      rate_per_session: payload.rate_per_session,
      type: payload.type,
      selectedDays: payload.selectedDays,
      start_time: payload.start_time,
      end_time: payload.end_time,
      valid_from: payload.valid_from,
      valid_to: null,
    };
    setDemoClasses((prev) => [...prev, newClass]);
    return `🎉 **[Chạy thử]** Lớp học "${payload.name}" (${payload.short_name}) đã được tạo giả lập thành công!\n- Giờ học: ${payload.start_time} - ${payload.end_time}\n- Thù lao: ${payload.rate_per_session.toLocaleString()}đ`;
  }

  const validFrom = payload.valid_from || getTodayDateStr();
  const daysOfWeek =
    payload.type === 'FIXED' && payload.selectedDays?.length > 0
      ? payload.selectedDays
      : [getDayOfWeekFromDateStr(validFrom)];

  const res = await fetch('/api/class', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: payload.name,
      shortName: payload.short_name,
      ratePerSession: payload.rate_per_session,
      type: payload.type,
      daysOfWeek,
      startTime: payload.start_time,
      endTime: payload.end_time,
      validFrom,
      validTo: payload.type === 'EXTRA' ? validFrom : null,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không thể tạo lớp học.');
  recordCalendarInteraction({
    dateStr: validFrom,
    allMonths: payload.type === 'FIXED',
    label: `AI tạo lớp "${payload.name}"`,
  });
  await syncAppData();
  return `🎉 Tuyệt vời! Lớp học "${payload.name}" (${payload.short_name}) đã được tạo thành công vào hệ thống.`;
}

export async function executeUpdateScheduleAction(
  payload: UpdateSchedulePayload,
  isDemoMode: boolean,
  setDemoClasses: React.Dispatch<React.SetStateAction<DemoClassItem[]>>,
  syncAppData: () => Promise<void>
): Promise<string> {
  if (isDemoMode) {
    await delay(800);
    setDemoClasses((prev) =>
      prev.map((c) =>
        c.id === payload.classId
          ? {
              ...c,
              selectedDays: payload.editSelectedDays,
              start_time: payload.editStartTime,
              end_time: payload.editEndTime,
              valid_from: payload.editValidFrom,
            }
          : c
      )
    );
    return `🎉 **[Chạy thử]** Đã cập nhật lịch dạy lớp "${payload.className}" sang khung giờ: ${payload.editStartTime} - ${payload.editEndTime}.`;
  }

  const res = await fetch('/api/class', {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      classId: payload.classId,
      daysOfWeek: payload.editSelectedDays,
      startTime: payload.editStartTime,
      endTime: payload.editEndTime,
      effectiveMode: 'EFFECTIVE_DATE',
      effectiveDate: payload.editValidFrom || getTodayDateStr(),
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không thể cập nhật lịch.');
  recordCalendarInteraction({
    allMonths: true,
    classId: payload.classId,
    label: `AI đổi lịch "${payload.className}"`,
  });
  await syncAppData();
  return `🎉 Lịch dạy của lớp "${payload.className}" đã được cập nhật thành công!`;
}

export async function executeUpdateRateAction(
  payload: UpdateRatePayload,
  isDemoMode: boolean,
  setDemoClasses: React.Dispatch<React.SetStateAction<DemoClassItem[]>>,
  syncAppData: () => Promise<void>
): Promise<string> {
  const labelText = payload.effectiveDate
    ? ` từ ngày ${payload.effectiveDate.split('-').reverse().join('/')}`
    : '';

  if (isDemoMode) {
    await delay(800);
    setDemoClasses((prev) =>
      prev.map((c) =>
        c.id === payload.classId ? { ...c, rate_per_session: payload.rate_per_session } : c
      )
    );
    return `🎉 **[Chạy thử]** Đã đổi thù lao lớp "${payload.className}" thành ${payload.rate_per_session.toLocaleString()}đ / buổi${labelText}.`;
  }

  const res = await fetch('/api/class', {
    method: 'PATCH',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      classId: payload.classId,
      newRate: payload.rate_per_session,
      effectiveMode: payload.effectiveDate ? 'EFFECTIVE_DATE' : 'FROM_START',
      effectiveDate: payload.effectiveDate || getTodayDateStr(),
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không thể đổi thù lao.');
  recordCalendarInteraction({
    allMonths: true,
    classId: payload.classId,
    label: `AI đổi thù lao "${payload.className}"`,
  });
  await syncAppData();
  return `🎉 Thù lao lớp "${payload.className}" đã được đổi thành ${payload.rate_per_session.toLocaleString()}đ / buổi${labelText}!`;
}

export async function executeDeleteClassAction(
  payload: DeleteClassPayload,
  isDemoMode: boolean,
  setDemoClasses: React.Dispatch<React.SetStateAction<DemoClassItem[]>>,
  syncAppData: () => Promise<void>
): Promise<string> {
  if (isDemoMode) {
    await delay(800);
    setDemoClasses((prev) => prev.filter((c) => c.id !== payload.classId));
    return `🎉 **[Chạy thử]** Đã xóa lớp học "${payload.className}".`;
  }

  const res = await fetch(`/api/class?id=${payload.classId}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không thể xóa lớp học.');
  recordCalendarInteraction({
    allMonths: true,
    classId: payload.classId,
    label: `AI xóa lớp "${payload.className}"`,
  });
  await syncAppData();
  return `🎉 Đã xóa hoàn toàn lớp học "${payload.className}" khỏi hệ thống!`;
}

export async function executeCancelSessionAction(
  payload: CancelSessionPayload,
  isDemoMode: boolean,
  syncAppData: () => Promise<void>
): Promise<string> {
  const vnDate = payload.date.split('-').reverse().join('/');
  if (isDemoMode) {
    await delay(800);
    return payload.isCancelled
      ? `🎉 **[Chạy thử]** Đã ghi nhận nghỉ lớp "${payload.className}" ngày ${vnDate}!`
      : `🎉 **[Chạy thử]** Đã khôi phục buổi dạy lớp "${payload.className}" ngày ${vnDate}!`;
  }

  const res = await fetch('/api/sessions', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'SET_OFF',
      classId: payload.classId,
      sessionDate: payload.date,
      isOff: Boolean(payload.isCancelled),
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không thể cập nhật trạng thái buổi dạy.');
  recordCalendarInteraction({
    dateStr: payload.date,
    classId: payload.classId,
    label: `AI cập nhật nghỉ/dạy "${payload.className}"`,
  });
  await syncAppData();

  return payload.isCancelled
    ? `🎉 Đã ghi nhận nghỉ dạy lớp "${payload.className}" ngày ${vnDate} thành công!`
    : `🎉 Đã ghi nhận đi dạy lại lớp "${payload.className}" ngày ${vnDate} thành công!`;
}

export async function executeAddExtraSessionAction(
  payload: AddExtraSessionPayload,
  isDemoMode: boolean,
  setDemoClasses: React.Dispatch<React.SetStateAction<DemoClassItem[]>>,
  syncAppData: () => Promise<void>
): Promise<string> {
  const vnDate = payload.date.split('-').reverse().join('/');
  if (isDemoMode) {
    await delay(800);
    const newExtra: DemoClassItem = {
      id: Date.now(),
      name: payload.className,
      short_name: 'EXTRA',
      rate_per_session: 150000,
      type: 'EXTRA',
      selectedDays: [],
      start_time: payload.start_time,
      end_time: payload.end_time,
      valid_from: payload.date,
      valid_to: payload.date,
    };
    setDemoClasses((prev) => [...prev, newExtra]);
    return `🎉 **[Chạy thử]** Đã xếp lịch dạy bù lớp "${payload.className}" vào ngày ${vnDate} từ ${payload.start_time}!`;
  }

  const res = await fetch('/api/sessions', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'ADD_EXTRA',
      classId: payload.classId,
      sessionDate: payload.date,
      startTime: payload.start_time,
      endTime: payload.end_time,
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Không thể tạo buổi dạy bù.');
  recordCalendarInteraction({
    dateStr: payload.date,
    classId: payload.classId,
    label: `AI thêm dạy bù "${payload.className}"`,
  });
  await syncAppData();
  return `🎉 Đã xếp lịch dạy bù lớp "${payload.className}" vào ngày ${vnDate} từ ${payload.start_time} thành công!`;
}

export async function executeCancelAndMakeupAction(
  payload: CancelAndMakeupPayload,
  isDemoMode: boolean,
  setDemoClasses: React.Dispatch<React.SetStateAction<DemoClassItem[]>>,
  syncAppData: () => Promise<void>
): Promise<string> {
  const cancelVn = payload.cancelSession.date.split('-').reverse().join('/');
  const makeupVn = payload.extraSession.date.split('-').reverse().join('/');

  if (isDemoMode) {
    await delay(800);
    const newExtra: DemoClassItem = {
      id: Date.now(),
      name: payload.extraSession.className,
      short_name: 'EXTRA',
      rate_per_session: 150000,
      type: 'EXTRA',
      selectedDays: [],
      start_time: payload.extraSession.start_time,
      end_time: payload.extraSession.end_time,
      valid_from: payload.extraSession.date,
      valid_to: payload.extraSession.date,
    };
    setDemoClasses((prev) => [...prev, newExtra]);
    return `🎉 **[Chạy thử]** Đã ghi nhận nghỉ lớp "${payload.cancelSession.className}" ngày ${cancelVn} và dạy bù ngày ${makeupVn} từ ${payload.extraSession.start_time}!`;
  }

  const offRes = await fetch('/api/sessions', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'SET_OFF',
      classId: payload.cancelSession.classId,
      sessionDate: payload.cancelSession.date,
      isOff: Boolean(payload.cancelSession.isCancelled),
    }),
  });
  const offData = await offRes.json();
  if (!offRes.ok) throw new Error(offData.error || 'Không thể ghi nhận buổi nghỉ.');

  const makeupRes = await fetch('/api/sessions', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'ADD_EXTRA',
      classId: payload.extraSession.classId,
      sessionDate: payload.extraSession.date,
      startTime: payload.extraSession.start_time,
      endTime: payload.extraSession.end_time,
    }),
  });
  const makeupData = await makeupRes.json();
  if (!makeupRes.ok) throw new Error(makeupData.error || 'Không thể tạo buổi dạy bù.');
  recordCalendarInteraction({
    dateStr: payload.cancelSession.date,
    classId: payload.cancelSession.classId,
    label: `AI báo nghỉ "${payload.cancelSession.className}"`,
  });
  recordCalendarInteraction({
    dateStr: payload.extraSession.date,
    classId: payload.extraSession.classId,
    label: `AI xếp dạy bù "${payload.extraSession.className}"`,
  });

  await syncAppData();
  return `🎉 Đã ghi nhận nghỉ dạy lớp "${payload.cancelSession.className}" ngày ${cancelVn} và xếp lịch dạy bù vào ngày ${makeupVn} từ ${payload.extraSession.start_time} thành công!`;
}
