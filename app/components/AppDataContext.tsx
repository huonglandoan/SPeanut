'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { CalendarBundle, ExtraIncomeRecord } from '@/lib/payroll';
import { fetchExtraIncomes } from '../services/extraIncomes';
import { fetchProfile, type ProfileData } from '../services/profile';
import {
  groupClassesFromV2Records,
  type GroupedClassDisplay,
} from '../services/class/types';

const EMPTY_BUNDLE: CalendarBundle = {
  classes: [],
  rates: [],
  schedules: [],
  overrides: [],
};

interface AppDataContextValue {
  calendarBundle: CalendarBundle;
  setCalendarBundle: React.Dispatch<React.SetStateAction<CalendarBundle>>;
  calendarLoading: boolean;
  calendarError: string | null;
  refreshCalendar: (force?: boolean) => Promise<void>;

  classes: GroupedClassDisplay[];
  classesLoading: boolean;
  classesError: string | null;
  refreshClasses: (force?: boolean) => Promise<void>;

  extraIncomes: ExtraIncomeRecord[];
  extraIncomesLoading: boolean;
  setExtraIncomes: React.Dispatch<React.SetStateAction<ExtraIncomeRecord[]>>;
  refreshExtraIncomes: (force?: boolean) => Promise<void>;

  profile: ProfileData | null;
  profileLoading: boolean;
  setProfile: React.Dispatch<React.SetStateAction<ProfileData | null>>;
  refreshProfile: () => Promise<void>;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [calendarBundle, setCalendarBundle] = useState<CalendarBundle>(EMPTY_BUNDLE);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const calendarLoadedRef = useRef(false);
  const calendarFetchingRef = useRef(false);

  const [extraIncomes, setExtraIncomes] = useState<ExtraIncomeRecord[]>([]);
  const [extraIncomesLoading, setExtraIncomesLoading] = useState(false);
  const extraLoadedRef = useRef(false);
  const extraFetchingRef = useRef(false);

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const profileFetchRef = useRef(false);

  const refreshCalendar = useCallback(async (force = false) => {
    if (!force && calendarLoadedRef.current) return;
    if (calendarFetchingRef.current && !force) return;
    calendarFetchingRef.current = true;
    setCalendarLoading(true);
    try {
      const res = await fetch('/api/calendar', { credentials: 'same-origin' });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Lỗi khi tải dữ liệu lịch dạy.');
      setCalendarBundle({
        classes: Array.isArray(data?.classes) ? data.classes : [],
        rates: Array.isArray(data?.rates) ? data.rates : [],
        schedules: Array.isArray(data?.schedules) ? data.schedules : [],
        overrides: Array.isArray(data?.overrides) ? data.overrides : [],
      });
      calendarLoadedRef.current = true;
      setCalendarError(null);
    } catch (err: unknown) {
      setCalendarError(err instanceof Error ? err.message : 'Không thể tải dữ liệu lớp & lịch.');
    } finally {
      setCalendarLoading(false);
      calendarFetchingRef.current = false;
    }
  }, []);

  const refreshExtraIncomes = useCallback(async (force = false) => {
    if (!force && extraLoadedRef.current) return;
    if (extraFetchingRef.current && !force) return;
    extraFetchingRef.current = true;
    setExtraIncomesLoading(true);
    try {
      const data = await fetchExtraIncomes();
      setExtraIncomes(data);
      extraLoadedRef.current = true;
    } catch (err) {
      console.error('Lỗi tải thu nhập phụ:', err);
    } finally {
      setExtraIncomesLoading(false);
      extraFetchingRef.current = false;
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (profileFetchRef.current) return;
    profileFetchRef.current = true;
    setProfileLoading(true);
    try {
      const data = await fetchProfile();
      setProfile(data);
    } catch (err) {
      console.error('Lỗi khi tải profile:', err);
    } finally {
      setProfileLoading(false);
      profileFetchRef.current = false;
    }
  }, []);

  const classes = useMemo(
    () =>
      groupClassesFromV2Records(
        calendarBundle.classes,
        calendarBundle.rates,
        calendarBundle.schedules
      ),
    [calendarBundle.classes, calendarBundle.rates, calendarBundle.schedules]
  );

  return (
    <AppDataContext.Provider
      value={{
        calendarBundle,
        setCalendarBundle,
        calendarLoading,
        calendarError,
        refreshCalendar,
        classes,
        classesLoading: calendarLoading,
        classesError: calendarError,
        refreshClasses: refreshCalendar,
        extraIncomes,
        extraIncomesLoading,
        setExtraIncomes,
        refreshExtraIncomes,
        profile,
        profileLoading,
        setProfile,
        refreshProfile,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData phải được dùng bên trong <AppDataProvider>');
  return ctx;
}
