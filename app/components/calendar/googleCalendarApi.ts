import type { CalendarSyncDiff, ExistingGoogleEvent } from './googleCalendarDiff';

const SYNC_CONCURRENCY = 4;

export function parseGoogleCalendarError(errorText: string): string {
  try {
    const errObj = JSON.parse(errorText);
    if (errObj?.error) {
      const msg = errObj.error.message || '';
      const code = errObj.error.code;
      const firstReason = errObj.error.errors?.[0]?.reason || '';

      if (
        code === 403 &&
        (firstReason === 'accessNotConfigured' ||
          msg.includes('disabled') ||
          msg.includes('not been used'))
      ) {
        return "Google Calendar API chưa được kích hoạt trên Google Cloud Console. Vui lòng truy cập Google Cloud Console -> APIs & Services -> Library, tìm kiếm 'Google Calendar API' và nhấn 'Bật' (Enable) cho dự án của bạn.";
      }
      if (code === 401) {
        return 'Phiên đăng nhập Google đã hết hạn hoặc không hợp lệ. Vui lòng thử đồng bộ lại.';
      }
      if (
        code === 403 &&
        (firstReason === 'forbidden' ||
          msg.includes('access_denied') ||
          msg.includes('Test Users'))
      ) {
        return "Tài khoản của bạn chưa được cấp quyền truy cập. Nếu ứng dụng đang ở chế độ thử nghiệm (Testing), vui lòng thêm email của bạn vào danh sách 'Test Users' trong phần 'OAuth consent screen' của Google Cloud Console.";
      }
      return msg || errorText;
    }
  } catch {
    // Ignore parse error
  }
  return errorText;
}

async function fetchWithRateLimitRetry(
  url: string,
  init: RequestInit,
  attempt = 0
): Promise<Response> {
  const res = await fetch(url, init);
  if ((res.status === 429 || res.status === 403) && attempt < 2) {
    const bodyText = await res.clone().text();
    if (
      res.status === 429 ||
      bodyText.includes('rateLimitExceeded') ||
      bodyText.includes('userRateLimitExceeded')
    ) {
      await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
      return fetchWithRateLimitRetry(url, init, attempt + 1);
    }
  }
  return res;
}

async function runInBatches<T>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  let cursor = 0;
  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      await worker(items[idx]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => next()));
}

export async function listMonthGoogleEvents(
  accessToken: string,
  year: number,
  month: number
): Promise<ExistingGoogleEvent[]> {
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const timeMin = encodeURIComponent(`${year}-${String(month).padStart(2, '0')}-01T00:00:00+07:00`);
  const timeMax = encodeURIComponent(
    `${nextYear}-${String(nextMonth).padStart(2, '0')}-01T00:00:00+07:00`
  );

  const allItems: ExistingGoogleEvent[] = [];
  let pageToken = '';

  do {
    const tokenParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '';
    const listUrl = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${timeMin}&timeMax=${timeMax}&q=${encodeURIComponent(
      '[SPeanut]'
    )}&maxResults=2500${tokenParam}`;

    const listRes = await fetchWithRateLimitRetry(listUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!listRes.ok) {
      const errorText = await listRes.text();
      console.error('Google Calendar API check failed:', errorText);
      throw new Error(parseGoogleCalendarError(errorText));
    }

    const listData = (await listRes.json()) as {
      items?: ExistingGoogleEvent[];
      nextPageToken?: string;
    };
    if (Array.isArray(listData.items)) {
      allItems.push(...listData.items);
    }
    pageToken = listData.nextPageToken || '';
  } while (pageToken);

  return allItems;
}

export interface ExecuteCalendarDiffResult {
  syncedSnapshot: Record<string, { eventId: string; hash: string }>;
  calendarEmail: string | null;
}

export async function executeCalendarDiff(
  accessToken: string,
  diff: CalendarSyncDiff,
  onProgress: (msg: string) => void
): Promise<ExecuteCalendarDiffResult> {
  const totalOps = diff.toDelete.length + diff.toUpdate.length + diff.toCreate.length;
  let doneOps = 0;
  let calendarEmail: string | null = null;
  const bump = (label: string) => {
    doneOps += 1;
    onProgress(`${label} (${doneOps}/${totalOps})...`);
  };

  const syncedSnapshot: Record<string, { eventId: string; hash: string }> = {};
  for (const item of diff.unchanged) {
    syncedSnapshot[item.desired.key] = { eventId: item.eventId, hash: item.desired.hash };
  }

  if (diff.toDelete.length > 0) {
    onProgress(`Đang xóa ${diff.toDelete.length} buổi không còn lịch...`);
    await runInBatches(diff.toDelete, SYNC_CONCURRENCY, async (delItem) => {
      const res = await fetchWithRateLimitRetry(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
          delItem.eventId
        )}`,
        { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!res.ok && res.status !== 404 && res.status !== 410) {
        throw new Error(parseGoogleCalendarError(await res.text()));
      }
      bump('Đang dọn buổi cũ');
    });
  }

  if (diff.toUpdate.length > 0) {
    onProgress(`Đang cập nhật ${diff.toUpdate.length} buổi đã thay đổi...`);
    await runInBatches(diff.toUpdate, SYNC_CONCURRENCY, async (updItem) => {
      const res = await fetchWithRateLimitRetry(
        `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
          updItem.eventId
        )}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(updItem.desired.body),
        }
      );
      if (!res.ok) throw new Error(parseGoogleCalendarError(await res.text()));
      const updated = (await res.json()) as {
        id?: string;
        organizer?: { email?: string };
        creator?: { email?: string };
      };
      if (!calendarEmail) {
        calendarEmail = updated.organizer?.email || updated.creator?.email || null;
      }
      syncedSnapshot[updItem.desired.key] = {
        eventId: updated.id || updItem.eventId,
        hash: updItem.desired.hash,
      };
      bump('Đang cập nhật buổi thay đổi');
    });
  }

  if (diff.toCreate.length > 0) {
    onProgress(`Đang thêm mới ${diff.toCreate.length} buổi...`);
    await runInBatches(diff.toCreate, SYNC_CONCURRENCY, async (createItem) => {
      const res = await fetchWithRateLimitRetry(
        'https://www.googleapis.com/calendar/v3/calendars/primary/events',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(createItem.body),
        }
      );
      if (!res.ok) throw new Error(parseGoogleCalendarError(await res.text()));
      const created = (await res.json()) as {
        id?: string;
        organizer?: { email?: string };
        creator?: { email?: string };
      };
      if (!calendarEmail) {
        calendarEmail = created.organizer?.email || created.creator?.email || null;
      }
      if (created.id) {
        syncedSnapshot[createItem.key] = { eventId: created.id, hash: createItem.hash };
      }
      bump('Đang thêm buổi mới');
    });
  }

  return { syncedSnapshot, calendarEmail };
}
