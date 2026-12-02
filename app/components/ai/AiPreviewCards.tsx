// app/components/ai/AiPreviewCards.tsx
'use client';
import React from 'react';
import { Calendar, Clock, DollarSign } from 'lucide-react';
import { ActionButtons, WarningBanner } from './AiCardParts';
import styles from './AiPreviewCards.module.css';
import {
  DAYS_LABELS,
  type AddExtraSessionPayload,
  type CancelAndMakeupPayload,
  type CancelSessionPayload,
  type ClassPayload,
  type DeleteClassPayload,
  type Message,
  type UpdateRatePayload,
  type UpdateSchedulePayload,
} from './types';

interface AiPreviewCardsProps {
  msg: Message;
  isProcessing: boolean;
  onDismiss: (msgId: string) => void;
  onConfirmCreate: (msgId: string, p: ClassPayload) => void;
  onConfirmUpdateSchedule: (msgId: string, p: UpdateSchedulePayload) => void;
  onConfirmUpdateRate: (msgId: string, p: UpdateRatePayload) => void;
  onConfirmDeleteClass: (msgId: string, p: DeleteClassPayload) => void;
  onConfirmCancelSession: (msgId: string, p: CancelSessionPayload) => void;
  onConfirmAddExtraSession: (msgId: string, p: AddExtraSessionPayload) => void;
  onConfirmCancelAndMakeup: (msgId: string, p: CancelAndMakeupPayload) => void;
}

