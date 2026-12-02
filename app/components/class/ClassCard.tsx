'use client';

import React from 'react';
import { Settings } from 'lucide-react';
import { formatFullVNDate, formatShortVNDate } from '@/lib/payroll';
import { daysOfWeekLabels, type GroupedClassDisplay } from '../../services/class/types';
import styles from './ClassCard.module.css';

interface ClassCardProps {
  cls: GroupedClassDisplay;
  onOpenEdit: (cls: GroupedClassDisplay) => void;
}

export default function ClassCard({ cls, onOpenEdit }: ClassCardProps) {
  const daysText = cls.daysOfWeek.map((d) => daysOfWeekLabels[d]).filter(Boolean).join(', ');
  const scheduleSummary =
    cls.type === 'FIXED'
      ? daysText || 'Chưa có lịch cố định'
      : `Extra · ${daysText || daysOfWeekLabels[0]} · ${formatFullVNDate(cls.validFrom)}`;

  const upcomingDate =
    cls.upcomingRate && cls.upcomingPeriod
      ? cls.upcomingRate.valid_from <= cls.upcomingPeriod.validFrom
        ? cls.upcomingRate.valid_from
        : cls.upcomingPeriod.validFrom
      : cls.upcomingRate?.valid_from || cls.upcomingPeriod?.validFrom || null;

  const upcomingDetail =
    cls.upcomingRate && cls.upcomingPeriod
      ? `${(cls.upcomingRate.rate_per_session / 1000).toLocaleString()}k · Đổi lịch`
      : cls.upcomingRate
        ? `${(cls.upcomingRate.rate_per_session / 1000).toLocaleString()}k`
        : cls.upcomingPeriod
          ? 'Đổi lịch'
          : '';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpenEdit(cls)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenEdit(cls);
        }
      }}
      className={`${styles.classItemCardMini} ${styles.classItemCardClickable} ${
        cls.isStopped ? styles.classItemCardEnded : ''
      }`}
      aria-label={`Quản lý lớp ${cls.name}`}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className={styles.cardTop}>
          <div className={styles.cardLeft}>
            <span
              className={styles.cardDot}
              style={{ backgroundColor: cls.type === 'FIXED' ? '#00B383' : '#FFB000' }}
            />
            <span className={styles.cardTime}>
              {cls.startTime} - {cls.endTime}
            </span>
            {cls.upcomingStartDate && (
              <span className={styles.statusPillUpcoming}>
                Từ {formatShortVNDate(cls.upcomingStartDate)}
              </span>
            )}
            {upcomingDate && (
              <span className={styles.statusPillUpcoming}>
                Từ {formatShortVNDate(upcomingDate)}: {upcomingDetail}
              </span>
            )}
            {cls.isScheduledStop && cls.scheduledStopDate && (
              <span
                className={styles.statusPillEnded}
                style={{ color: '#d97706', background: 'rgba(245, 158, 11, 0.14)' }}
              >
                Ngừng sau {formatShortVNDate(cls.scheduledStopDate)}
              </span>
            )}
            {cls.isStopped && (
              <span className={styles.statusPillEnded}>
                {cls.type === 'EXTRA' ? 'Đã qua' : 'Đã ngừng'}
              </span>
            )}
          </div>
        </div>

        <div className={styles.classMeta}>
          <h3 className={styles.classNameText}>
            {cls.name} <span className={styles.classSubText}>({cls.short_name})</span>
          </h3>
          <p className={styles.classSubText}>{scheduleSummary}</p>
        </div>
      </div>

      <div className={styles.classRightSide}>
        <div className={styles.classRateText}>{cls.currentRate.toLocaleString()}đ</div>
        <button
          type="button"
          title="Cài đặt & Chỉnh sửa lớp"
          aria-label={`Cài đặt lớp ${cls.name}`}
          onClick={(e) => {
            e.stopPropagation();
            onOpenEdit(cls);
          }}
          className={styles.settingsIconBtn}
        >
          <Settings size={16} />
        </button>
      </div>
    </div>
  );
}
