export function getTodayDateStr(now: Date = new Date()): string {
  const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const y = vnTime.getUTCFullYear();
  const m = String(vnTime.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vnTime.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function parseDateParts(dateStr: string): { year: number; month: number; day: number } {
  const [y, m, d] = dateStr.slice(0, 10).split('-').map(Number);
  return {
    year: Number.isFinite(y) ? y : 2026,
    month: Number.isFinite(m) ? m : 1,
    day: Number.isFinite(d) ? d : 1,
  };
}

export function getDayOfWeekFromDateStr(dateStr: string): number {
  const { year, month, day } = parseDateParts(dateStr);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function addDaysToDateStr(dateStr: string, deltaDays: number): string {
  const { year, month, day } = parseDateParts(dateStr);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatDateKey(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function getDaysInMonthCount(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function getStartOfMonthStr(dateStr: string): string {
  const { year, month } = parseDateParts(dateStr);
  return formatDateKey(year, month, 1);
}

export function getEndOfMonthStr(dateStr: string): string {
  const { year, month } = parseDateParts(dateStr);
  return formatDateKey(year, month, getDaysInMonthCount(year, month));
}

export function formatShortVNDate(dateStr: string): string {
  if (!dateStr) return '';
  const [, m, d] = dateStr.slice(0, 10).split('-');
  return m && d ? `${d}/${m}` : dateStr;
}

export function formatFullVNDate(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : dateStr;
}

export function formatTimeShort(t?: string | null): string {
  return t ? t.slice(0, 5) : '';
}

export function buildClassKey(classId: number): string {
  return `cls_${classId}`;
}
