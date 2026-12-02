import { formatDateKey, getEndOfMonthStr, parseDateParts } from './date';
import {
  resolveSessionsInRange,
  type ResolvedSessionOccurrence,
  type ResolvedSessionSource,
} from './sessions';
import type { CalendarBundle, ClassType, ExtraIncomeRecord } from './types';

export * from './date';
export * from './sessions';
export * from './types';

export interface RateTierSummary {
  rate: number;
  sessionsCount: number;
  subtotal: number;
  fromDate: string;
  toDate: string;
}

export interface ClassMonthlySummary {
  classId: number;
  classKey: string;
  className: string;
  shortName: string;
  type: ClassType;
  sessionsCount: number;
  cancelledCount: number;
  makeupCount: number;
  rateTiers: RateTierSummary[];
  totalSalary: number;
  hasRateChange: boolean;
  hasScheduleChange: boolean;
  ratesDisplay: number[];
}

export interface SessionLogEntry {
  date: string;
  classId: number;
  classKey: string;
  className: string;
  shortName: string;
  type: ClassType;
  source: ResolvedSessionSource;
  overrideId?: number;
  startTime: string;
  endTime: string;
  rate: number;
  status: 'TAUGHT' | 'OFF' | 'EXTRA';
  note?: string | null;
}

export interface MonthlyPayrollResult {
  year: number;
  month: number;
  startDate: string;
  endDate: string;
  totalSessions: number;
  cancelledSessionsCount: number;
  makeupSessionsCount: number;
  teachingSalary: number;
  extraIncomeTotal: number;
  totalIncome: number;
  classSummaries: ClassMonthlySummary[];
  sessionLog: SessionLogEntry[];
}

export function sumActiveExtraIncomes(
  extraIncomes: number | ExtraIncomeRecord[] | undefined,
  year?: number,
  month?: number
): number {
  if (typeof extraIncomes === 'number') return Number(extraIncomes) || 0;
  if (!Array.isArray(extraIncomes)) return 0;
  return extraIncomes.reduce((sum, item) => {
    if (item.status === 'REJECTED') return sum;
    if (year !== undefined && item.year !== year) return sum;
    if (month !== undefined && item.month !== month) return sum;
    return sum + (Number(item.amount) || 0);
  }, 0);
}

