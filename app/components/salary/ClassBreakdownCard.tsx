'use client';

import React from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  formatFullVNDate,
  formatShortVNDate,
  getDayOfWeekFromDateStr,
  type ClassMonthlySummary,
  type SessionLogEntry,
} from '@/lib/payroll';
import { daysOfWeekLabels } from '../class/types';
import styles from './ClassBreakdownCard.module.css';

interface ClassBreakdownCardProps {
  cls: ClassMonthlySummary;
  isExpanded: boolean;
  onToggleExpand: () => void;
  sessionLog: SessionLogEntry[];
}

export default function ClassBreakdownCard({
  cls,
  isExpanded,
  onToggleExpand,
  sessionLog,
}: ClassBreakdownCardProps) {
  const hasMultipleTiers = cls.rateTiers.length > 1;
  const classLogs = isExpanded ? sessionLog.filter((l) => l.classKey === cls.classKey) : [];
  const dotColor = cls.type === 'FIXED' ? '#00B383' : '#FFB000';
  const singleRate = cls.rateTiers[0]?.rate ?? 0;

  return (
    <article
      className={`${styles.summaryCard} ${styles.summaryCardExpandable}`}
      onClick={onToggleExpand}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggleExpand();
        }
      }}
    >
      <div className={styles.summaryCardTop}>
        <div className={styles.cardLeft}>
          <span className={styles.cardDot} style={{ backgroundColor: dotColor }} />
          <div className={styles.cardMeta}>
            <span className={styles.cardName}>
              {cls.className}
              {hasMultipleTiers && (
                <span className={styles.rateChangeBadge}>Đổi giá giữa tháng</span>
              )}
              {!hasMultipleTiers && cls.hasScheduleChange && (
                <span className={styles.rateChangeBadge}>Đổi lịch giữa tháng</span>
              )}
            </span>
            {!hasMultipleTiers && (
              <span className={styles.cardSubText}>
                Đơn giá: {singleRate.toLocaleString()}đ / buổi
              </span>
            )}
          </div>
        </div>
        <div className={styles.cardRight}>
          <span className={styles.cardSalary}>{cls.totalSalary.toLocaleString()}đ</span>
          <p className={styles.cardSessions}>
            <span>{cls.sessionsCount} buổi</span>
            {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </p>
        </div>
      </div>

      {hasMultipleTiers && (
        <div className={styles.rateTierList}>
          {cls.rateTiers.map((tier, idx) => (
            <div key={`${tier.fromDate}_${tier.rate}_${idx}`} className={styles.rateTierRow}>
              <span className={styles.rateTierRange}>
                {formatShortVNDate(tier.fromDate)} – {formatShortVNDate(tier.toDate)}:
              </span>
              <span>
                {tier.sessionsCount} buổi × {tier.rate.toLocaleString()}đ
              </span>
              <span className={styles.rateTierCalc}>= {tier.subtotal.toLocaleString()}đ</span>
            </div>
          ))}
        </div>
      )}

      {isExpanded && classLogs.length > 0 && (
        <div className={styles.classLogDrawer} onClick={(e) => e.stopPropagation()}>
          <p className={styles.classLogDrawerTitle}>
            Chi tiết từng buổi ({classLogs.length} buổi)
          </p>
          <div className={styles.logList}>
            {classLogs.map((log, idx) => {
              const isOff = log.status === 'OFF';
              const dowLabel = daysOfWeekLabels[getDayOfWeekFromDateStr(log.date)] || '';
              const timeStr =
                log.startTime && log.endTime ? `${log.startTime}–${log.endTime}` : 'Cả ngày';
              const extraLabel =
                log.source === 'MAKEUP_OVERRIDE'
                  ? ' · Dạy bù'
                  : log.type === 'EXTRA'
                    ? ' · Extra'
                    : '';

              return (
                <div
                  key={`${log.classKey}_${log.date}_${log.overrideId ?? idx}`}
                  className={`${styles.logItem} ${isOff ? styles.logItemCancelled : ''}`}
                >
                  <div className={styles.logLeft}>
                    <span className={styles.logDate}>
                      {formatFullVNDate(log.date)} · {dowLabel}
                    </span>
                    <span className={styles.logClassName}>
                      {timeStr}
                      {extraLabel}
                    </span>
                  </div>
                  <div className={styles.logRight}>
                    <div className={styles.logDetails}>
                      <span className={styles.logRate}>
                        {isOff ? '0đ' : `${log.rate.toLocaleString()}đ`}
                      </span>
                    </div>
                    <span
                      className={`${styles.statusBadge} ${
                        isOff ? styles.badgeCancelled : styles.badgeActive
                      }`}
                    >
                      {isOff ? 'Nghỉ' : log.source === 'MAKEUP_OVERRIDE' ? 'Dạy bù' : 'Đã dạy'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </article>
  );
}
