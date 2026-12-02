import { addDaysToDateStr, buildClassKey, formatTimeShort, getDayOfWeekFromDateStr, getTodayDateStr } from './date';
import type {
  CalendarBundle,
  ClassRateRecord,
  ClassRecord,
  ClassScheduleRecord,
  ClassType,
  SessionOverrideRecord,
} from './types';

export type ResolvedSessionSource = 'REGULAR' | 'EXTRA_CLASS' | 'MAKEUP_OVERRIDE';

export interface ResolvedSessionOccurrence {
  classId: number;
  classKey: string;
  className: string;
  shortName: string;
  type: ClassType;
  date: string;
  startTime: string;
  endTime: string;
  rate: number;
  source: ResolvedSessionSource;
  isCancelled: boolean;
  isMakeup: boolean;
  isExtra: boolean;
  overrideId?: number;
  scheduleId?: number;
  note?: string | null;
}

export function doesScheduleMatchDate(
  sched: Pick<ClassScheduleRecord, 'day_of_week' | 'valid_from' | 'valid_to'>,
  dateStr: string,
  dayOfWeek?: number
): boolean {
  const dow = dayOfWeek ?? getDayOfWeekFromDateStr(dateStr);
  if (sched.day_of_week !== dow) return false;
  if (sched.valid_from > dateStr) return false;
  if (sched.valid_to && sched.valid_to < dateStr) return false;
  return true;
}

export function resolveRateForDate(
  rates: ClassRateRecord[],
  classId: number,
  dateStr: string
): number {
  const classRates = rates.filter((r) => r.class_id === classId);
  if (classRates.length === 0) return 0;

  const exact = classRates.find(
    (r) => r.valid_from <= dateStr && (!r.valid_to || r.valid_to >= dateStr)
  );
  if (exact) return Number(exact.rate_per_session) || 0;

  const prior = classRates
    .filter((r) => r.valid_from <= dateStr)
    .sort((a, b) => b.valid_from.localeCompare(a.valid_from));
  if (prior.length > 0) return Number(prior[0].rate_per_session) || 0;

  const earliest = [...classRates].sort((a, b) => a.valid_from.localeCompare(b.valid_from));
  return Number(earliest[0].rate_per_session) || 0;
}

export function getActiveOrLatestRateRecord(
  rates: ClassRateRecord[],
  classId: number,
  refDate: string = getTodayDateStr()
): ClassRateRecord | null {
  const classRates = rates
    .filter((r) => r.class_id === classId)
    .sort((a, b) => b.valid_from.localeCompare(a.valid_from));
  if (classRates.length === 0) return null;

  return (
    classRates.find((r) => r.valid_from <= refDate && (!r.valid_to || r.valid_to >= refDate)) ||
    classRates.find((r) => !r.valid_to) ||
    classRates[0]
  );
}

function getFallbackClassTimes(
  schedules: ClassScheduleRecord[],
  classId: number
): { startTime: string; endTime: string } {
  const clsScheds = schedules
    .filter((s) => s.class_id === classId)
    .sort((a, b) => b.valid_from.localeCompare(a.valid_from));
  if (clsScheds.length === 0) return { startTime: '', endTime: '' };
  return {
    startTime: formatTimeShort(clsScheds[0].start_time),
    endTime: formatTimeShort(clsScheds[0].end_time),
  };
}

export function resolveSessionsInRange(
  bundle: CalendarBundle,
  startDate: string,
  endDate: string
): ResolvedSessionOccurrence[] {
  if (!startDate || !endDate || startDate > endDate) return [];

  const classMap = new Map<number, ClassRecord>();
  for (const c of bundle.classes) classMap.set(c.id, c);

  const offLookup = new Map<string, SessionOverrideRecord>();
  const extraOverridesByDate = new Map<string, SessionOverrideRecord[]>();
  for (const o of bundle.overrides) {
    if (o.session_date < startDate || o.session_date > endDate) continue;
    if (o.action === 'OFF') {
      offLookup.set(`${o.class_id}_${o.session_date}`, o);
    } else if (o.action === 'EXTRA') {
      const list = extraOverridesByDate.get(o.session_date) || [];
      list.push(o);
      extraOverridesByDate.set(o.session_date, list);
    }
  }

  const results: ResolvedSessionOccurrence[] = [];
  let cursor = startDate;
  while (cursor <= endDate) {
    const dow = getDayOfWeekFromDateStr(cursor);

    for (const sched of bundle.schedules) {
      if (!doesScheduleMatchDate(sched, cursor, dow)) continue;
      const cls = classMap.get(sched.class_id);
      if (!cls) continue;

      const off = offLookup.get(`${cls.id}_${cursor}`);
      const rate = resolveRateForDate(bundle.rates, cls.id, cursor);
      results.push({
        classId: cls.id,
        classKey: buildClassKey(cls.id),
        className: cls.name,
        shortName: cls.short_name,
        type: cls.type,
        date: cursor,
        startTime: formatTimeShort(sched.start_time),
        endTime: formatTimeShort(sched.end_time),
        rate,
        source: cls.type === 'EXTRA' ? 'EXTRA_CLASS' : 'REGULAR',
        isCancelled: Boolean(off),
        isMakeup: false,
        isExtra: cls.type === 'EXTRA',
        overrideId: off?.id,
        scheduleId: sched.id,
        note: off?.note ?? null,
      });
    }

    const dayExtras = extraOverridesByDate.get(cursor) || [];
    for (const extra of dayExtras) {
      const cls = classMap.get(extra.class_id);
      if (!cls) continue;
      const fallback = getFallbackClassTimes(bundle.schedules, cls.id);
      const rate =
        extra.rate_override !== null && extra.rate_override !== undefined
          ? Number(extra.rate_override) || 0
          : resolveRateForDate(bundle.rates, cls.id, cursor);

      results.push({
        classId: cls.id,
        classKey: buildClassKey(cls.id),
        className: cls.name,
        shortName: cls.short_name,
        type: cls.type,
        date: cursor,
        startTime: formatTimeShort(extra.start_time) || fallback.startTime,
        endTime: formatTimeShort(extra.end_time) || fallback.endTime,
        rate,
        source: 'MAKEUP_OVERRIDE',
        isCancelled: false,
        isMakeup: true,
        isExtra: true,
        overrideId: extra.id,
        note: extra.note ?? null,
      });
    }

    cursor = addDaysToDateStr(cursor, 1);
  }

  return results.sort((a, b) => {
    const dc = a.date.localeCompare(b.date);
    return dc !== 0 ? dc : a.startTime.localeCompare(b.startTime);
  });
}
