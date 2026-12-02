// app/components/admin/AdminTeachersTab.tsx
'use client';
import React from 'react';
import Image from 'next/image';
import adminStyles from '../../styles/Admin.module.css';
import AdminClassCard from './AdminClassCard';
import classStyles from './AdminClasses.module.css';
import styles from './AdminTeachers.module.css';
import type {
  AdminExtraIncome,
  AdminUser,
  TypicalClassGroup,
  UserMonthlySalarySummary,
} from './types';

interface AdminTeachersTabProps {
  year: number;
  month: number;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  visibleUsers: AdminUser[];
  allUsers: AdminUser[];
  selectedUserId: string | null;
  onSelectUser: (id: string) => void;
  selectedUser: AdminUser | null;
  userSalaries: Record<string, UserMonthlySalarySummary>;
  extraIncomes: AdminExtraIncome[];
  teacherTypicalClasses: TypicalClassGroup[];
  onHideTeacher: (userId: string, userName: string) => void;
  onHideClass: (classKey: string, className: string) => void;
}

export default function AdminTeachersTab({
  year,
  month,
  searchQuery,
  onSearchChange,
  visibleUsers,
  allUsers,
  selectedUserId,
  onSelectUser,
  selectedUser,
  userSalaries,
  extraIncomes,
  teacherTypicalClasses,
  onHideTeacher,
  onHideClass,
}: AdminTeachersTabProps) {
  const extraList = selectedUser
    ? extraIncomes.filter(
        (item) => item.user_id === selectedUser.id && item.year === year && item.month === month
      )
    : [];

  return (
    <div className={styles.adminContent}>
      <aside className={styles.usersCard}>
        <h2 className={adminStyles.sectionTitle}>Giáo viên ({visibleUsers.length})</h2>
        <input
          type="text"
          placeholder="Tìm theo tên, email..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className={adminStyles.searchInput}
          style={{ width: '100%', marginBottom: '8px' }}
        />
        <div className={styles.userList}>
          {visibleUsers.map((u) => {
            const isActive = u.id === selectedUserId;
            const stats = userSalaries[u.id] || {
              totalSalary: 0,
              totalExtra: 0,
              classesCount: 0,
            };
            return (
              <article
                key={u.id}
                className={`${styles.userItem} ${isActive ? styles.userItemActive : ''}`}
                onClick={() => onSelectUser(u.id)}
              >
                <div
                  style={{
                    position: 'relative',
                    width: '44px',
                    height: '44px',
                    borderRadius: '50%',
                    overflow: 'hidden',
                    flexShrink: 0,
                  }}
                >
                  <Image
                    src={u.avatar || '/avatar.png'}
                    unoptimized
                    fill
                    style={{ objectFit: 'cover' }}
                    alt={u.full_name || 'Avatar'}
                  />
                </div>
                <div className={styles.userMeta}>
                  <span className={styles.userName}>{u.full_name || 'Chưa đặt tên'}</span>
                  <span className={styles.userEmail}>{u.email}</span>
                  <span className={styles.userStatsText}>
                    {stats.classesCount} lớp • Lương: {stats.totalSalary.toLocaleString()}đ{' '}
                    {stats.totalExtra > 0 && `(+${stats.totalExtra.toLocaleString()}đ thêm)`}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </aside>

      <main>
        {selectedUser ? (
          <div className={styles.detailCard}>
            <section className={styles.profileSection}>
              <div
                style={{
                  position: 'relative',
                  width: '80px',
                  height: '80px',
                  borderRadius: '50%',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                <Image
                  src={selectedUser.avatar || '/avatar.png'}
                  unoptimized
                  fill
                  style={{ objectFit: 'cover' }}
                  alt={selectedUser.full_name || 'Avatar'}
                />
              </div>
              <div className={styles.profileInfo}>
                <h2 className={adminStyles.adminTitle} style={{ fontSize: '20px' }}>
                  {selectedUser.full_name || 'Chưa cập nhật tên'}
                </h2>
                <p className={adminStyles.adminSubtitle}>{selectedUser.email}</p>

                <div className={styles.infoGrid}>
                  <div className={styles.infoItem}>
                    <span className={styles.infoLabel}>Ngân hàng</span>
                    <span className={styles.infoValue}>
                      {selectedUser.bank_brand || 'Chưa liên kết'}
                    </span>
                  </div>
                  <div className={styles.infoItem}>
                    <span className={styles.infoLabel}>Số tài khoản</span>
                    <span className={styles.infoValue}>
                      {selectedUser.bank_number || 'Chưa liên kết'}
                    </span>
                  </div>
                  <div className={styles.infoItem}>
                    <span className={styles.infoLabel}>Chủ tài khoản</span>
                    <span className={styles.infoValue}>
                      {selectedUser.bank_owner || 'Chưa liên kết'}
                    </span>
                  </div>
                </div>
              </div>
              {selectedUser.qr_code && (
                <div
                  style={{
                    position: 'relative',
                    width: '100px',
                    height: '100px',
                    borderRadius: '12px',
                    overflow: 'hidden',
                    flexShrink: 0,
                    border: '1px solid var(--border)',
                    cursor: 'pointer',
                  }}
                  onClick={() => window.open(selectedUser.qr_code!, '_blank')}
                  title="Click để phóng to mã QR"
                >
                  <Image
                    src={selectedUser.qr_code}
                    unoptimized
                    fill
                    style={{ objectFit: 'cover' }}
                    alt="VietQR code"
                  />
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  onClick={() =>
                    onHideTeacher(selectedUser.id, selectedUser.full_name || 'Chưa đặt tên')
                  }
                  className={styles.adminDeleteBtn}
                  title="Ẩn giáo viên này khỏi danh sách hiển thị"
                >
                  Ẩn giáo viên
                </button>
              </div>
            </section>

            <section
              style={{
                borderTop: '1px solid var(--border)',
                paddingTop: '24px',
                marginTop: '8px',
              }}
            >
              <h3 className={adminStyles.sectionTitle} style={{ marginBottom: '16px' }}>
                Các khoản thu thêm khác ({extraList.length})
              </h3>
              {extraList.length > 0 ? (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    marginBottom: '24px',
                  }}
                >
                  {extraList.map((item) => {
                    const isRejected = item.status === 'REJECTED';
                    return (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '12px',
                          padding: '12px 16px',
                          borderRadius: '12px',
                          border: isRejected
                            ? '1px dashed rgba(255, 59, 48, 0.45)'
                            : '1px solid var(--border)',
                          backgroundColor: isRejected
                            ? 'rgba(255, 59, 48, 0.04)'
                            : 'rgba(115, 91, 242, 0.02)',
                          opacity: isRejected ? 0.78 : 1,
                        }}
                      >
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <span
                            style={{
                              fontWeight: '500',
                              fontSize: '14px',
                              textDecoration: isRejected ? 'line-through' : 'none',
                              color: isRejected ? '#ff3b30' : 'inherit',
                            }}
                          >
                            {item.name}
                          </span>
                          {isRejected && (
                            <span style={{ fontSize: '11px', color: '#ff3b30', fontWeight: 600 }}>
                              Đã từ chối: {item.reject_reason || 'Không hợp lệ'}
                            </span>
                          )}
                        </div>
                        <span
                          style={{
                            fontWeight: '700',
                            color: isRejected ? '#ff3b30' : '#00B383',
                            textDecoration: isRejected ? 'line-through' : 'none',
                            fontSize: '14px',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          +{item.amount.toLocaleString()}đ
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p
                  className={adminStyles.adminSubtitle}
                  style={{ fontStyle: 'italic', marginBottom: '24px' }}
                >
                  Không có khoản thu thêm nào trong tháng này.
                </p>
              )}
            </section>

            <section
              style={{
                borderTop: '1px solid var(--border)',
                paddingTop: '24px',
                marginTop: '8px',
              }}
            >
              <h3 className={adminStyles.sectionTitle} style={{ marginBottom: '16px' }}>
                Các lớp đang dạy ({teacherTypicalClasses.length})
              </h3>
              <div className={classStyles.classesGrid}>
                {teacherTypicalClasses.length > 0 ? (
                  teacherTypicalClasses.map((cls) => (
                    <AdminClassCard
                      key={cls.id}
                      cls={cls}
                      users={allUsers}
                      onHideClass={onHideClass}
                      scheduleHeading="Khung giờ dạy"
                    />
                  ))
                ) : (
                  <p
                    className={adminStyles.adminSubtitle}
                    style={{ fontStyle: 'italic', gridColumn: '1/-1' }}
                  >
                    Giáo viên này chưa phụ trách lớp học nào.
                  </p>
                )}
              </div>
            </section>
          </div>
        ) : (
          <div className={adminStyles.emptyState}>
            <p className={adminStyles.emptyText}>
              Chọn một giáo viên từ danh sách bên trái để xem thông tin chi tiết
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
