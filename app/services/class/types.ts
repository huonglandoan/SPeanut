import {
  formatTimeShort,
  getTodayDateStr,
  resolveRateForDate,
  type ClassRateRecord,
  type ClassRecord,
  type ClassScheduleRecord,
  type ClassType,
} from '@/lib/payroll';

export interface SchedulePeriodItem {
  validFrom: string;
  validTo: string | null;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  scheduleIds: number[];
}

export interface GroupedClassDisplay {
  classId: number;
  name: string;
  short_name: string;
  type: ClassType;
  created_at?: string;
  rates: ClassRateRecord[];
  schedules: ClassScheduleRecord[];
  periods: SchedulePeriodItem[];
  currentRate: number;
  currentPeriod: SchedulePeriodItem | null;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  validFrom: string;
  validTo: string | null;
  earliestValidFrom: string;
  isStopped: boolean;
  isScheduledStop: boolean;
  scheduledStopDate: string | null;
  lastStoppedDate: string | null;
  upcomingStartDate: string | null;
  upcomingPeriod: SchedulePeriodItem | null;
  upcomingRate: ClassRateRecord | null;
}

export interface CreateClassInput {
  name: string;
  shortName: string;
  ratePerSession: number;
  type: ClassType;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  validFrom?: string;
  validTo?: string | null;
}

export interface UpdateClassAllInOneInput {
  classId: number;
  name?: string;
  shortName?: string;
  newRate?: number;
  daysOfWeek?: number[];
  startTime?: string;
  endTime?: string;
  effectiveMode?: 'FROM_START' | 'EFFECTIVE_DATE';
  effectiveDate?: string;
  fromStartDate?: string;
}

export const daysOfWeekLabels = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export function sortDayIndices(indices: number[]): number[] {
  return Array.from(new Set(indices)).sort((a, b) => {
    const orderA = a === 0 ? 7 : a;
    const orderB = b === 0 ? 7 : b;
    return orderA - orderB;
  });
}

export function normalizeTime(t: string | undefined, fallback: string): string {
  const raw = (t || fallback).trim();
  const hhmm = raw.slice(0, 5);
  return hhmm.length === 5 ? `${hhmm}:00` : `${fallback.slice(0, 5)}:00`;
}

export function buildPeriodsFromSchedules(schedules: ClassScheduleRecord[]): SchedulePeriodItem[] {
  const groups = new Map<string, SchedulePeriodItem>();
  for (const s of schedules) {
    const startTime = formatTimeShort(s.start_time) || '18:00';
    const endTime = formatTimeShort(s.end_time) || '19:30';
    const key = `${s.valid_from}_${s.valid_to ?? 'OPEN'}_${startTime}_${endTime}`;
    const existing = groups.get(key);
    if (existing) {
      existing.daysOfWeek.push(s.day_of_week);
      existing.scheduleIds.push(s.id);
    } else {
      groups.set(key, {
        validFrom: s.valid_from,
        validTo: s.valid_to ?? null,
        daysOfWeek: [s.day_of_week],
        startTime,
        endTime,
        scheduleIds: [s.id],
      });
    }
  }
  return Array.from(groups.values())
    .map((g) => ({ ...g, daysOfWeek: sortDayIndices(g.daysOfWeek) }))
    .sort((a, b) => a.validFrom.localeCompare(b.validFrom));
}

export function groupClassesFromV2Records(
  classes: ClassRecord[],
  rates: ClassRateRecord[],
  schedules: ClassScheduleRecord[],
  todayStr: string = getTodayDateStr()
): GroupedClassDisplay[] {
  const ratesByClass = new Map<number, ClassRateRecord[]>();
  for (const r of rates) {
    const list = ratesByClass.get(r.class_id) || [];
    list.push({ ...r, rate_per_session: Number(r.rate_per_session) || 0 });
    ratesByClass.set(r.class_id, list);
  }

  const schedsByClass = new Map<number, ClassScheduleRecord[]>();
  for (const s of schedules) {
    const list = schedsByClass.get(s.class_id) || [];
    list.push(s);
    schedsByClass.set(s.class_id, list);
  }

  const items: GroupedClassDisplay[] = classes.map((cls) => {
    const clsRates = (ratesByClass.get(cls.id) || []).sort((a, b) =>
      a.valid_from.localeCompare(b.valid_from)
    );
    const clsSchedules = (schedsByClass.get(cls.id) || []).sort((a, b) => {
      const dc = a.valid_from.localeCompare(b.valid_from);
      return dc !== 0 ? dc : a.day_of_week - b.day_of_week;
    });
    const periods = buildPeriodsFromSchedules(clsSchedules);
    const latestPeriod = periods[periods.length - 1] ?? null;

    const activePeriod =
      periods.find((p) => p.validFrom <= todayStr && (!p.validTo || p.validTo >= todayStr)) ||
      null;
    const firstFuturePeriod = periods.find((p) => p.validFrom > todayStr) || null;
    const currentPeriod = activePeriod || firstFuturePeriod || latestPeriod;

    const candidateStartDates = [
      ...periods.map((p) => p.validFrom),
      ...clsRates.map((r) => r.valid_from),
    ].filter(Boolean);
    const earliestValidFrom =
      candidateStartDates.length > 0
        ? candidateStartDates.sort()[0]
        : cls.created_at?.slice(0, 10) || todayStr;

    const hasOngoingOrFuture = periods.some((p) => !p.validTo || p.validTo >= todayStr);
    const isStopped = periods.length === 0 || !hasOngoingOrFuture;

    const scheduledStopDate =
      !isStopped && latestPeriod?.validTo && latestPeriod.validTo >= todayStr
        ? latestPeriod.validTo
        : null;
    const isScheduledStop = Boolean(scheduledStopDate);
    const lastStoppedDate = isStopped && latestPeriod?.validTo ? latestPeriod.validTo : null;

    const upcomingStartDate =
      periods.length === 1 && periods[0].validFrom > todayStr ? periods[0].validFrom : null;
    const upcomingPeriod = !upcomingStartDate ? firstFuturePeriod : null;

    const hasStartedRate = clsRates.some((r) => r.valid_from <= todayStr);
    const upcomingRate = hasStartedRate
      ? clsRates.find((r) => r.valid_from > todayStr) || null
      : null;

    const refRateDate = upcomingStartDate || todayStr;
    const currentRate = resolveRateForDate(clsRates, cls.id, refRateDate);

    return {
      classId: cls.id,
      name: cls.name,
      short_name: cls.short_name,
      type: cls.type,
      created_at: cls.created_at,
      rates: clsRates,
      schedules: clsSchedules,
      periods,
      currentRate,
      currentPeriod,
      daysOfWeek: currentPeriod?.daysOfWeek || [],
      startTime: currentPeriod?.startTime || '18:00',
      endTime: currentPeriod?.endTime || '19:30',
      validFrom: currentPeriod?.validFrom || earliestValidFrom,
      validTo: currentPeriod?.validTo ?? null,
      earliestValidFrom,
      isStopped,
      isScheduledStop,
      scheduledStopDate,
      lastStoppedDate,
      upcomingStartDate,
      upcomingPeriod,
      upcomingRate,
    };
  });

  return items.sort((a, b) => {
    if (a.isStopped !== b.isStopped) return a.isStopped ? 1 : -1;
    if (a.type !== b.type) return a.type === 'FIXED' ? -1 : 1;
    return a.short_name.localeCompare(b.short_name);
  });
}
