'use client';

import React, { useEffect, useRef } from 'react';
import {
  ChevronDown,
  ChevronUp,
  History,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { formatFullVNDate } from '@/lib/payroll';
import { daysOfWeekLabels, type GroupedClassDisplay } from '../../services/class/types';
import sharedStyles from '../../styles/Class.module.css';
import styles from './ClassModal.module.css';

interface ClassHistorySectionProps {
  editingClass: GroupedClassDisplay;
  loading: boolean;
  showHistory: boolean;
  onToggleHistory: () => void;
  showStopBox: boolean;
  onToggleStopBox: () => void;
  stopFromDate: string;
  onStopDateChange: (val: string) => void;
  onStopClass: () => void;
  showReopenBox: boolean;
  onToggleReopenBox: () => void;
  reopenFromDate: string;
  onReopenDateChange: (val: string) => void;
  onReopenClass: () => void;
  onCancelScheduledStop: () => void;
  onDeleteClass: () => void;
}

export default function ClassHistorySection({
  editingClass,
  loading,
  showHistory,
  onToggleHistory,
  showStopBox,
  onToggleStopBox,
  stopFromDate,
  onStopDateChange,
  onStopClass,
  showReopenBox,
  onToggleReopenBox,
  reopenFromDate,
  onReopenDateChange,
  onReopenClass,
  onCancelScheduledStop,
  onDeleteClass,
}: ClassHistorySectionProps) {
  const hasHistory = editingClass.rates.length > 1 || editingClass.periods.length > 1;
  const totalMilestones = editingClass.rates.length + editingClass.periods.length;
  const stopBoxRef = useRef<HTMLDivElement>(null);
  const reopenBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (showStopBox) {
      stopBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [showStopBox]);

  useEffect(() => {
    if (showReopenBox) {
      reopenBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [showReopenBox]);

  return (
    <>
      {hasHistory && (
        <div className={styles.modalHistoryWrap}>
          <button type="button" className={styles.historyToggleBtn} onClick={onToggleHistory}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <History size={14} />
              Lịch sử thay đổi ({totalMilestones} mốc)
            </span>
            {showHistory ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {showHistory && (
            <div className={styles.historyList}>
              {editingClass.rates.length > 1 &&
                editingClass.rates.map((r) => (
                  <div key={`rate_${r.id}`} className={styles.historyItem}>
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--text-title)' }}>
                        Đơn giá: {formatFullVNDate(r.valid_from)} &rarr;{' '}
                        {r.valid_to ? formatFullVNDate(r.valid_to) : 'Hiện tại'}
                      </div>
                    </div>
                    <strong style={{ color: 'var(--primary, #735bf2)' }}>
                      {r.rate_per_session.toLocaleString()}đ
                    </strong>
                  </div>
                ))}

              {editingClass.periods.length > 1 &&
                editingClass.periods.map((p, idx) => (
                  <div key={`period_${p.validFrom}_${idx}`} className={styles.historyItem}>
                    <div>
                      <div style={{ fontWeight: 700, color: 'var(--text-title)' }}>
                        Lịch học: {formatFullVNDate(p.validFrom)} &rarr;{' '}
                        {p.validTo ? formatFullVNDate(p.validTo) : 'Hiện tại'}
                      </div>
                      <div>
                        {p.daysOfWeek.map((d) => daysOfWeekLabels[d]).join(', ')} · {p.startTime}–
                        {p.endTime}
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      <div className={styles.modalDangerFooter}>
        <div className={styles.modalDangerActions}>
          {editingClass.type === 'FIXED' &&
            (editingClass.isStopped ? (
              <button
                type="button"
                className={styles.ghostStopBtn}
                onClick={onToggleReopenBox}
                disabled={loading}
              >
                <PlayCircle size={14} />
                Mở lại lớp...
              </button>
            ) : editingClass.isScheduledStop ? (
              <button
                type="button"
                className={styles.ghostStopBtn}
                onClick={onCancelScheduledStop}
                disabled={loading}
              >
                <RotateCcw size={14} />
                Hủy lịch ngừng ({formatFullVNDate(editingClass.scheduledStopDate || '')})
              </button>
            ) : (
              <button
                type="button"
                className={styles.ghostStopBtn}
                onClick={onToggleStopBox}
                disabled={loading}
              >
                <PauseCircle size={14} />
                Ngừng lớp...
              </button>
            ))}

          <button
            type="button"
            className={styles.ghostDeleteBtn}
            onClick={onDeleteClass}
            disabled={loading}
          >
            <Trash2 size={14} />
            Xóa lớp
          </button>
        </div>

        {showStopBox && (
          <div ref={stopBoxRef} className={styles.stopBox}>
            <label className={sharedStyles.fieldLabel} style={{ paddingLeft: 0 }}>
              Dạy hết ngày nào rồi ngừng? (Lịch sử trước đó được giữ nguyên):
            </label>
            <div className={styles.stopBoxControls}>
              <input
                type="date"
                className={`${sharedStyles.fieldInput} ${styles.stopDateInput}`}
                value={stopFromDate}
                onChange={(e) => onStopDateChange(e.target.value)}
                disabled={loading}
              />
              <button
                type="button"
                onClick={onStopClass}
                disabled={loading || !stopFromDate}
                className={`${styles.modalSaveBtn} ${styles.stopConfirmBtn}`}
              >
                {loading ? 'Đang xử lý...' : 'Xác nhận ngừng'}
              </button>
            </div>
          </div>
        )}

        {showReopenBox && (
          <div ref={reopenBoxRef} className={styles.stopBox}>
            <label className={sharedStyles.fieldLabel} style={{ paddingLeft: 0 }}>
              Mở lại lớp bắt đầu từ ngày (khoảng thời gian đã nghỉ trước đó vẫn giữ nguyên):
            </label>
            <div className={styles.stopBoxControls}>
              <input
                type="date"
                className={`${sharedStyles.fieldInput} ${styles.stopDateInput}`}
                value={reopenFromDate}
                onChange={(e) => onReopenDateChange(e.target.value)}
                disabled={loading}
              />
              <button
                type="button"
                onClick={onReopenClass}
                disabled={loading || !reopenFromDate}
                className={`${styles.modalSaveBtn} ${styles.stopConfirmBtn}`}
              >
                {loading ? 'Đang xử lý...' : 'Xác nhận mở lại'}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