export default function AiPreviewCards({
  msg,
  isProcessing,
  onDismiss,
  onConfirmCreate,
  onConfirmUpdateSchedule,
  onConfirmUpdateRate,
  onConfirmDeleteClass,
  onConfirmCancelSession,
  onConfirmAddExtraSession,
  onConfirmCancelAndMakeup,
}: AiPreviewCardsProps) {
  const dismiss = () => onDismiss(msg.id);

  return (
    <>
      {msg.payload && (
        <div className={styles.previewCard} onClick={(e) => e.stopPropagation()}>
          <WarningBanner text={msg.text} />
          <div className={styles.previewHeader}>
            <span
              className={`${styles.previewBadge} ${
                msg.payload.type === 'FIXED' ? styles.badgeFixed : styles.badgeExtra
              }`}
            >
              {msg.payload.type === 'FIXED' ? 'Cố định' : 'Bổ trợ (Extra)'}
            </span>
            <span className={styles.previewRate}>
              {msg.payload.rate_per_session.toLocaleString()}đ / buổi
            </span>
          </div>
          <h4 className={styles.previewTitle}>
            {msg.payload.name} ({msg.payload.short_name})
          </h4>
          <div className={styles.previewMeta}>
            <div className={styles.metaItem}>
              <Clock size={14} className={styles.metaIcon} />
              <span>
                Giờ học: {msg.payload.start_time} - {msg.payload.end_time}
              </span>
            </div>
            <div className={styles.metaItem}>
              <Calendar size={14} className={styles.metaIcon} />
              <span>
                {msg.payload.type === 'FIXED'
                  ? `Lịch: ${msg.payload.selectedDays.map((d) => DAYS_LABELS[d]).join(', ')}`
                  : `Ngày dạy: ${msg.payload.valid_from.split('-').reverse().join('/')}`}
              </span>
            </div>
            {msg.payload.type === 'FIXED' && (
              <div className={styles.metaItem}>
                <Calendar size={14} className={styles.metaIcon} />
                <span>
                  Áp dụng từ: {msg.payload.valid_from.split('-').reverse().join('/')}
                </span>
              </div>
            )}
          </div>
          <ActionButtons
            label="Xác nhận tạo"
            isProcessing={isProcessing}
            resolved={msg.resolved}
            onConfirm={() => onConfirmCreate(msg.id, msg.payload!)}
            onDismiss={dismiss}
          />
        </div>
      )}

      {msg.updateSchedulePayload && (
        <div className={styles.previewCard} onClick={(e) => e.stopPropagation()}>
          <WarningBanner text={msg.text} />
          <div className={styles.previewHeader}>
            <span className={styles.badgeSchedule}>Đổi lịch dạy</span>
          </div>
          <h4 className={styles.previewTitle}>{msg.updateSchedulePayload.className}</h4>
          <div className={styles.previewMeta}>
            <div className={styles.metaItem}>
              <Clock size={14} className={styles.metaIcon} />
              <span>
                Giờ học mới: {msg.updateSchedulePayload.editStartTime} -{' '}
                {msg.updateSchedulePayload.editEndTime}
              </span>
            </div>
            <div className={styles.metaItem}>
              <Calendar size={14} className={styles.metaIcon} />
              <span>
                Thứ mới:{' '}
                {msg.updateSchedulePayload.editSelectedDays
                  .map((d) => DAYS_LABELS[d])
                  .join(', ')}
              </span>
            </div>
            <div className={styles.metaItem}>
              <Calendar size={14} className={styles.metaIcon} />
              <span>
                Áp dụng từ:{' '}
                {msg.updateSchedulePayload.editValidFrom.split('-').reverse().join('/')}
              </span>
            </div>
          </div>
          <ActionButtons
            label="Xác nhận cập nhật"
            isProcessing={isProcessing}
            resolved={msg.resolved}
            onConfirm={() => onConfirmUpdateSchedule(msg.id, msg.updateSchedulePayload!)}
            onDismiss={dismiss}
          />
        </div>
      )}

      {msg.updateRatePayload && (
        <div className={styles.previewCard} onClick={(e) => e.stopPropagation()}>
          <div className={styles.previewHeader}>
            <span className={styles.badgeRate}>Đổi thù lao</span>
          </div>
          <h4 className={styles.previewTitle}>Lớp: {msg.updateRatePayload.className}</h4>
          <div className={styles.previewMeta}>
            <div className={styles.metaItem}>
              <DollarSign size={14} className={styles.metaIcon} />
              <span>
                Mức lương mới:{' '}
                <strong>{msg.updateRatePayload.rate_per_session.toLocaleString()}đ</strong> / buổi
              </span>
            </div>
            {msg.updateRatePayload.effectiveDate && (
              <div className={styles.metaItem}>
                <Calendar size={14} className={styles.metaIcon} />
                <span>
                  Áp dụng từ:{' '}
                  {msg.updateRatePayload.effectiveDate.split('-').reverse().join('/')}
                </span>
              </div>
            )}
          </div>
          <ActionButtons
            label="Xác nhận thay đổi"
            isProcessing={isProcessing}
            resolved={msg.resolved}
            onConfirm={() => onConfirmUpdateRate(msg.id, msg.updateRatePayload!)}
            onDismiss={dismiss}
          />
        </div>
      )}

      {msg.deleteClassPayload && (
        <div className={styles.previewCard} onClick={(e) => e.stopPropagation()}>
          <div className={styles.previewHeader}>
            <span className={styles.badgeDelete}>Xóa lớp học</span>
          </div>
          <h4 className={styles.previewTitle} style={{ color: '#eb5757' }}>
            Bạn chắc chắn muốn xóa lớp?
          </h4>
          <div className={styles.previewMeta}>
            <p>
              Lớp học: <strong>{msg.deleteClassPayload.className}</strong>
            </p>
            <p style={{ fontSize: '11px', color: '#eb5757', marginTop: '5px' }}>
              ⚠️ Thao tác này sẽ xóa vĩnh viễn thông tin lớp học và các lịch liên quan.
            </p>
          </div>
          <ActionButtons
            label="Xác nhận xóa"
            icon="trash"
            confirmStyle={{ backgroundColor: '#eb5757', color: 'white' }}
            isProcessing={isProcessing}
            resolved={msg.resolved}
            onConfirm={() => onConfirmDeleteClass(msg.id, msg.deleteClassPayload!)}
            onDismiss={dismiss}
          />
        </div>
      )}

      {msg.cancelSessionPayload && (
        <div className={styles.previewCard} onClick={(e) => e.stopPropagation()}>
          <div className={styles.previewHeader}>
            <span
              className={
                msg.cancelSessionPayload.isCancelled ? styles.badgeDelete : styles.badgeSchedule
              }
            >
              {msg.cancelSessionPayload.isCancelled ? 'Hủy buổi học' : 'Dạy lại bình thường'}
            </span>
          </div>
          <h4 className={styles.previewTitle}>Lớp: {msg.cancelSessionPayload.className}</h4>
          <div className={styles.previewMeta}>
            <div className={styles.metaItem}>
              <Calendar size={14} className={styles.metaIcon} />
              <span>
                Ngày: {msg.cancelSessionPayload.date.split('-').reverse().join('/')}
              </span>
            </div>
            <div className={styles.metaItem}>
              <Clock size={14} className={styles.metaIcon} />
              <span>
                Trạng thái:{' '}
                <strong>
                  {msg.cancelSessionPayload.isCancelled
                    ? 'Nghỉ dạy (Trừ lương)'
                    : 'Đi học lại (Tính lương)'}
                </strong>
              </span>
            </div>
          </div>
          <ActionButtons
            label={`Xác nhận ${msg.cancelSessionPayload.isCancelled ? 'Nghỉ học' : 'Học lại'}`}
            confirmStyle={
              msg.cancelSessionPayload.isCancelled
                ? { backgroundColor: '#eb5757', color: 'white' }
                : undefined
            }
            isProcessing={isProcessing}
            resolved={msg.resolved}
            onConfirm={() => onConfirmCancelSession(msg.id, msg.cancelSessionPayload!)}
            onDismiss={dismiss}
          />
        </div>
      )}

      {msg.addExtraSessionPayload && (
        <div className={styles.previewCard} onClick={(e) => e.stopPropagation()}>
          <WarningBanner text={msg.text} />
          <div className={styles.previewHeader}>
            <span className={styles.badgeExtra}>Dạy bù / Bổ trợ</span>
          </div>
          <h4 className={styles.previewTitle}>Lớp: {msg.addExtraSessionPayload.className}</h4>
          <div className={styles.previewMeta}>
            <div className={styles.metaItem}>
              <Calendar size={14} className={styles.metaIcon} />
              <span>
                Ngày dạy: {msg.addExtraSessionPayload.date.split('-').reverse().join('/')}
              </span>
            </div>
            <div className={styles.metaItem}>
              <Clock size={14} className={styles.metaIcon} />
              <span>
                Giờ học: {msg.addExtraSessionPayload.start_time} -{' '}
                {msg.addExtraSessionPayload.end_time}
              </span>
            </div>
          </div>
          <ActionButtons
            label="Xác nhận dạy bù"
            confirmStyle={{ backgroundColor: '#FFB000', color: 'white' }}
            isProcessing={isProcessing}
            resolved={msg.resolved}
            onConfirm={() => onConfirmAddExtraSession(msg.id, msg.addExtraSessionPayload!)}
            onDismiss={dismiss}
          />
        </div>
      )}

      {msg.cancelAndMakeupPayload && (
        <div className={styles.previewCard} onClick={(e) => e.stopPropagation()}>
          <WarningBanner text={msg.text} />
          <div className={styles.previewHeader}>
            <span className={styles.badgeDelete} style={{ marginRight: '8px' }}>
              Hủy buổi học
            </span>
            <span className={styles.badgeExtra}>Dạy bù</span>
          </div>
          <h4 className={styles.previewTitle}>
            Lớp: {msg.cancelAndMakeupPayload.cancelSession.className}
          </h4>
          <div className={styles.previewMeta}>
            <div style={{ borderLeft: '3px solid #eb5757', paddingLeft: '8px', marginBottom: '8px' }}>
              <p style={{ fontWeight: 600, fontSize: '12px', color: '#eb5757', marginBottom: '2px' }}>
                Buổi nghỉ:
              </p>
              <div className={styles.metaItem}>
                <Calendar size={13} className={styles.metaIcon} />
                <span>
                  Ngày:{' '}
                  {msg.cancelAndMakeupPayload.cancelSession.date.split('-').reverse().join('/')}
                </span>
              </div>
            </div>
            <div style={{ borderLeft: '3px solid #FFB000', paddingLeft: '8px' }}>
              <p style={{ fontWeight: 600, fontSize: '12px', color: '#FFB000', marginBottom: '2px' }}>
                Buổi dạy bù:
              </p>
              <div className={styles.metaItem}>
                <Calendar size={13} className={styles.metaIcon} />
                <span>
                  Ngày:{' '}
                  {msg.cancelAndMakeupPayload.extraSession.date.split('-').reverse().join('/')}
                </span>
              </div>
              <div className={styles.metaItem}>
                <Clock size={13} className={styles.metaIcon} />
                <span>
                  Giờ học: {msg.cancelAndMakeupPayload.extraSession.start_time} -{' '}
                  {msg.cancelAndMakeupPayload.extraSession.end_time}
                </span>
              </div>
            </div>
          </div>
          <ActionButtons
            label="Xác nhận nghỉ bù"
            confirmStyle={{ backgroundColor: '#007aff', color: 'white' }}
            isProcessing={isProcessing}
            resolved={msg.resolved}
            onConfirm={() => onConfirmCancelAndMakeup(msg.id, msg.cancelAndMakeupPayload!)}
            onDismiss={dismiss}
          />
        </div>
      )}
    </>
  );
}
