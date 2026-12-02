import {
  calculateMonthlyPayroll,
  getActiveOrLatestRateRecord,
  getTodayDateStr,
} from '@/lib/payroll';
import type {
  AdminClass,
  AdminExtraIncome,
  AdminOverride,
  AdminRate,
  AdminSchedule,
  AdminUser,
  TypicalClassGroup,
  UserMonthlySalarySummary,
} from './types';

export function groupTypicalClasses(
  classes: AdminClass[],
  classRates: AdminRate[],
  schedules: AdminSchedule[],
  hiddenClassKeys: string[],
  hiddenUserIds: string[]
): TypicalClassGroup[] {
  const todayStr = getTodayDateStr();
  const classSchedulesMap: Record<
    number,
    { typicalScheds: AdminSchedule[]; signature: string }
  > = {};

  classes.forEach((c) => {
    const classScheds = schedules.filter((s) => s.class_id === c.id);
    const activeOnes = classScheds.filter(
      (s) => s.valid_from <= todayStr && (!s.valid_to || s.valid_to >= todayStr)
    );
    const sourceScheds = activeOnes.length > 0 ? activeOnes : classScheds;

    const uniqueSchedsMap: Record<string, AdminSchedule> = {};
    sourceScheds.forEach((s) => {
      const schedKey = `${s.day_of_week}_${s.start_time.slice(0, 5)}_${s.end_time.slice(0, 5)}`;
      if (!uniqueSchedsMap[schedKey]) {
        uniqueSchedsMap[schedKey] = { ...s, key: schedKey };
      }
    });

    const sortedScheds = Object.values(uniqueSchedsMap).sort((a, b) => {
      const valA = a.day_of_week === 0 ? 7 : a.day_of_week;
      const valB = b.day_of_week === 0 ? 7 : b.day_of_week;
      return valA - valB;
    });

    const signature = sortedScheds
      .map((s) => `${s.day_of_week}_${s.start_time.slice(0, 5)}_${s.end_time.slice(0, 5)}`)
      .join('|');

    classSchedulesMap[c.id] = { typicalScheds: sortedScheds, signature };
  });

  const groupedMap: Record<
    string,
    { cls: AdminClass; rate: number; teacherIds: string[]; typicalSchedules: AdminSchedule[] }
  > = {};

  classes
    .filter((cls) => cls.type !== 'EXTRA')
    .forEach((cls) => {
      const classCode = (cls.short_name || '').trim().toUpperCase() || cls.name.trim();
      const { typicalScheds, signature } = classSchedulesMap[cls.id] || {
        typicalScheds: [],
        signature: '',
      };
      const rateRec = getActiveOrLatestRateRecord(classRates, cls.id, todayStr);
      const rate = Number(rateRec?.rate_per_session || 0);
      const groupKey = `${classCode}#${signature}`;

      if (!groupedMap[groupKey]) {
        groupedMap[groupKey] = {
          cls,
          rate,
          teacherIds: [cls.user_id],
          typicalSchedules: typicalScheds,
        };
      } else {
        if (cls.id > groupedMap[groupKey].cls.id) {
          groupedMap[groupKey].cls = cls;
          groupedMap[groupKey].rate = rate;
        }
        if (!groupedMap[groupKey].teacherIds.includes(cls.user_id)) {
          groupedMap[groupKey].teacherIds.push(cls.user_id);
        }
      }
    });

  return Object.values(groupedMap)
    .map((item) => {
      const classKey = `${item.cls.user_id}_${
        (item.cls.short_name || '').trim().toUpperCase() || item.cls.name.trim()
      }`;
      return {
        ...item.cls,
        classKey,
        rate_per_session: item.rate,
        teacherIds: item.teacherIds,
        typicalSchedules: item.typicalSchedules,
      };
    })
    .filter((c) => !hiddenClassKeys.includes(c.classKey) && !hiddenUserIds.includes(c.user_id))
    .sort((a, b) => b.id - a.id);
}

export function computeUserSalariesMap(
  visibleUsers: AdminUser[],
  year: number,
  month: number,
  classes: AdminClass[],
  classRates: AdminRate[],
  schedules: AdminSchedule[],
  overrides: AdminOverride[],
  extraIncomes: AdminExtraIncome[]
): Record<string, UserMonthlySalarySummary> {
  const map: Record<string, UserMonthlySalarySummary> = {};

  visibleUsers.forEach((u) => {
    const uClasses = classes.filter((c) => c.user_id === u.id);
    const uClassIds = new Set(uClasses.map((c) => c.id));
    const uRates = classRates.filter((r) => uClassIds.has(r.class_id));
    const uScheds = schedules.filter((s) => uClassIds.has(s.class_id));
    const uOverrides = overrides.filter((o) => uClassIds.has(o.class_id) || o.user_id === u.id);
    const uExtras = extraIncomes.filter(
      (e) => e.user_id === u.id && e.year === year && e.month === month
    );

    const payroll = calculateMonthlyPayroll({
      bundle: {
        classes: uClasses,
        rates: uRates,
        schedules: uScheds,
        overrides: uOverrides,
      },
      year,
      month,
      extraIncomes: uExtras,
    });

    const fixedClassesCount = uClasses.filter((c) => c.type === 'FIXED').length;
    map[u.id] = {
      totalSalary: payroll.teachingSalary,
      totalExtra: payroll.extraIncomeTotal,
      totalEarnings: payroll.totalIncome,
      totalActive: payroll.totalSessions,
      classesCount: fixedClassesCount,
    };
  });

  return map;
}

function removeAccents(str: string): string {
  if (!str) return '';
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function exportAllPayrollsCsv(
  year: number,
  month: number,
  visibleUsers: AdminUser[],
  userSalaries: Record<string, UserMonthlySalarySummary>
): void {
  const headers = [
    'Ho ten',
    'Buoi day',
    'Luong',
    'Them',
    'Tong nhan',
    'Ngan hang',
    'STK',
    'Chu tai khoan',
  ];

  const rows = visibleUsers.map((u) => {
    const stats = userSalaries[u.id] || {
      totalSalary: 0,
      totalExtra: 0,
      totalEarnings: 0,
      totalActive: 0,
    };
    return [
      `"${removeAccents(u.full_name || 'Chua dat ten').replace(/"/g, '""')}"`,
      stats.totalActive,
      stats.totalSalary,
      stats.totalExtra,
      stats.totalEarnings,
      `"${removeAccents(u.bank_brand || '').toUpperCase()}"`,
      `"${u.bank_number || ''}"`,
      `"${removeAccents(u.bank_owner || '').toUpperCase()}"`,
    ];
  });

  const csvContent = ['sep=,', headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `Bang_luong_tong_hop_thang_${month}_${year}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
