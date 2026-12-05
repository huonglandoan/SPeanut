import {
  formatDateKey,
  getDaysInMonthCount,
  resolveSessionsInRange,
  type CalendarBundle,
  type ResolvedSessionOccurrence,
} from '../../../lib/payroll';

export interface GoogleCalendarEventBody {
  summary: string;
  description: string;
  colorId: string;
  start: { dateTime: string; timeZone: 'Asia/Ho_Chi_Minh' };
  end: { dateTime: string; timeZone: 'Asia/Ho_Chi_Minh' };
  extendedProperties: {
    private: {
      speanutKey: string;
      speanutHash: string;
      speanutMonth: string;
    };
  };
}

export interface DesiredCalendarEvent {
  key: string;
  hash: string;
  date: string;
  baseTitle: string;
  body: GoogleCalendarEventBody;
}

export interface ExistingGoogleEvent {
  id: string;
  status?: string;
  summary?: string;
  description?: string;
  colorId?: string;
  organizer?: { email?: string };
  creator?: { email?: string };
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
  extendedProperties?: {
    private?: Record<string, string>;
  };
}

export interface CalendarSyncDiff {
  toCreate: DesiredCalendarEvent[];
  toUpdate: Array<{ eventId: string; desired: DesiredCalendarEvent }>;
  toDelete: Array<{ eventId: string; summary?: string }>;
  unchanged: Array<{ eventId: string; desired: DesiredCalendarEvent }>;
}

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function stripStatusPrefix(summary: string): string {
  return summary.replace(/^(?:\[(?:Nghỉ|Bù)\]\s*)+/, '').trim();
}

function toVietnamMinuteStamp(iso?: string): string {
  if (!iso) return '';
  const directMatch = iso.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/);
  if (directMatch && (iso.includes('+07:00') || !/[+-]\d{2}:\d{2}|Z$/i.test(iso))) {
    return directMatch[1];
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return directMatch ? directMatch[1] : iso;
  const vn = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  return vn.toISOString().slice(0, 16);
}

function buildOccurrenceBaseKey(occ: ResolvedSessionOccurrence): string {
  if (occ.source === 'REGULAR') return `reg_${occ.classId}_${occ.date}`;
  if (occ.source === 'EXTRA_CLASS') return `xcls_${occ.classId}_${occ.date}`;
  return `mkup_${occ.classId}_${occ.date}_${occ.overrideId ?? (occ.startTime || '0800')}`;
}

export function buildDesiredCalendarEvents(
  year: number,
  month: number,
  bundle: CalendarBundle
): DesiredCalendarEvent[] {
  const startDate = formatDateKey(year, month, 1);
  const endDate = formatDateKey(year, month, getDaysInMonthCount(year, month));
  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  const occurrences = resolveSessionsInRange(bundle, startDate, endDate);
  const keyCounters = new Map<string, number>();

  return occurrences.map((occ) => {
    const baseKey = buildOccurrenceBaseKey(occ);
    const seen = keyCounters.get(baseKey) || 0;
    keyCounters.set(baseKey, seen + 1);
    const speanutKey = seen === 0 ? baseKey : `${baseKey}_${seen}`;

    const baseTitle = `[Lịch Dạy] ${occ.className}`;
    const summary = occ.isCancelled
      ? `[Nghỉ] ${baseTitle}`
      : occ.isMakeup
        ? `[Bù] ${baseTitle}`
        : baseTitle;
    const typeLabel = occ.isMakeup
      ? 'Dạy bù / Ngoài lịch'
      : occ.type === 'EXTRA'
        ? 'Extra'
        : 'Cố định';
    const statusLabel = occ.isCancelled ? 'Đã nghỉ/hủy' : 'Hoạt động';
    const description = `Lớp dạy: ${occ.className}\nLoại lớp: ${typeLabel}\nThù lao: ${occ.rate.toLocaleString()}đ / buổi\nTrạng thái: ${statusLabel}\n[SPeanut]`;

    let colorId = '10';
    if (occ.isCancelled) colorId = '11';
    else if (occ.isExtra) colorId = '5';

    const startHHMM = occ.startTime || '08:00';
    const endHHMM = occ.endTime || '09:30';
    const startDateTime = `${occ.date}T${startHHMM}:00+07:00`;
    const endDateTime = `${occ.date}T${endHHMM}:00+07:00`;

    const speanutHash = fnv1aHex(
      JSON.stringify([summary, description, colorId, startDateTime, endDateTime])
    );

    return {
      key: speanutKey,
      hash: speanutHash,
      date: occ.date,
      baseTitle,
      body: {
        summary,
        description,
        colorId,
        start: { dateTime: startDateTime, timeZone: 'Asia/Ho_Chi_Minh' },
        end: { dateTime: endDateTime, timeZone: 'Asia/Ho_Chi_Minh' },
        extendedProperties: {
          private: {
            speanutKey,
            speanutHash,
            speanutMonth: monthKey,
          },
        },
      },
    };
  });
}

