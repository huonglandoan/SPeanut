// app/components/calendar/useGoogleCalendarSync.ts
'use client';
import { useEffect, useState } from 'react';
import type { CalendarBundle } from '@/lib/payroll';
import {
  GCAL_DIRTY_EVENT,
  getPendingCountForMonth,
  markMonthSynced,
} from './calendarSyncTracker';
import { buildDesiredCalendarEvents, diffGoogleCalendarEvents } from './googleCalendarDiff';
import { executeCalendarDiff, listMonthGoogleEvents } from './googleCalendarApi';

interface GoogleTokenClient {
  requestAccessToken: (opts: { prompt: string; hint?: string }) => void;
}

interface GoogleTokenResponse {
  error?: string;
  access_token?: string;
  expires_in?: number;
  scope?: string;
}

interface GoogleOAuthApi {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    hint?: string;
    callback: (response: GoogleTokenResponse) => void | Promise<void>;
    error_callback: (err: { type?: string; message?: string }) => void;
  }) => GoogleTokenClient;
  hasGrantedAllScopes?: (tokenResponse: GoogleTokenResponse, firstScope: string) => boolean;
}

interface GoogleWindow extends Window {
  google?: {
    accounts?: {
      oauth2?: GoogleOAuthApi;
    };
  };
}

const GCAL_TOKEN_STORAGE_KEY = 'speanut_gcal_token_v1';
const GCAL_SCOPE = 'https://www.googleapis.com/auth/calendar.events';
const TOKEN_EXPIRY_BUFFER_MS = 60_000;

interface CachedGcalToken {
  accessToken: string;
  expiresAt: number;
  email: string;
}

function normalizeEmail(email?: string): string {
  return (email || '').trim().toLowerCase();
}

function readCachedGcalToken(expectedEmail?: string): string | null {
  if (typeof window === 'undefined') return null;
  const targetEmail = normalizeEmail(expectedEmail);
  if (!targetEmail) return null;
  try {
    const raw = window.sessionStorage.getItem(GCAL_TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedGcalToken>;
    if (
      typeof parsed.accessToken === 'string' &&
      parsed.accessToken &&
      typeof parsed.email === 'string' &&
      normalizeEmail(parsed.email) === targetEmail &&
      typeof parsed.expiresAt === 'number' &&
      parsed.expiresAt - TOKEN_EXPIRY_BUFFER_MS > Date.now()
    ) {
      return parsed.accessToken;
    }
    window.sessionStorage.removeItem(GCAL_TOKEN_STORAGE_KEY);
    return null;
  } catch {
    return null;
  }
}

function writeCachedGcalToken(accessToken: string, email?: string, expiresInSec?: number): void {
  if (typeof window === 'undefined') return;
  const targetEmail = normalizeEmail(email);
  if (!targetEmail) return;
  try {
    const ttlMs =
      typeof expiresInSec === 'number' && Number.isFinite(expiresInSec) && expiresInSec > 60
        ? expiresInSec * 1000
        : 3600 * 1000;
    const payload: CachedGcalToken = {
      accessToken,
      expiresAt: Date.now() + ttlMs,
      email: targetEmail,
    };
    window.sessionStorage.setItem(GCAL_TOKEN_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Bỏ qua nếu trình duyệt chặn sessionStorage
  }
}

function clearCachedGcalToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(GCAL_TOKEN_STORAGE_KEY);
  } catch {
    // Bỏ qua nếu sessionStorage không khả dụng
  }
}

function isGoogleAuthError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    msg.includes('401') ||
    msg.includes('403') ||
    lower.includes('invalid credentials') ||
    lower.includes('unauthorized') ||
    lower.includes('insufficient')
  );
}

