// app/components/admin/AdminClassesTab.tsx
'use client';
import React from 'react';
import adminStyles from '../../styles/Admin.module.css';
import AdminClassCard from './AdminClassCard';
import styles from './AdminClasses.module.css';
import type { AdminUser, TypicalClassGroup } from './types';

interface AdminClassesTabProps {
  typicalClasses: TypicalClassGroup[];
  users: AdminUser[];
  onHideClass: (classKey: string, className: string) => void;
}

export default function AdminClassesTab({
  typicalClasses,
  users,
  onHideClass,
}: AdminClassesTabProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <h2 className={adminStyles.sectionTitle}>
        Tất cả lớp học trong hệ thống ({typicalClasses.length})
      </h2>

      <div className={styles.classesGrid}>
        {typicalClasses.length > 0 ? (
          typicalClasses.map((cls) => (
            <AdminClassCard
              key={cls.id}
              cls={cls}
              users={users}
              onHideClass={onHideClass}
              showTypeRow
              scheduleHeading="Lịch dạy cụ thể"
            />
          ))
        ) : (
          <div className={adminStyles.emptyState} style={{ gridColumn: '1/-1' }}>
            <p className={adminStyles.emptyText}>
              Chưa có lớp học nào được tạo trong hệ thống.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
