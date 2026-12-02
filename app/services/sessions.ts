import type { SessionOverrideRecord } from '@/lib/payroll';
import { recordCalendarInteraction } from '@/app/components/calendar/calendarSyncTracker';

export async function toggleSessionOff(
  classId: number,
  sessionDate: string,
  note?: string
): Promise<{ cancelled: boolean; override: SessionOverrideRecord | null }> {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'TOGGLE_OFF', classId, sessionDate, note }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Lỗi cập nhật trạng thái nghỉ.');
  return data;
}

export async function addExtraSessionOverride(params: {
  classId: number;
  sessionDate: string;
  startTime?: string;
  endTime?: string;
  rateOverride?: number | null;
  note?: string;
}): Promise<SessionOverrideRecord> {
  const res = await fetch('/api/sessions', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'ADD_EXTRA', ...params }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Lỗi thêm buổi dạy bù / ngoài lịch.');
  recordCalendarInteraction({
    dateStr: params.sessionDate,
    classId: params.classId,
    label: 'Thêm buổi dạy bù / ngoài lịch',
  });
  return data.override as SessionOverrideRecord;
}

export async function deleteSessionOverride(overrideId: number): Promise<void> {
  const res = await fetch(`/api/sessions?id=${encodeURIComponent(overrideId)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Lỗi xóa buổi điều chỉnh.');
}
