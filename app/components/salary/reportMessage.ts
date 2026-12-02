import type { ClassMonthlySummary } from '@/lib/payroll';

function extractGradeGroup(className: string, shortName: string): {
  label: string;
  grade: number | null;
} {
  const raw = (className || shortName || 'Lớp học').trim();

  const explicitGradeMatch = raw.match(/(?:^|\s)l[ớo]p\s*(1[0-2]|[1-9])(?![.\d:-])(?=$|\s|[A-Za-z])/i);
  if (explicitGradeMatch) {
    const grade = Number(explicitGradeMatch[1]);
    return { label: `lớp ${grade}`, grade };
  }

  const subjectGradeMatch = raw.match(/(?:^|\s)(1[0-2]|[2-9])(?![.\d:-])(?=$|\s|[A-Za-z])/);
  if (subjectGradeMatch) {
    const grade = Number(subjectGradeMatch[1]);
    return { label: `lớp ${grade}`, grade };
  }

  return { label: raw, grade: null };
}

export function buildMonthlyReportMessage(
  month: number,
  classSummaries: ClassMonthlySummary[]
): string {
  const groups = new Map<string, { label: string; count: number; grade: number | null }>();

  for (const cls of classSummaries) {
    if (cls.sessionsCount <= 0) continue;
    const { label, grade } = extractGradeGroup(cls.className, cls.shortName);
    const key = label.toLowerCase();
    const existing = groups.get(key);
    if (existing) {
      existing.count += cls.sessionsCount;
    } else {
      groups.set(key, { label, count: cls.sessionsCount, grade });
    }
  }

  const ordered = Array.from(groups.values()).sort((a, b) => {
    if (a.grade !== null && b.grade !== null) return b.grade - a.grade;
    if (a.grade !== null) return -1;
    if (b.grade !== null) return 1;
    return a.label.localeCompare(b.label, 'vi');
  });

  if (ordered.length === 0) return '';
  const parts = ordered.map((g) => `${g.count}b ${g.label}`);
  return `Tháng ${month} em dạy được ${parts.join(', ')} nha chị`;
}
