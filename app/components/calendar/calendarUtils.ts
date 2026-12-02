import {
  formatDateKey,
  getDaysInMonthCount,
  getTodayDateStr,
  resolveSessionsInRange,
  type CalendarBundle,
  type ResolvedSessionOccurrence,
} from '@/lib/payroll';
import type { MonthlyCalendarStats, SelectedDayEventItem } from './CalendarEventPanel';

export interface DayInfo {
  day: number;
  month: number;
  year: number;
  isCurrentMonth: boolean;
}

export const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
export const MONTHS = [
  'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
  'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
];

export function getSessionDotColor(occ: Pick<ResolvedSessionOccurrence, 'isCancelled' | 'type' | 'isMakeup'>): string {
  if (occ.isCancelled) return '#FF3B30';
  if (occ.type === 'EXTRA' || occ.isMakeup) return '#FFB000';
  return '#00B383';
}

export function dateKey(y: number, m: number, d: number): string {
  return formatDateKey(y, m, d);
}

export function buildCalendar(year: number, month: number): DayInfo[] {
  const first = new Date(year, month - 1, 1);
  const daysInMonth = getDaysInMonthCount(year, month);
  const prevLastDay = new Date(year, month - 1, 0).getDate();
  const offset = (first.getDay() + 6) % 7;

  const res: DayInfo[] = [];
  const pm = month === 1 ? 12 : month - 1;
  const py = month === 1 ? year - 1 : year;
  for (let i = offset - 1; i >= 0; --i) {
    res.push({ day: prevLastDay - i, month: pm, year: py, isCurrentMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    res.push({ day: d, month, year, isCurrentMonth: true });
  }
  const nm = month === 12 ? 1 : month + 1;
  const ny = month === 12 ? year + 1 : year;
  let nd = 1;
  const targetLen = res.length > 35 ? 42 : 35;
  while (res.length < targetLen) {
    res.push({ day: nd++, month: nm, year: ny, isCurrentMonth: false });
  }
  return res;
}

export function computeEventDots(
  days: DayInfo[],
  bundle: CalendarBundle
): Record<string, string[]> {
  if (days.length === 0 || bundle.classes.length === 0) return {};
  const first = days[0];
  const last = days[days.length - 1];
  const startDate = dateKey(first.year, first.month, first.day);
  const endDate = dateKey(last.year, last.month, last.day);

  const occurrences = resolveSessionsInRange(bundle, startDate, endDate);
  const dotsMap: Record<string, string[]> = {};
  for (const occ of occurrences) {
    const arr = dotsMap[occ.date] || [];
    arr.push(getSessionDotColor(occ));
    dotsMap[occ.date] = arr;
  }
  return dotsMap;
}

export function computeSelectedDayEvents(
  year: number,
  month: number,
  selected: number,
  bundle: CalendarBundle
): SelectedDayEventItem[] {
  const cellDateStr = dateKey(year, month, selected);
  const occurrences = resolveSessionsInRange(bundle, cellDateStr, cellDateStr);

  return occurrences.map((occ, idx) => {
    const titlePrefix = occ.isCancelled ? '[Nghỉ] ' : occ.isMakeup ? '[Bù] ' : '';

    return {
      key: `${occ.classId}_${occ.date}_${occ.source}_${occ.overrideId ?? idx}`,
      classId: occ.classId,
      dateStr: occ.date,
      source: occ.source,
      overrideId: occ.overrideId,
      title: `${titlePrefix}${occ.className}`,
      time: occ.startTime && occ.endTime ? `${occ.startTime}–${occ.endTime}` : 'Cả ngày',
      color: getSessionDotColor(occ),
      isCancelled: occ.isCancelled,
      isMakeup: occ.isMakeup,
    };
  });
}

export function computeMonthlyCalendarStats(
  year: number,
  month: number,
  bundle: CalendarBundle
): MonthlyCalendarStats {
  const startDate = formatDateKey(year, month, 1);
  const endDate = formatDateKey(year, month, getDaysInMonthCount(year, month));
  const todayStr = getTodayDateStr();
  const occurrences = resolveSessionsInRange(bundle, startDate, endDate);

  let fixedCount = 0;
  let extraCount = 0;
  let cancelledCount = 0;
  const totalPlannedCount = occurrences.length;

  for (const occ of occurrences) {
    if (occ.isCancelled) {
      cancelledCount += 1;
    } else if (occ.date <= todayStr) {
      if (occ.type === 'FIXED' && !occ.isMakeup) {
        fixedCount += 1;
      } else {
        extraCount += 1;
      }
    }
  }

  const taughtCount = fixedCount + extraCount;
  return {
    fixedCount,
    extraCount,
    cancelledCount,
    taughtCount,
    totalPlannedCount,
    totalCount: totalPlannedCount,
  };
}
