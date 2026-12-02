import { useEffect, useMemo, useState } from 'react';
import {
  formatFullVNDate,
  getDayOfWeekFromDateStr,
  getStartOfMonthStr,
  getTodayDateStr,
} from '@/lib/payroll';
import type { GroupedClassDisplay } from '../../services/class/types';
import { recordCalendarInteraction } from '../calendar/calendarSyncTracker';
import {
  computeEditChangeSummary,
  shiftEndTimeKeepingDuration,
  type EffectivePreset,
} from './types';

interface UseClassEditModalParams {
  editingClass: GroupedClassDisplay;
  refreshCalendar: (force?: boolean) => Promise<void>;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}

export function useClassEditModal({
  editingClass,
  refreshCalendar,
  onClose,
  onSuccess,
}: UseClassEditModalParams) {
  const todayStr = getTodayDateStr();
  const startOfMonthStr = getStartOfMonthStr(todayStr);

  const [editName, setEditName] = useState(editingClass.name);
  const [editShortName, setEditShortName] = useState(editingClass.short_name);
  const [editRatePerSession, setEditRatePerSession] = useState(
    String(editingClass.currentRate)
  );
  const [editStartTime, setEditStartTime] = useState(
    (editingClass.startTime || '18:00').slice(0, 5)
  );
  const [editEndTime, setEditEndTime] = useState(
    (editingClass.endTime || '19:30').slice(0, 5)
  );
  const [editSelectedDays, setEditSelectedDays] = useState<number[]>(editingClass.daysOfWeek);
  const [editExtraDate, setEditExtraDate] = useState(editingClass.validFrom || todayStr);

  const defaultPreset: EffectivePreset =
    editingClass.earliestValidFrom > todayStr ? 'FROM_START' : 'TODAY';
  const [effectivePreset, setEffectivePreset] = useState<EffectivePreset>(defaultPreset);
  const [customEffectiveDate, setCustomEffectiveDate] = useState(todayStr);
  const [modalError, setModalError] = useState<string | null>(null);
  const [showHistoryInModal, setShowHistoryInModal] = useState(false);
  const [showStopBox, setShowStopBox] = useState(false);
  const [stopFromDate, setStopFromDate] = useState(todayStr);
  const [showReopenBox, setShowReopenBox] = useState(false);
  const [reopenFromDate, setReopenFromDate] = useState(todayStr);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loading, onClose]);

  const changeSummary = useMemo(
    () =>
      computeEditChangeSummary(
        editingClass,
        editName,
        editShortName,
        editRatePerSession,
        editSelectedDays,
        editStartTime,
        editEndTime,
        editExtraDate,
        todayStr
      ),
    [
      editingClass,
      editName,
      editShortName,
      editRatePerSession,
      editSelectedDays,
      editStartTime,
      editEndTime,
      editExtraDate,
      todayStr,
    ]
  );

  const resolvedEffectiveDate = useMemo(() => {
    if (effectivePreset === 'TODAY') return todayStr;
    if (effectivePreset === 'START_OF_MONTH') return startOfMonthStr;
    if (effectivePreset === 'CUSTOM') return customEffectiveDate || todayStr;
    return editingClass.earliestValidFrom || todayStr;
  }, [effectivePreset, todayStr, startOfMonthStr, customEffectiveDate, editingClass]);

  const toggleDay = (dayIndex: number) => {
    setEditSelectedDays((prev) =>
      prev.includes(dayIndex) ? prev.filter((d) => d !== dayIndex) : [...prev, dayIndex]
    );
  };

  const handleEditStartTimeChange = (nextVal: string) => {
    setEditEndTime((prev) => shiftEndTimeKeepingDuration(editStartTime, prev, nextVal, 120));
    setEditStartTime(nextVal);
  };

  const handleSaveModal = async () => {
    setModalError(null);
    if (!editName.trim() || !editShortName.trim()) {
      setModalError('Vui lòng nhập đầy đủ Tên lớp và Mã viết tắt.');
      return;
    }
    const rateNum = Number(editRatePerSession);
    if (!editRatePerSession || Number.isNaN(rateNum) || rateNum < 0) {
      setModalError('Thù lao mỗi buổi không hợp lệ.');
      return;
    }
    if (editStartTime >= editEndTime) {
      setModalError('Giờ kết thúc phải sau giờ bắt đầu.');
      return;
    }
    if (editingClass.type === 'FIXED' && editSelectedDays.length === 0) {
      setModalError('Lớp học cố định cần chọn ít nhất 1 thứ trong tuần.');
      return;
    }
    if (!changeSummary.hasAnyChange) {
      onClose();
      return;
    }

    setLoading(true);
    try {
      const payload: Record<string, unknown> = { classId: editingClass.classId };
      if (editName.trim() !== editingClass.name) payload.name = editName.trim();
      if (editShortName.trim().toUpperCase() !== editingClass.short_name) {
        payload.shortName = editShortName.trim().toUpperCase();
      }
      if (changeSummary.rateChanged) payload.newRate = rateNum;

      if (editingClass.type === 'EXTRA') {
        payload.effectiveMode = 'FROM_START';
        if (changeSummary.scheduleChanged) {
          payload.fromStartDate = editExtraDate;
          payload.daysOfWeek = [getDayOfWeekFromDateStr(editExtraDate)];
          payload.startTime = editStartTime;
          payload.endTime = editEndTime;
        }
      } else {
        if (changeSummary.scheduleChanged) {
          payload.daysOfWeek = editSelectedDays;
          payload.startTime = editStartTime;
          payload.endTime = editEndTime;
        }
        if (changeSummary.hasScheduleOrRateChange) {
          payload.effectiveMode = effectivePreset === 'FROM_START' ? 'FROM_START' : 'EFFECTIVE_DATE';
          payload.effectiveDate = resolvedEffectiveDate;
        }
      }

      const res = await fetch('/api/class', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể cập nhật lớp học.');
      recordCalendarInteraction({
        allMonths: editingClass.type === 'FIXED',
        dateStr: editingClass.type === 'EXTRA' ? editExtraDate : undefined,
        classId: editingClass.classId,
        label: `Cập nhật lớp "${editName.trim()}"`,
      });
      onClose();
      onSuccess('Đã cập nhật lớp học thành công!');
      await refreshCalendar(true);
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : 'Có lỗi xảy ra khi cập nhật lớp.');
    } finally {
      setLoading(false);
    }
  };

  const handleStopClass = async () => {
    if (!stopFromDate) return;
    setLoading(true);
    setModalError(null);
    try {
      const res = await fetch('/api/class', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'STOP_FROM_DATE',
          classId: editingClass.classId,
          stopFromDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể ngừng lớp học.');
      recordCalendarInteraction({
        allMonths: true,
        classId: editingClass.classId,
        label: `Ngừng lớp "${editingClass.name}"`,
      });
      onClose();
      onSuccess(
        `Đã đặt ngừng lớp "${editingClass.name}" sau ngày ${formatFullVNDate(stopFromDate)}.`
      );
      await refreshCalendar(true);
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : 'Có lỗi xảy ra khi ngừng lớp.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelScheduledStop = async () => {
    setLoading(true);
    setModalError(null);
    try {
      const res = await fetch('/api/class', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CANCEL_SCHEDULED_STOP',
          classId: editingClass.classId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể hủy lịch ngừng.');
      recordCalendarInteraction({
        allMonths: true,
        classId: editingClass.classId,
        label: `Hủy lịch ngừng "${editingClass.name}"`,
      });
      onClose();
      onSuccess(`Đã hủy lịch ngừng lớp "${editingClass.name}"!`);
      await refreshCalendar(true);
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : 'Có lỗi xảy ra.');
    } finally {
      setLoading(false);
    }
  };

  const handleReopenClass = async () => {
    if (!reopenFromDate) return;
    setLoading(true);
    setModalError(null);
    try {
      const res = await fetch('/api/class', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'REOPEN_CLASS',
          classId: editingClass.classId,
          reopenFromDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể mở lại lớp học.');
      recordCalendarInteraction({
        allMonths: true,
        classId: editingClass.classId,
        label: `Mở lại lớp "${editingClass.name}"`,
      });
      onClose();
      onSuccess(
        `Đã mở lại lớp "${editingClass.name}" từ ngày ${formatFullVNDate(reopenFromDate)}!`
      );
      await refreshCalendar(true);
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : 'Có lỗi xảy ra khi mở lại lớp.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteFromModal = async () => {
    const confirmDelete = window.confirm(
      `Xóa lớp "${editingClass.name}" sẽ xóa toàn bộ lịch học, lịch sử đơn giá và dữ liệu buổi nghỉ/bù của lớp này. Bạn có chắc chắn?`
    );
    if (!confirmDelete) return;

    setLoading(true);
    setModalError(null);
    try {
      const res = await fetch(`/api/class?id=${editingClass.classId}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Không thể xóa lớp học.');
      recordCalendarInteraction({
        allMonths: editingClass.type === 'FIXED',
        dateStr: editingClass.type === 'EXTRA' ? editingClass.validFrom : undefined,
        classId: editingClass.classId,
        label: `Xóa lớp "${editingClass.name}"`,
      });
      onClose();
      onSuccess('Xóa lớp thành công!');
      await refreshCalendar(true);
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : 'Có lỗi xảy ra khi xóa lớp.');
    } finally {
      setLoading(false);
    }
  };

  return {
    todayStr,
    startOfMonthStr,
    editName,
    setEditName,
    editShortName,
    setEditShortName,
    editRatePerSession,
    setEditRatePerSession,
    editStartTime,
    editEndTime,
    setEditEndTime,
    editSelectedDays,
    editExtraDate,
    setEditExtraDate,
    effectivePreset,
    setEffectivePreset,
    customEffectiveDate,
    setCustomEffectiveDate,
    modalError,
    showHistoryInModal,
    setShowHistoryInModal,
    showStopBox,
    setShowStopBox,
    stopFromDate,
    setStopFromDate,
    showReopenBox,
    setShowReopenBox,
    reopenFromDate,
    setReopenFromDate,
    loading,
    changeSummary,
    resolvedEffectiveDate,
    toggleDay,
    handleEditStartTimeChange,
    handleSaveModal,
    handleStopClass,
    handleCancelScheduledStop,
    handleReopenClass,
    handleDeleteFromModal,
  };
}
