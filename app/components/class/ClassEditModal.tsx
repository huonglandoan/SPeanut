'use client';

import React, { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { GroupedClassDisplay } from '../../services/class/types';
import sharedStyles from '../../styles/Class.module.css';
import styles from './ClassModal.module.css';
import ClassHistorySection from './ClassHistorySection';
import EffectiveDatePrompt from './EffectiveDatePrompt';
import { DAY_DISPLAY_ORDER, daysOfWeekLabels } from './types';
import { useClassEditModal } from './useClassEditActions';

interface ClassEditModalProps {
  editingClass: GroupedClassDisplay;
  refreshCalendar: (force?: boolean) => Promise<void>;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}

const emptySubscribe = () => () => {};

export default function ClassEditModal(props: ClassEditModalProps) {
  const { editingClass, onClose } = props;
  const s = useClassEditModal(props);
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);

  if (!mounted) return null;

  return createPortal(
    <div className={styles.modalOverlay} onClick={() => !s.loading && onClose()}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
        <div className={styles.modalGrabHandle} aria-hidden="true" />
        <button
          type="button"
          className={styles.modalCloseBtn}
          onClick={() => !s.loading && onClose()}
          title="Đóng"
          aria-label="Đóng bảng chỉnh sửa"
        >
          <X size={18} />
        </button>

        <div className={styles.modalHeader}>
          <div className={styles.modalTitleWrap}>
            <h3 className={styles.modalTitle}>Cập nhật lớp học</h3>
            <span
              className={
                editingClass.type === 'FIXED' ? styles.typeBadgeFixed : styles.typeBadgeExtra
              }
            >
              {editingClass.type === 'FIXED' ? 'Cố định' : 'Extra'}
            </span>
          </div>
        </div>

        {s.modalError && (
          <p className={sharedStyles.errorText} style={{ margin: 0 }}>
            {s.modalError}
          </p>
        )}

        <div className={styles.modalFieldGrid}>
          <div className={sharedStyles.fieldPanel}>
            <label className={sharedStyles.fieldLabel}>Tên lớp học</label>
            <input
              type="text"
              className={sharedStyles.fieldInput}
              value={s.editName}
              onChange={(e) => s.setEditName(e.target.value)}
              placeholder="Tên lớp học..."
              disabled={s.loading}
            />
          </div>
          <div className={sharedStyles.fieldPanel}>
            <label className={sharedStyles.fieldLabel}>Mã viết tắt</label>
            <input
              type="text"
              className={sharedStyles.fieldInput}
              value={s.editShortName}
              onChange={(e) => s.setEditShortName(e.target.value.toUpperCase())}
              placeholder="VD: T10NC"
              disabled={s.loading}
            />
          </div>
        </div>

        <div className={sharedStyles.fieldPanel}>
          <label className={sharedStyles.fieldLabel}>
            Thù lao / buổi (VNĐ)
            {s.changeSummary.rateChanged && (
              <span style={{ fontWeight: 500, color: 'var(--muted-foreground)', marginLeft: 8 }}>
                (Hiện tại: {editingClass.currentRate.toLocaleString()}đ)
              </span>
            )}
          </label>
          <input
            type="number"
            min={0}
            className={sharedStyles.fieldInput}
            value={s.editRatePerSession}
            onChange={(e) => s.setEditRatePerSession(e.target.value)}
            placeholder="Nhập thù lao mỗi buổi..."
            disabled={s.loading}
          />
          <div className={sharedStyles.rateChips} style={{ marginTop: 4 }}>
            {[150000, 180000, 200000, 230000, 250000].map((r) => (
              <button
                key={r}
                type="button"
                className={`${sharedStyles.rateChip} ${
                  Number(s.editRatePerSession) === r ? sharedStyles.rateChipActive : ''
                }`}
                onClick={() => s.setEditRatePerSession(String(r))}
                disabled={s.loading}
              >
                {r / 1000}k
              </button>
            ))}
          </div>
        </div>

        <div className={sharedStyles.fieldPanel}>
          <label className={sharedStyles.fieldLabel}>Khung giờ học (Từ - Đến)</label>
          <div className={sharedStyles.fieldRow}>
            <div style={{ flex: 1 }}>
              <input
                type="time"
                className={sharedStyles.fieldInput}
                value={s.editStartTime}
                onChange={(e) => s.handleEditStartTimeChange(e.target.value)}
                disabled={s.loading}
              />
            </div>
            <div style={{ flex: 1 }}>
              <input
                type="time"
                className={sharedStyles.fieldInput}
                value={s.editEndTime}
                onChange={(e) => s.setEditEndTime(e.target.value)}
                disabled={s.loading}
              />
            </div>
          </div>
        </div>

        {editingClass.type === 'FIXED' ? (
          <div className={sharedStyles.fieldPanel}>
            <label className={sharedStyles.fieldLabel}>Lịch dạy hàng tuần</label>
            <div className={sharedStyles.weekGrid}>
              {DAY_DISPLAY_ORDER.map((dayIndex) => (
                <button
                  key={dayIndex}
                  type="button"
                  onClick={() => s.toggleDay(dayIndex)}
                  className={`${sharedStyles.dayBtn} ${
                    s.editSelectedDays.includes(dayIndex) ? sharedStyles.dayBtnActive : ''
                  }`}
                  disabled={s.loading}
                >
                  {daysOfWeekLabels[dayIndex]}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className={sharedStyles.fieldPanel}>
            <label className={sharedStyles.fieldLabel}>Ngày dạy lớp Extra</label>
            <input
              type="date"
              className={sharedStyles.fieldInput}
              value={s.editExtraDate}
              onChange={(e) => s.setEditExtraDate(e.target.value)}
              disabled={s.loading}
            />
          </div>
        )}

        {s.changeSummary.hasScheduleOrRateChange && (
          <EffectiveDatePrompt
            editingClass={editingClass}
            rateChanged={s.changeSummary.rateChanged}
            scheduleChanged={s.changeSummary.scheduleChanged}
            effectivePreset={s.effectivePreset}
            onPresetChange={s.setEffectivePreset}
            customEffectiveDate={s.customEffectiveDate}
            onCustomDateChange={s.setCustomEffectiveDate}
            resolvedEffectiveDate={s.resolvedEffectiveDate}
            todayStr={s.todayStr}
            startOfMonthStr={s.startOfMonthStr}
            loading={s.loading}
          />
        )}

        <div className={styles.modalActionRow}>
          <button
            type="button"
            onClick={onClose}
            className={styles.modalCancelBtn}
            disabled={s.loading}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={s.handleSaveModal}
            disabled={!s.changeSummary.hasAnyChange || s.loading}
            className={styles.modalSaveBtn}
          >
            {s.loading ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </div>

        <ClassHistorySection
          editingClass={editingClass}
          loading={s.loading}
          showHistory={s.showHistoryInModal}
          onToggleHistory={() => s.setShowHistoryInModal((prev) => !prev)}
          showStopBox={s.showStopBox}
          onToggleStopBox={() => s.setShowStopBox((prev) => !prev)}
          stopFromDate={s.stopFromDate}
          onStopDateChange={s.setStopFromDate}
          onStopClass={s.handleStopClass}
          showReopenBox={s.showReopenBox}
          onToggleReopenBox={() => s.setShowReopenBox((prev) => !prev)}
          reopenFromDate={s.reopenFromDate}
          onReopenDateChange={s.setReopenFromDate}
          onReopenClass={s.handleReopenClass}
          onCancelScheduledStop={s.handleCancelScheduledStop}
          onDeleteClass={s.handleDeleteFromModal}
        />
      </div>
    </div>,
    document.body
  );
}
