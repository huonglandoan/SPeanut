'use client';

import React from 'react';
import { Clock } from 'lucide-react';
import { formatFullVNDate } from '@/lib/payroll';
import type { GroupedClassDisplay } from '../../services/class/types';
import sharedStyles from '../../styles/Class.module.css';
import styles from './ClassModal.module.css';
import type { EffectivePreset } from './types';

interface EffectiveDatePromptProps {
  editingClass: GroupedClassDisplay;
  rateChanged: boolean;
  scheduleChanged: boolean;
  effectivePreset: EffectivePreset;
  onPresetChange: (preset: EffectivePreset) => void;
  customEffectiveDate: string;
  onCustomDateChange: (val: string) => void;
  resolvedEffectiveDate: string;
  todayStr: string;
  startOfMonthStr: string;
  loading: boolean;
}

export default function EffectiveDatePrompt({
  editingClass,
  rateChanged,
  scheduleChanged,
  effectivePreset,
  onPresetChange,
  customEffectiveDate,
  onCustomDateChange,
  resolvedEffectiveDate,
  todayStr,
  startOfMonthStr,
  loading,
}: EffectiveDatePromptProps) {
  const upcomingDate =
    editingClass.upcomingRate && editingClass.upcomingPeriod
      ? editingClass.upcomingRate.valid_from <= editingClass.upcomingPeriod.validFrom
        ? editingClass.upcomingRate.valid_from
        : editingClass.upcomingPeriod.validFrom
      : editingClass.upcomingRate?.valid_from || editingClass.upcomingPeriod?.validFrom || null;

  const hasUpcomingBeforeCutoff =
    Boolean(upcomingDate) &&
    effectivePreset !== 'FROM_START' &&
    resolvedEffectiveDate <= upcomingDate!;

  return (
    <div className={styles.effectivePromptBox}>
      <div className={styles.effectivePromptHeader}>
        <Clock size={15} />
        <span>Áp dụng thay đổi này từ ngày mấy?</span>
      </div>
      <select
        className={sharedStyles.fieldInput}
        value={effectivePreset}
        onChange={(e) => onPresetChange(e.target.value as EffectivePreset)}
        disabled={loading}
      >
        <option value="TODAY">Hôm nay ({formatFullVNDate(todayStr)})</option>
        <option value="START_OF_MONTH">
          Đầu tháng này ({formatFullVNDate(startOfMonthStr)})
        </option>
        <option value="CUSTOM">Chọn ngày cụ thể (quá khứ / tương lai)...</option>
        <option value="FROM_START">Từ đầu (cập nhật lại toàn bộ lớp)</option>
      </select>
      {effectivePreset === 'CUSTOM' && (
        <input
          type="date"
          className={sharedStyles.fieldInput}
          value={customEffectiveDate}
          onChange={(e) => onCustomDateChange(e.target.value)}
          disabled={loading}
        />
      )}
      <p className={styles.effectiveHelperText}>
        {effectivePreset === 'FROM_START' ||
        resolvedEffectiveDate <= editingClass.earliestValidFrom
          ? 'Áp dụng cho toàn bộ lịch sử lớp từ ngày đầu tiên.'
          : `Trước ngày ${formatFullVNDate(resolvedEffectiveDate)} giữ nguyên; từ ${formatFullVNDate(
              resolvedEffectiveDate
            )} trở đi dùng mức mới.`}
      </p>
      {editingClass.isStopped &&
        editingClass.lastStoppedDate &&
        effectivePreset !== 'FROM_START' &&
        resolvedEffectiveDate > editingClass.lastStoppedDate && (
          <p className={styles.effectiveHelperText} style={{ color: '#d97706', fontWeight: 600 }}>
            Lớp đã ngừng sau {formatFullVNDate(editingClass.lastStoppedDate)}. Nếu muốn dạy lại từ ngày{' '}
            {formatFullVNDate(resolvedEffectiveDate)}, bạn hãy dùng nút &quot;Mở lại lớp&quot; bên dưới.
          </p>
        )}
      {hasUpcomingBeforeCutoff && upcomingDate && (
        <p
          className={styles.effectiveHelperText}
          style={{ color: 'var(--primary, #735bf2)', fontWeight: 600 }}
        >
          {rateChanged && scheduleChanged
            ? `Lưu ý: Lớp đang có thay đổi hẹn từ ${formatFullVNDate(upcomingDate)} — cập nhật mới từ ${formatFullVNDate(resolvedEffectiveDate)} sẽ thay thế lịch hẹn tương lai.`
            : `Lưu ý: Các mốc hẹn từ ${formatFullVNDate(upcomingDate)} trở đi cho mục đang sửa sẽ được thay thế.`}
        </p>
      )}
    </div>
  );
}
