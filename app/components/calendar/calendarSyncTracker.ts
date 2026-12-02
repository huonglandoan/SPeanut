'use client';

export interface PendingSyncAction {
  id: string;
  label: string;
  dateStr?: string;
  classId?: number;
  timestamp: number;
}

export interface MonthSyncedSnapshot {
  syncedAt: number;
  events: Record<string, { eventId: string; hash: string }>;
}

interface CalendarTrackerStore {
  actions: Array<PendingSyncAction & { scopeKey: string }>;
  snapshots: Record<string, MonthSyncedSnapshot>;
}

const STORAGE_KEY = 'speanut_gcal_tracker_v2';
export const GCAL_DIRTY_EVENT = 'speanut:gcal-dirty';

export function buildSyncMonthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}`;
}

function readStore(): CalendarTrackerStore {
  if (typeof window === 'undefined') return { actions: [], snapshots: {} };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { actions: [], snapshots: {} };
    const parsed = JSON.parse(raw) as Partial<CalendarTrackerStore>;
    return {
      actions: Array.isArray(parsed.actions) ? parsed.actions : [],
      snapshots: parsed.snapshots && typeof parsed.snapshots === 'object' ? parsed.snapshots : {},
    };
  } catch {
    return { actions: [], snapshots: {} };
  }
}

function writeStore(store: CalendarTrackerStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    window.dispatchEvent(new CustomEvent(GCAL_DIRTY_EVENT));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function recordCalendarInteraction(params: {
  dateStr?: string;
  allMonths?: boolean;
  classId?: number;
  label: string;
}): void {
  if (typeof window === 'undefined') return;
  const scopeKey = params.allMonths
    ? 'ALL'
    : params.dateStr && /^\d{4}-\d{2}/.test(params.dateStr)
      ? params.dateStr.slice(0, 7)
      : 'ALL';

  const store = readStore();
  const now = Date.now();
  const nextActions = [
    ...store.actions.filter((a) => now - a.timestamp < 30 * 24 * 60 * 60 * 1000),
    {
      id: `${now}_${Math.random().toString(36).slice(2, 7)}`,
      scopeKey,
      dateStr: params.dateStr,
      classId: params.classId,
      label: params.label,
      timestamp: now,
    },
  ].slice(-200);

  writeStore({ ...store, actions: nextActions });
}

export function getPendingActionsForMonth(
  year: number,
  month: number
): Array<PendingSyncAction & { scopeKey: string }> {
  const monthKey = buildSyncMonthKey(year, month);
  const store = readStore();
  const lastSyncedAt = store.snapshots[monthKey]?.syncedAt ?? 0;

  return store.actions.filter(
    (a) => a.timestamp > lastSyncedAt && (a.scopeKey === monthKey || a.scopeKey === 'ALL')
  );
}

export function getPendingCountForMonth(year: number, month: number): number {
  return getPendingActionsForMonth(year, month).length;
}

export function getSyncedSnapshot(year: number, month: number): MonthSyncedSnapshot | null {
  const store = readStore();
  return store.snapshots[buildSyncMonthKey(year, month)] || null;
}

export function markMonthSynced(
  year: number,
  month: number,
  events: Record<string, { eventId: string; hash: string }>
): void {
  const monthKey = buildSyncMonthKey(year, month);
  const store = readStore();
  const now = Date.now();
  const remainingActions = store.actions.filter((a) => a.scopeKey !== monthKey);

  writeStore({
    actions: remainingActions,
    snapshots: {
      ...store.snapshots,
      [monthKey]: { syncedAt: now, events },
    },
  });
}
