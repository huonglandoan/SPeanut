// app/components/admin/AdminClassCard.tsx
'use client';
import React from 'react';
import styles from './AdminClasses.module.css';
import {
  WEEKDAYS_LABELS,
  type AdminUser,
  type TypicalClassGroup,
} from './types';

interface AdminClassCardProps {
  cls: TypicalClassGroup;
  users: AdminUser[];
  onHideClass: (classKey: string, className: string) => void;
  showTypeRow?: boolean;
  scheduleHeading?: string;
}

export default function AdminClassCard({
  cls,
  users,
  onHideClass,
  showTypeRow = false,
  scheduleHeading = 'Lịch dạy cụ thể',
}: AdminClassCardProps) {
  const teacherIds = cls.teacherIds || [cls.user_id];
  const teachers = teacherIds
    .map((tId) => users.find((u) => u.id === tId))
    .filter((t): t is AdminUser => Boolean(t));
  const teachersNames = teachers.map((t) => t.full_name || 'N/A').join(', ');
  const teachersEmails = teachers.map((t) => t.email || '').join('\n');
  const classScheds = cls.typicalSchedules || [];

  return (
    <article className={styles.adminClassCard} style={{ margin: 0 }}>
      <div className={styles.classCardHeader}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <span
            style={{
              fontSize: '11px',
              color: 'var(--muted-foreground)',
              fontWeight: '600',
            }}
          >
            MÃ LỚP: {cls.short_name}
          </span>
          <h3 className={styles.className}>{cls.name}</h3>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className={styles.teacherBadge} title={teachersEmails}>
            GV: {teachersNames}
          </span>
          <button
            type="button"
            onClick={() => onHideClass(cls.classKey, cls.name)}
            className={styles.classDeleteBtn}
            title="Ẩn lớp học này khỏi danh sách hiển thị"
          >
            ✕
          </button>
        </div>
      </div>

      {showTypeRow && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            borderTop: '1px solid var(--border)',
            paddingTop: '10px',
          }}
        >
          <span style={{ fontSize: '12px', color: 'var(--muted-foreground)' }}>Loại lớp</span>
          <span
            style={{
              fontSize: '12px',
              fontWeight: '600',
              color: cls.type === 'FIXED' ? '#00B383' : '#FFB000',
            }}
          >
            {cls.type === 'FIXED' ? 'Cố định' : 'Extra / Linh hoạt'}
          </span>
        </div>
      )}

      <div
        style={
          showTypeRow
            ? { display: 'flex', justifyContent: 'space-between' }
            : {
                display: 'flex',
                justifyContent: 'space-between',
                borderTop: '1px solid var(--border)',
                paddingTop: '10px',
              }
        }
      >
        <span style={{ fontSize: '12px', color: 'var(--muted-foreground)' }}>Thù lao / buổi</span>
        <span
          style={{
            fontSize: '12px',
            fontWeight: '700',
            color: 'var(--primary, #735BF2)',
          }}
        >
          {cls.rate_per_session.toLocaleString()}đ
        </span>
      </div>

      <div style={{ borderTop: '1px dashed var(--border)', paddingTop: '10px' }}>
        <span
          style={{
            fontSize: '11px',
            fontWeight: '700',
            color: 'var(--muted-foreground)',
            textTransform: 'uppercase',
            display: 'block',
            marginBottom: '6px',
          }}
        >
          {scheduleHeading}
        </span>
        {classScheds.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {classScheds.map((s) => (
              <div
                key={s.key || s.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '12px',
                }}
              >
                <span style={{ fontWeight: '500' }}>{WEEKDAYS_LABELS[s.day_of_week]}</span>
                <span>
                  {s.start_time.slice(0, 5)} - {s.end_time.slice(0, 5)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <span
            style={{
              fontStyle: 'italic',
              fontSize: '12px',
              color: 'var(--muted-foreground)',
            }}
          >
            Chưa thiết lập lịch dạy
          </span>
        )}
      </div>
    </article>
  );
}
