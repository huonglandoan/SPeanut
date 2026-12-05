'use client';

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import styles from '../styles/Calendar.module.css';
import { deleteSessionOverride, toggleSessionOff } from '../services/sessions';
import { useAppData } from '../components/AppDataContext';
import { recordCalendarInteraction } from '../components/calendar/calendarSyncTracker';
import { useGoogleCalendarSync } from '../components/calendar/useGoogleCalendarSync';
import CalendarEventPanel from '../components/calendar/CalendarEventPanel';
import {
  buildCalendar,
  computeEventDots,
  computeMonthlyCalendarStats,
  computeSelectedDayEvents,
  dateKey,
  MONTHS,
  WEEKDAYS,
} from '../components/calendar/calendarUtils';

interface CalendarViewProps {
  year: number;
  setYear: React.Dispatch<React.SetStateAction<number>>;
  month: number;
  setMonth: React.Dispatch<React.SetStateAction<number>>;
  selected: number;
  setSelected: React.Dispatch<React.SetStateAction<number>>;
  activeNav?: number;
}

const emptySubscribe = () => () => {};

export default function CalendarView({
  year = new Date().getFullYear(),
  setYear,
  month = new Date().getMonth() + 1,
  setMonth,
  selected = new Date().getDate(),
  setSelected,
  activeNav,
}: CalendarViewProps) {
  const {
    calendarBundle,
    setCalendarBundle,
    calendarLoading: loading,
    calendarError: error,
    refreshCalendar,
    profile,
  } = useAppData();

  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const { syncing, syncProgress, pendingCount, handleGoogleSync } = useGoogleCalendarSync(
    year,
    month,
    calendarBundle,
    profile?.email
  );

  useEffect(() => {
    if (activeNav === 1) {
      refreshCalendar();
    }
  }, [activeNav, refreshCalendar]);

  const toggleCancelSession = async (classId: number, dateStr: string) => {
    const prevOverrides = calendarBundle.overrides;
    const exists = prevOverrides.some(
      (o) => o.class_id === classId && o.session_date === dateStr && o.action === 'OFF'
    );

    const optimistic = exists
      ? prevOverrides.filter(
          (o) => !(o.class_id === classId && o.session_date === dateStr && o.action === 'OFF')
        )
      : [
          ...prevOverrides,
          {
            id: -Date.now(),
            class_id: classId,
            session_date: dateStr,
            action: 'OFF' as const,
            start_time: null,
            end_time: null,
            rate_override: null,
            note: null,
          },
        ];

    setCalendarBundle((prev) => ({ ...prev, overrides: optimistic }));
    try {
      const result = await toggleSessionOff(classId, dateStr);
      recordCalendarInteraction({
        dateStr,
        classId,
        label: result.cancelled ? 'Báo nghỉ buổi dạy' : 'Khôi phục buổi dạy',
      });
      setCalendarBundle((prev) => {
        const cleaned = prev.overrides.filter(
          (o) => !(o.class_id === classId && o.session_date === dateStr && o.action === 'OFF')
        );
        return {
          ...prev,
          overrides: result.cancelled && result.override ? [...cleaned, result.override] : cleaned,
        };
      });
    } catch (err) {
      setCalendarBundle((prev) => ({ ...prev, overrides: prevOverrides }));
      alert(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái nghỉ.');
    }
  };

  const handleDeleteMakeupOverride = async (overrideId: number) => {
    if (!window.confirm('Bạn muốn xóa buổi dạy bù / ngoài lịch này?')) return;
    const prevOverrides = calendarBundle.overrides;
    const removedOverride = prevOverrides.find((o) => o.id === overrideId);
    setCalendarBundle((prev) => ({
      ...prev,
      overrides: prev.overrides.filter((o) => o.id !== overrideId),
    }));
    try {
      await deleteSessionOverride(overrideId);
      recordCalendarInteraction({
        dateStr: removedOverride?.session_date,
        classId: removedOverride?.class_id,
        label: 'Xóa buổi dạy bù',
      });
    } catch (err) {
      setCalendarBundle((prev) => ({ ...prev, overrides: prevOverrides }));
      alert(err instanceof Error ? err.message : 'Không thể xóa buổi dạy bù.');
    }
  };

  const days = useMemo(() => buildCalendar(year, month), [year, month]);
  const eventDots = useMemo(() => computeEventDots(days, calendarBundle), [days, calendarBundle]);
  const selectedDayEvents = useMemo(
    () => computeSelectedDayEvents(year, month, selected, calendarBundle),
    [year, month, selected, calendarBundle]
  );
  const monthlyStats = useMemo(
    () => computeMonthlyCalendarStats(year, month, calendarBundle),
    [year, month, calendarBundle]
  );

  function prevMonth() {
    let targetMonth = month - 1;
    let targetYear = year;
    if (month === 1) {
      targetMonth = 12;
      targetYear = year - 1;
      setYear((y) => y - 1);
    }
    setMonth(targetMonth);
    const maxDays = new Date(targetYear, targetMonth, 0).getDate();
    if (selected > maxDays) setSelected(maxDays);
  }

  function nextMonth() {
    let targetMonth = month + 1;
    let targetYear = year;
    if (month === 12) {
      targetMonth = 1;
      targetYear = year + 1;
      setYear((y) => y + 1);
    }
    setMonth(targetMonth);
    const maxDays = new Date(targetYear, targetMonth, 0).getDate();
    if (selected > maxDays) setSelected(maxDays);
  }

  const portalRoot =
    typeof document !== 'undefined' ? document.getElementById('top-left-portal-root') : null;
  const syncBtnNode =
    !(loading && calendarBundle.classes.length === 0) && !error ? (
      <div className={styles.topLeftSyncContainer}>
        <button
          type="button"
          className={styles.syncBtnTop}
          onClick={handleGoogleSync}
          disabled={syncing}
        >
          <svg viewBox="0 0 24 24" width="14" height="14" style={{ marginRight: '4px' }}>
            <path
              fill="#4285F4"
              d="M19 3h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11z"
            />
          </svg>
          {syncing ? 'Đang đồng bộ...' : 'Đồng bộ Google'}
          {!syncing && pendingCount > 0 && (
            <span className={styles.syncPendingBadge} title={`${pendingCount} thay đổi chưa đồng bộ`}>
              {pendingCount}
            </span>
          )}
        </button>
        {syncing && <span className={styles.syncProgressInline}>{syncProgress}</span>}
      </div>
    ) : null;

  return (
    <div className={styles.calendarLayout}>
      {mounted && activeNav === 1 && portalRoot && syncBtnNode
        ? createPortal(syncBtnNode, portalRoot)
        : null}
      <section className={styles.calendarPanel}>
        <div className={styles.monthHeader}>
          <button className={styles.iconBtn} onClick={prevMonth} aria-label="Previous month">
            <ChevronLeft />
          </button>
          <div className={styles.monthLabel}>
            <p className={styles.monthName}>{MONTHS[month - 1]}</p>
            <p className={styles.monthYear}>{year}</p>
          </div>
          <button className={styles.iconBtn} onClick={nextMonth} aria-label="Next month">
            <ChevronRight />
          </button>
        </div>

        <div className={styles.weekdays}>
          {WEEKDAYS.map((d) => (
            <div key={d} className={styles.weekday}>
              {d}
            </div>
          ))}
        </div>

        <div className={styles.calGrid}>
          {days.map((d, idx) => {
            const key = dateKey(d.year, d.month, d.day);
            const dots = eventDots[key] || [];
            const isSel = d.isCurrentMonth && d.day === selected && d.month === month;
            const numClass = [
              styles.dayNumber,
              isSel ? styles.selected : '',
              !d.isCurrentMonth ? styles.otherDay : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <div
                key={idx}
                className={styles.dayCell}
                onClick={() => {
                  if (!d.isCurrentMonth) {
                    setYear(d.year);
                    setMonth(d.month);
                  }
                  setSelected(d.day);
                }}
                role="button"
                tabIndex={0}
                aria-label={`${d.day} ${MONTHS[d.month - 1]} ${d.year}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    if (!d.isCurrentMonth) {
                      setYear(d.year);
                      setMonth(d.month);
                    }
                    setSelected(d.day);
                  }
                }}
              >
                <span className={numClass}>{d.day}</span>
                <div className={styles.dotsRow}>
                  {dots.slice(0, 3).map((color, i) => (
                    <span key={i} className={styles.dot} style={{ backgroundColor: color }} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        <div className={styles.dragWrap}>
          <div className={styles.dragPill} />
        </div>
      </section>

      <CalendarEventPanel
        loading={loading && calendarBundle.classes.length === 0}
        error={error}
        year={year}
        month={month}
        selected={selected}
        selectedDayEvents={selectedDayEvents}
        monthlyStats={monthlyStats}
        onToggleCancelSession={toggleCancelSession}
        onDeleteMakeupOverride={handleDeleteMakeupOverride}
      />
    </div>
  );
}