export function calculatePayrollForRange(params: {
  bundle: CalendarBundle;
  startDate: string;
  endDate: string;
  year?: number;
  month?: number;
  extraIncomes?: number | ExtraIncomeRecord[];
}): MonthlyPayrollResult {
  const { bundle, startDate, endDate, extraIncomes } = params;
  const startParts = parseDateParts(startDate);
  const year = params.year ?? startParts.year;
  const month = params.month ?? startParts.month;

  const occurrences = resolveSessionsInRange(bundle, startDate, endDate);
  const schedulesInRangeByClass = new Map<number, Set<string>>();
  for (const s of bundle.schedules) {
    if (s.valid_from <= endDate && (!s.valid_to || s.valid_to >= startDate)) {
      const set = schedulesInRangeByClass.get(s.class_id) || new Set<string>();
      set.add(`${s.valid_from}_${s.valid_to ?? 'OPEN'}`);
      schedulesInRangeByClass.set(s.class_id, set);
    }
  }

  interface MutableSummary {
    classId: number;
    classKey: string;
    className: string;
    shortName: string;
    type: ClassType;
    sessionsCount: number;
    cancelledCount: number;
    makeupCount: number;
    tiersByRate: Map<number, RateTierSummary>;
    totalSalary: number;
  }

  const classMap = new Map<number, MutableSummary>();
  const ensureSummary = (occ: ResolvedSessionOccurrence): MutableSummary => {
    let existing = classMap.get(occ.classId);
    if (!existing) {
      existing = {
        classId: occ.classId,
        classKey: occ.classKey,
        className: occ.className,
        shortName: occ.shortName,
        type: occ.type,
        sessionsCount: 0,
        cancelledCount: 0,
        makeupCount: 0,
        tiersByRate: new Map<number, RateTierSummary>(),
        totalSalary: 0,
      };
      classMap.set(occ.classId, existing);
    }
    return existing;
  };

  let totalSessions = 0;
  let cancelledSessionsCount = 0;
  let makeupSessionsCount = 0;
  let teachingSalary = 0;
  const sessionLog: SessionLogEntry[] = [];

  for (const occ of occurrences) {
    const summary = ensureSummary(occ);

    if (occ.isCancelled) {
      summary.cancelledCount += 1;
      cancelledSessionsCount += 1;
      sessionLog.push({
        date: occ.date,
        classId: occ.classId,
        classKey: occ.classKey,
        className: occ.className,
        shortName: occ.shortName,
        type: occ.type,
        source: occ.source,
        overrideId: occ.overrideId,
        startTime: occ.startTime,
        endTime: occ.endTime,
        rate: 0,
        status: 'OFF',
        note: occ.note,
      });
      continue;
    }

    summary.sessionsCount += 1;
    summary.totalSalary += occ.rate;
    totalSessions += 1;
    teachingSalary += occ.rate;
    if (occ.isMakeup) {
      summary.makeupCount += 1;
      makeupSessionsCount += 1;
    }

    const tier = summary.tiersByRate.get(occ.rate);
    if (tier) {
      tier.sessionsCount += 1;
      tier.subtotal += occ.rate;
      if (occ.date < tier.fromDate) tier.fromDate = occ.date;
      if (occ.date > tier.toDate) tier.toDate = occ.date;
    } else {
      summary.tiersByRate.set(occ.rate, {
        rate: occ.rate,
        sessionsCount: 1,
        subtotal: occ.rate,
        fromDate: occ.date,
        toDate: occ.date,
      });
    }

    sessionLog.push({
      date: occ.date,
      classId: occ.classId,
      classKey: occ.classKey,
      className: occ.className,
      shortName: occ.shortName,
      type: occ.type,
      source: occ.source,
      overrideId: occ.overrideId,
      startTime: occ.startTime,
      endTime: occ.endTime,
      rate: occ.rate,
      status: occ.isExtra ? 'EXTRA' : 'TAUGHT',
      note: occ.note,
    });
  }

  const classSummaries: ClassMonthlySummary[] = Array.from(classMap.values())
    .map((s) => {
      const rateTiers = Array.from(s.tiersByRate.values()).sort((a, b) =>
        a.fromDate.localeCompare(b.fromDate)
      );
      const schedWindows = schedulesInRangeByClass.get(s.classId);
      return {
        classId: s.classId,
        classKey: s.classKey,
        className: s.className,
        shortName: s.shortName,
        type: s.type,
        sessionsCount: s.sessionsCount,
        cancelledCount: s.cancelledCount,
        makeupCount: s.makeupCount,
        rateTiers,
        totalSalary: s.totalSalary,
        hasRateChange: rateTiers.length > 1,
        hasScheduleChange: (schedWindows?.size || 0) > 1,
        ratesDisplay: rateTiers.map((t) => t.rate),
      };
    })
    .sort((a, b) => a.shortName.localeCompare(b.shortName));

  const extraIncomeTotal = sumActiveExtraIncomes(extraIncomes, params.year, params.month);
  return {
    year,
    month,
    startDate,
    endDate,
    totalSessions,
    cancelledSessionsCount,
    makeupSessionsCount,
    teachingSalary,
    extraIncomeTotal,
    totalIncome: teachingSalary + extraIncomeTotal,
    classSummaries,
    sessionLog,
  };
}

export function calculateMonthlyPayroll(params: {
  bundle: CalendarBundle;
  year: number;
  month: number;
  extraIncomes?: number | ExtraIncomeRecord[];
}): MonthlyPayrollResult {
  const startDate = formatDateKey(params.year, params.month, 1);
  const endDate = getEndOfMonthStr(startDate);
  return calculatePayrollForRange({
    bundle: params.bundle,
    startDate,
    endDate,
    year: params.year,
    month: params.month,
    extraIncomes: params.extraIncomes,
  });
}