export function useGoogleCalendarSync(
  year: number,
  month: number,
  bundle: CalendarBundle,
  userEmail?: string
) {
  const [syncing, setSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState('');
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const refreshPending = () => setPendingCount(getPendingCountForMonth(year, month));
    refreshPending();
    window.addEventListener(GCAL_DIRTY_EVENT, refreshPending);
    window.addEventListener('storage', refreshPending);
    return () => {
      window.removeEventListener(GCAL_DIRTY_EVENT, refreshPending);
      window.removeEventListener('storage', refreshPending);
    };
  }, [year, month]);

  useEffect(() => {
    const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
    if (existing) return;
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    document.body.appendChild(script);
  }, []);

  const startCalendarSync = async (
    accessToken: string,
    retryOnAuthError = true
  ): Promise<'ok' | 'auth_expired' | 'failed'> => {
    setSyncProgress('Đang tải dữ liệu lịch dạy mới nhất...');
    let freshBundle: CalendarBundle = bundle;
    try {
      const calRes = await fetch('/api/calendar', { credentials: 'same-origin', cache: 'no-store' });
      if (calRes.ok) {
        freshBundle = (await calRes.json()) as CalendarBundle;
      }
    } catch (e) {
      console.warn('Không thể fetch schedules mới, dùng cache:', e);
    }

    setSyncProgress('Đang đối chiếu thay đổi với Google Calendar...');
    const desiredEvents = buildDesiredCalendarEvents(year, month, freshBundle);

    try {
      const existingEvents = await listMonthGoogleEvents(accessToken, year, month);
      const diff = diffGoogleCalendarEvents(desiredEvents, existingEvents);
      const totalOps = diff.toDelete.length + diff.toUpdate.length + diff.toCreate.length;

      if (desiredEvents.length === 0 && totalOps === 0) {
        markMonthSynced(year, month, {});
        setSyncing(false);
        alert('Tháng này không có buổi dạy học nào cần đồng bộ.');
        return 'ok';
      }

      const existingCalendarEmail =
        existingEvents.find((ev) => ev.organizer?.email || ev.creator?.email)?.organizer?.email ||
        existingEvents.find((ev) => ev.creator?.email)?.creator?.email ||
        null;

      if (totalOps === 0) {
        const snapshot: Record<string, { eventId: string; hash: string }> = {};
        for (const item of diff.unchanged) {
          snapshot[item.desired.key] = { eventId: item.eventId, hash: item.desired.hash };
        }
        markMonthSynced(year, month, snapshot);
        setSyncing(false);
        const targetLabel = existingCalendarEmail ? ` (${existingCalendarEmail})` : '';
        alert(
          `Lịch tháng ${month}/${year} đã khớp sẵn với Google Calendar${targetLabel} (${diff.unchanged.length} buổi không đổi).`
        );
        return 'ok';
      }

      const { syncedSnapshot, calendarEmail } = await executeCalendarDiff(
        accessToken,
        diff,
        setSyncProgress
      );
      markMonthSynced(year, month, syncedSnapshot);
      setSyncing(false);
      const syncedAccount = calendarEmail || existingCalendarEmail;
      const accountSuffix = syncedAccount ? `\nTài khoản Calendar: ${syncedAccount}` : '';
      alert(
        `Đồng bộ thông minh tháng ${month}/${year} hoàn tất: thêm ${diff.toCreate.length}, cập nhật ${diff.toUpdate.length}, xóa ${diff.toDelete.length} (giữ nguyên ${diff.unchanged.length} buổi không đổi)!${accountSuffix}`
      );
      return 'ok';
    } catch (err: unknown) {
      if (isGoogleAuthError(err)) {
        clearCachedGcalToken();
        if (retryOnAuthError) {
          setSyncing(false);
          return 'auth_expired';
        }
      }
      console.error(err);
      setSyncing(false);
      const msg = err instanceof Error ? err.message : String(err);
      alert('Lỗi khi đồng bộ Google Calendar: ' + msg);
      return 'failed';
    }
  };

  const handleGoogleSync = async () => {
    const cachedToken = readCachedGcalToken(userEmail);
    if (cachedToken) {
      setSyncing(true);
      setSyncProgress('Đang tự động đồng bộ thay đổi...');
      const syncStatus = await startCalendarSync(cachedToken, true);
      if (syncStatus !== 'auth_expired') {
        return;
      }
    }

    const clientId =
      (typeof window !== 'undefined' && localStorage.getItem('speanut_config_google_client_id')) ||
      process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
      '490251554328-71bb9ku77s4vp5eg58mk1t4m72ocpfn2.apps.googleusercontent.com';
    if (!clientId) {
      alert(
        'Lỗi: Chưa cấu hình Google Client ID! Vui lòng truy cập trang /deploy để thiết lập thông số.'
      );
      return;
    }

    const gw = window as GoogleWindow;
    if (!gw.google?.accounts?.oauth2) {
      alert('Đang tải thư viện Google, vui lòng thử lại sau vài giây...');
      return;
    }

    setSyncing(true);
    setSyncProgress('Đang kết nối Google Calendar...');

    try {
      const oauth2Api = gw.google.accounts.oauth2;
      const client = oauth2Api.initTokenClient({
        client_id: clientId,
        scope: GCAL_SCOPE,
        ...(userEmail ? { hint: userEmail } : {}),
        callback: async (response) => {
          if (response.error) {
            setSyncing(false);
            alert('Lỗi xác thực Google: ' + response.error);
            return;
          }
          const hasCalendarScope = oauth2Api.hasGrantedAllScopes
            ? oauth2Api.hasGrantedAllScopes(response, GCAL_SCOPE)
            : !response.scope || response.scope.includes(GCAL_SCOPE);
          if (!hasCalendarScope) {
            clearCachedGcalToken();
            setSyncing(false);
            alert(
              'Bạn chưa tích chọn quyền truy cập Google Calendar trong cửa sổ Google. Vui lòng bấm đồng bộ lại và tích chọn cấp quyền lịch.'
            );
            return;
          }
          if (response.access_token) {
            writeCachedGcalToken(response.access_token, userEmail, response.expires_in);
            await startCalendarSync(response.access_token, false);
          } else {
            setSyncing(false);
          }
        },
        error_callback: (err) => {
          console.error('GIS OAuth error:', err);
          setSyncing(false);
          const type = err?.type || '';
          const message = err?.message || '';
          if (
            type === 'popup_closed_by_user' ||
            message.includes('closed') ||
            type.includes('close')
          ) {
            alert(
              'Cửa sổ cấp quyền Google Calendar đã bị đóng. Vui lòng bấm đồng bộ lại và xác nhận quyền truy cập lịch.'
            );
          } else if (type === 'popup_blocked_by_browser') {
            alert(
              'Trình duyệt của bạn đã chặn cửa sổ popup Google. Vui lòng cho phép hiện popup và thử lại.'
            );
          } else {
            alert('Lỗi cấp quyền Google Calendar: ' + (message || type || JSON.stringify(err)));
          }
        },
      });

      client.requestAccessToken({
        prompt: 'select_account',
        ...(userEmail ? { hint: userEmail } : {}),
      });
    } catch (err) {
      console.error(err);
      setSyncing(false);
      alert('Lỗi bắt đầu xác thực Google Calendar.');
    }
  };

  return { syncing, syncProgress, pendingCount, handleGoogleSync };
}
