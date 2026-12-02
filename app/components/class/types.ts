import type { GroupedClassDisplay } from '../../services/class/types';

export type EffectivePreset = 'TODAY' | 'START_OF_MONTH' | 'CUSTOM' | 'FROM_START';

export const daysOfWeekLabels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const DAY_DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0]; // T2 -> CN

export function shiftEndTimeKeepingDuration(
  prevStart: string,
  prevEnd: string,
  nextStart: string,
  defaultMinutes = 120
): string {
  if (!nextStart) return prevEnd;
  const toMinutes = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
  };
  const s1 = toMinutes(prevStart);
  const e1 = toMinutes(prevEnd);
  const s2 = toMinutes(nextStart);
  if (s2 === null) return prevEnd;
  const duration = s1 !== null && e1 !== null && e1 > s1 ? e1 - s1 : defaultMinutes;
  const nextEndTotal = Math.min(23 * 60 + 59, s2 + duration);
  const eh = Math.floor(nextEndTotal / 60);
  const em = nextEndTotal % 60;
  return `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`;
}

export interface ClassEditChangeSummary {
  metadataChanged: boolean;
  rateChanged: boolean;
  scheduleChanged: boolean;
  hasScheduleOrRateChange: boolean;
  hasAnyChange: boolean;
}

export function computeEditChangeSummary(
  editingClass: GroupedClassDisplay,
  editName: string,
  editShortName: string,
  editRatePerSession: string,
  editSelectedDays: number[],
  editStartTime: string,
  editEndTime: string,
  editExtraDate: string,
  todayStr: string
): ClassEditChangeSummary {
  const cleanName = editName.trim();
  const cleanShort = editShortName.trim().toUpperCase();
  const metadataChanged =
    cleanName !== editingClass.name || cleanShort !== editingClass.short_name;

  const rateNum = Number(editRatePerSession);
  const rateChanged =
    editRatePerSession !== '' &&
    !Number.isNaN(rateNum) &&
    rateNum !== editingClass.currentRate;

  let scheduleChanged = false;
  if (editingClass.type === 'FIXED') {
    const daysChanged =
      JSON.stringify([...editSelectedDays].sort((a, b) => a - b)) !==
      JSON.stringify([...editingClass.daysOfWeek].sort((a, b) => a - b));
    const timeChanged =
      editStartTime !== (editingClass.startTime || '18:00').slice(0, 5) ||
      editEndTime !== (editingClass.endTime || '19:30').slice(0, 5);
    scheduleChanged = daysChanged || timeChanged;
  } else {
    const timeChanged =
      editStartTime !== (editingClass.startTime || '18:00').slice(0, 5) ||
      editEndTime !== (editingClass.endTime || '19:30').slice(0, 5);
    const dateChanged = editExtraDate !== (editingClass.validFrom || todayStr);
    scheduleChanged = timeChanged || dateChanged;
  }

  const hasScheduleOrRateChange =
    editingClass.type === 'FIXED' && (rateChanged || scheduleChanged);
  const hasAnyChange = metadataChanged || rateChanged || scheduleChanged;

  return {
    metadataChanged,
    rateChanged,
    scheduleChanged,
    hasScheduleOrRateChange,
    hasAnyChange,
  };
}
