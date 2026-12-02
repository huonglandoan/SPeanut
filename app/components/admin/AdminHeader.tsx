// app/components/admin/AdminHeader.tsx
'use client';
import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import styles from '../../styles/Admin.module.css';
import { MONTHS } from './types';

interface AdminHeaderProps {
  year: number;
  month: number;
  hiddenCount: number;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onResetHidden: () => void;
  onSwitchToDemoUser: () => void;
  onLogout: () => void;
}

export default function AdminHeader({
  year,
  month,
  hiddenCount,
  onPrevMonth,
  onNextMonth,
  onResetHidden,
  onSwitchToDemoUser,
  onLogout,
}: AdminHeaderProps) {
  return (
    <header className={styles.adminHeader}>
      <div className={styles.headerLeft}>
        <h1 className={styles.adminTitle}>Quản lý Giảng viên</h1>
        <p className={styles.adminSubtitle}>
          Theo dõi hệ thống và lớp học, giáo viên và lương hàng tháng
        </p>
      </div>
      <div className={styles.headerRight}>
        {hiddenCount > 0 && (
          <button
            onClick={onResetHidden}
            className={styles.adminLogoutBtn}
            style={{
              color: 'var(--primary, #735BF2)',
              borderColor: 'rgba(115, 91, 242, 0.2)',
              marginRight: '8px',
            }}
          >
            Hiện lại đã ẩn ({hiddenCount})
          </button>
        )}
        <div className={styles.monthSelectRow}>
          <button
            style={{
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              color: 'var(--foreground)',
            }}
            onClick={onPrevMonth}
            aria-label="Previous month"
          >
            <ChevronLeft size={18} />
          </button>
          <span className={styles.monthLabel}>
            {MONTHS[month - 1]} / {year}
          </span>
          <button
            style={{
              border: 'none',
              background: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              color: 'var(--foreground)',
            }}
            onClick={onNextMonth}
            aria-label="Next month"
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <button
          onClick={onSwitchToDemoUser}
          className={styles.adminLogoutBtn}
          style={{
            marginRight: '8px',
            color: 'var(--primary, #735BF2)',
            borderColor: 'rgba(115, 91, 242, 0.3)',
            backgroundColor: 'rgba(115, 91, 242, 0.08)',
          }}
          title="Chuyển sang xem giao diện Trợ Giảng (Demo)"
        >
          Xem giao diện Trợ Giảng
        </button>
        <button
          onClick={() => {
            window.location.href = '/deploy';
          }}
          className={styles.adminLogoutBtn}
          style={{
            marginRight: '8px',
            color: '#00b383',
            borderColor: 'rgba(0, 179, 131, 0.2)',
          }}
        >
          Cấu hình Deploy
        </button>
        <button onClick={onLogout} className={styles.adminLogoutBtn}>
          Đăng xuất
        </button>
      </div>
    </header>
  );
}
