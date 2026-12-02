'use client';
import React from 'react';
import { formatFullVNDate, type ResolvedSessionSource } from '@/lib/payroll';
import { SkeletonCard } from '../Loader';
import styles from './CalendarEventPanel.module.css';

export interface SelectedDayEventItem {
  key: string;
  classId: number;
  dateStr: string;
  source: ResolvedSessionSource;
  overrideId?: number;
  title: string;
  time: string;
  color: string;
  isCancelled: boolean;
  isMakeup: boolean;
}

export interface MonthlyCalendarStats {
  fixedCount: number;
  extraCount: number;
  cancelledCount: number;
  taughtCount: number;
  totalPlannedCount: number;
  totalCount: number;
}

function EventCard({
  ev,
  onClick,
}: {
  ev: SelectedDayEventItem;
  onClick: () => void;
}) {
  const cardClassName = [styles.eventCard, ev.isCancelled ? styles.eventCardCancelled : '']
    .filter(Boolean)
    .join(' ');
  const timeClassName = [styles.cardTime, ev.isCancelled ? styles.cardTimeCancelled : '']
    .filter(Boolean)
    .join(' ');
  const titleClassName = [styles.cardTitle, ev.isCancelled ? styles.cardTitleCancelled : '']
    .filter(Boolean)
    .join(' ');
  const badgeClassName = [
    styles.statusBadge,
    ev.isCancelled ? styles.statusBadgeCancelled : styles.statusBadgeActive,
  ]
    .filter(Boolean)
    .join(' ');

  const tooltip = ev.isMakeup
    ? 'Nhấn để xóa buổi dạy bù này'
    : ev.isCancelled
      ? 'Nhấn để đánh dấu đi dạy lại'
      : 'Nhấn để đánh dấu nghỉ buổi này';

  const badgeText = ev.isMakeup
    ? 'Dạy bù · Nhấn để xóa'
    : ev.isCancelled
      ? 'Nghỉ · Nhấn để khôi phục'
      : 'Nhấn để báo nghỉ';

  return (
    <article
      className={cardClassName}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      title={tooltip}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
        <span className={styles.cardDot} style={{ backgroundColor: ev.color }} />
        <span className={timeClassName}>{ev.time}</span>
      </div>
      <h3 className={titleClassName}>{ev.title}</h3>
      <span className={badgeClassName}>{badgeText}</span>
    </article>
  );
}

interface CalendarEventPanelProps {
  loading: boolean;
  error: string | null;
  year: number;
  month: number;
  selected: number;
  selectedDayEvents: SelectedDayEventItem[];
  monthlyStats: MonthlyCalendarStats;
  onToggleCancelSession: (classId: number, dateStr: string) => void;
  onDeleteMakeupOverride: (overrideId: number) => void;
}

export default function CalendarEventPanel({
  loading,
  error,
  year,
  month,
  selected,
  selectedDayEvents,
  monthlyStats,
  onToggleCancelSession,
  onDeleteMakeupOverride,
}: CalendarEventPanelProps) {
  const selectedDateLabel = formatFullVNDate(
    `${year}-${String(month).padStart(2, '0')}-${String(selected).padStart(2, '0')}`
  );

  return (
    <aside className={styles.eventPanel}>
      <div className={styles.eventList}>
        <div className={styles.dayBanner}>
          <p className={styles.dayBannerTitle}>Ngày {selectedDateLabel}</p>
          {!loading && !error && (
            <span className={styles.dayBannerCount}>{selectedDayEvents.length} buổi</span>
          )}
        </div>

        {loading ? (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        ) : error ? (
          <p className={styles.noEventsText} style={{ color: 'var(--red, #ff4d4f)' }}>
            Có lỗi xảy ra: {error}
          </p>
        ) : selectedDayEvents.length > 0 ? (
          selectedDayEvents.map((ev) => (
            <EventCard
              key={ev.key}
              ev={ev}
              onClick={() => {
                if (ev.isMakeup && ev.overrideId) {
                  onDeleteMakeupOverride(ev.overrideId);
                } else {
                  onToggleCancelSession(ev.classId, ev.dateStr);
                }
              }}
            />
          ))
        ) : (
          <p className={styles.noEventsText}>Không có lớp học nào vào ngày này.</p>
        )}

        {!loading && !error && (
          <div className={styles.statsCard}>
            <div className={styles.statsHeader}>
              <span className={styles.statsTitle}>
                Dạy trong tháng {month}/{year}
              </span>
              <span className={styles.statsTotalCount}>
                {monthlyStats.taughtCount} / {monthlyStats.totalPlannedCount} buổi
              </span>
            </div>

            <div className={styles.progressBarWrapper}>
              {monthlyStats.totalPlannedCount > 0 ? (
                <>
                  {monthlyStats.fixedCount > 0 && (
                    <div
                      className={styles.progressBarSegment}
                      style={{
                        width: `${(monthlyStats.fixedCount / monthlyStats.totalPlannedCount) * 100}%`,
                        backgroundColor: '#00B383',
                      }}
                      title={`Lớp cố định: ${monthlyStats.fixedCount} buổi`}
                    />
                  )}
                  {monthlyStats.extraCount > 0 && (
                    <div
                      className={styles.progressBarSegment}
                      style={{
                        width: `${(monthlyStats.extraCount / monthlyStats.totalPlannedCount) * 100}%`,
                        backgroundColor: '#FFB000',
                      }}
                      title={`Extra / Dạy bù: ${monthlyStats.extraCount} buổi`}
                    />
                  )}
                  {monthlyStats.cancelledCount > 0 && (
                    <div
                      className={styles.progressBarSegment}
                      style={{
                        width: `${(monthlyStats.cancelledCount / monthlyStats.totalPlannedCount) * 100}%`,
                        backgroundColor: '#FF3B30',
                      }}
                      title={`Nghỉ: ${monthlyStats.cancelledCount} buổi`}
                    />
                  )}
                </>
              ) : (
                <div className={styles.progressBarEmpty} />
              )}
            </div>

            <div className={styles.statsLegend}>
              {monthlyStats.fixedCount > 0 && (
                <div className={styles.legendItem}>
                  <span className={styles.legendDot} style={{ backgroundColor: '#00B383' }} />
                  <span className={styles.legendName}>Lớp cố định</span>
                  <span className={styles.legendValue}>{monthlyStats.fixedCount} buổi</span>
                </div>
              )}
              {monthlyStats.extraCount > 0 && (
                <div className={styles.legendItem}>
                  <span className={styles.legendDot} style={{ backgroundColor: '#FFB000' }} />
                  <span className={styles.legendName}>Extra / Dạy bù</span>
                  <span className={styles.legendValue}>{monthlyStats.extraCount} buổi</span>
                </div>
              )}
              {monthlyStats.cancelledCount > 0 && (
                <div className={styles.legendItem}>
                  <span className={styles.legendDot} style={{ backgroundColor: '#FF3B30' }} />
                  <span className={styles.legendName} style={{ color: '#FF3B30' }}>
                    Số buổi nghỉ
                  </span>
                  <span className={styles.legendValue} style={{ color: '#FF3B30' }}>
                    {monthlyStats.cancelledCount} buổi
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