function isExactMatchWithGoogleEvent(
  existing: ExistingGoogleEvent,
  desired: DesiredCalendarEvent
): boolean {
  const existingStart = toVietnamMinuteStamp(existing.start?.dateTime);
  const existingEnd = toVietnamMinuteStamp(existing.end?.dateTime);
  const desiredStart = desired.body.start.dateTime.slice(0, 16);
  const desiredEnd = desired.body.end.dateTime.slice(0, 16);

  return (
    (existing.summary || '') === desired.body.summary &&
    (existing.description || '') === desired.body.description &&
    (existing.colorId || '10') === desired.body.colorId &&
    existingStart === desiredStart &&
    existingEnd === desiredEnd
  );
}

export function diffGoogleCalendarEvents(
  desiredEvents: DesiredCalendarEvent[],
  existingEvents: ExistingGoogleEvent[]
): CalendarSyncDiff {
  const activeExisting = existingEvents.filter(
    (ev) =>
      ev.status !== 'cancelled' &&
      (Boolean(ev.extendedProperties?.private?.speanutKey) ||
        (ev.description || '').includes('[SPeanut]'))
  );

  const usedExistingIds = new Set<string>();
  const existingByKey = new Map<string, ExistingGoogleEvent[]>();

  for (const ev of activeExisting) {
    const key = ev.extendedProperties?.private?.speanutKey;
    if (!key) continue;
    const list = existingByKey.get(key) || [];
    list.push(ev);
    existingByKey.set(key, list);
  }

  const unchanged: CalendarSyncDiff['unchanged'] = [];
  const toUpdate: CalendarSyncDiff['toUpdate'] = [];
  const unmatchedDesired: DesiredCalendarEvent[] = [];

  for (const desired of desiredEvents) {
    const candidates = existingByKey.get(desired.key);
    const matched = candidates?.find((c) => !usedExistingIds.has(c.id));
    if (matched) {
      usedExistingIds.add(matched.id);
      const existingHash = matched.extendedProperties?.private?.speanutHash;
      if (existingHash === desired.hash && isExactMatchWithGoogleEvent(matched, desired)) {
        unchanged.push({ eventId: matched.id, desired });
      } else {
        toUpdate.push({ eventId: matched.id, desired });
      }
    } else {
      unmatchedDesired.push(desired);
    }
  }

  const remainingLegacy = activeExisting.filter(
    (ev) => !usedExistingIds.has(ev.id) && !ev.extendedProperties?.private?.speanutKey
  );
  const toCreate: DesiredCalendarEvent[] = [];

  for (const desired of unmatchedDesired) {
    const desiredStartMin = desired.body.start.dateTime.slice(0, 16);
    const desiredEndMin = desired.body.end.dateTime.slice(0, 16);

    const exactLegacyIdx = remainingLegacy.findIndex((ev) =>
      isExactMatchWithGoogleEvent(ev, desired)
    );
    if (exactLegacyIdx !== -1) {
      const [legacyEv] = remainingLegacy.splice(exactLegacyIdx, 1);
      usedExistingIds.add(legacyEv.id);
      unchanged.push({ eventId: legacyEv.id, desired });
      continue;
    }

    const sameSessionIdx = remainingLegacy.findIndex((ev) => {
      const evDate = toVietnamMinuteStamp(ev.start?.dateTime).slice(0, 10);
      const evBaseTitle = stripStatusPrefix(ev.summary || '');
      const evStartMin = toVietnamMinuteStamp(ev.start?.dateTime);
      const evEndMin = toVietnamMinuteStamp(ev.end?.dateTime);
      return (
        evDate === desired.date &&
        (evBaseTitle === desired.baseTitle ||
          (evStartMin === desiredStartMin && evEndMin === desiredEndMin))
      );
    });

    if (sameSessionIdx !== -1) {
      const [legacyEv] = remainingLegacy.splice(sameSessionIdx, 1);
      usedExistingIds.add(legacyEv.id);
      toUpdate.push({ eventId: legacyEv.id, desired });
    } else {
      toCreate.push(desired);
    }
  }

  const toDelete = activeExisting
    .filter((ev) => !usedExistingIds.has(ev.id))
    .map((ev) => ({ eventId: ev.id, summary: ev.summary }));

  return { toCreate, toUpdate, toDelete, unchanged };
}
