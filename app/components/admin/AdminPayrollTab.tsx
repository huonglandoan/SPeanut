// app/components/admin/AdminPayrollTab.tsx
'use client';
import React from 'react';
import Image from 'next/image';
import { Download } from 'lucide-react';
import adminStyles from '../../styles/Admin.module.css';
import styles from './AdminPayroll.module.css';
import { exportAllPayrollsCsv } from './adminUtils';
import { MONTHS, type AdminUser, type UserMonthlySalarySummary } from './types';

interface AdminPayrollTabProps {
  year: number;
  month: number;
  searchQuery: string;
  onSearchChange: (val: string) => void;
  visibleUsers: AdminUser[];
  userSalaries: Record<string, UserMonthlySalarySummary>;
  onOpenExtraModal: (user: AdminUser) => void;
}

export default function AdminPayrollTab({
  year,
  month,
  searchQuery,
  onSearchChange,
  visibleUsers,
  userSalaries,
  onOpenExtraModal,
}: AdminPayrollTabProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className={styles.payrollHeaderRow}>
        <h2 className={adminStyles.sectionTitle}>
          Tổng hợp thù lao {MONTHS[month - 1]} / {year}
        </h2>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Tìm theo tên, email (gmail)..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className={adminStyles.searchInput}
          />
          <button
            type="button"
            onClick={() => exportAllPayrollsCsv(year, month, visibleUsers, userSalaries)}
            className={styles.exportAllBtn}
          >
            <Download size={16} />
            Tải xuống Excel (CSV)
          </button>
        </div>
      </div>

      <div className={styles.payrollTableWrapper}>
        <table className={styles.payrollTable}>
          <thead>
            <tr>
              <th>STT</th>
              <th>Giáo viên</th>
              <th>Số buổi dạy</th>
              <th>Lương cứng</th>
              <th>Thêm</th>
              <th>Tổng nhận</th>
              <th>Ngân hàng liên kết</th>
              <th>Thông tin chuyển khoản</th>
            </tr>
          </thead>
          <tbody>
            {visibleUsers.length > 0 ? (
              visibleUsers.map((u, index) => {
                const stats = userSalaries[u.id] || {
                  totalSalary: 0,
                  totalExtra: 0,
                  totalEarnings: 0,
                  totalActive: 0,
                };
                return (
                  <tr key={u.id}>
                    <td style={{ fontWeight: '600', width: '50px' }}>{index + 1}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div
                          style={{
                            position: 'relative',
                            width: '32px',
                            height: '32px',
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
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontWeight: '600' }}>
                            {u.full_name || 'Chưa đặt tên'}
                          </span>
                          <span style={{ fontSize: '11px', color: 'var(--muted-foreground)' }}>
                            {u.email}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td style={{ fontWeight: '600' }}>{stats.totalActive} buổi</td>
                    <td style={{ fontWeight: '700', color: 'var(--foreground)' }}>
                      {stats.totalSalary.toLocaleString()}đ
                    </td>
                    <td
                      style={{
                        fontWeight: '700',
                        color: '#00B383',
                        cursor: 'pointer',
                        textDecoration: 'underline',
                      }}
                      title="Click để xem chi tiết / chỉnh sửa khoản thêm"
                      onClick={() => onOpenExtraModal(u)}
                    >
                      {stats.totalExtra > 0 ? `+${stats.totalExtra.toLocaleString()}đ` : '0đ'}
                    </td>
                    <td style={{ fontWeight: '800', color: 'var(--primary, #735BF2)' }}>
                      {stats.totalEarnings.toLocaleString()}đ
                    </td>
                    <td>
                      {u.qr_code ? (
                        <div className={styles.payrollQrCol}>
                          <div
                            style={{
                              position: 'relative',
                              width: '44px',
                              height: '44px',
                              borderRadius: '8px',
                              overflow: 'hidden',
                              flexShrink: 0,
                              border: '1px solid var(--border)',
                              cursor: 'pointer',
                            }}
                            onClick={() => window.open(u.qr_code!, '_blank')}
                            title="Click để xem ảnh to"
                          >
                            <Image
                              src={u.qr_code}
                              unoptimized
                              fill
                              style={{ objectFit: 'cover' }}
                              alt="VietQR code"
                            />
                          </div>
                          <div className={styles.payrollBankInfo}>
                            <span className={styles.payrollBankBrand}>
                              {u.bank_brand || 'N/A'}
                            </span>
                            <span className={styles.payrollBankMeta}>
                              {u.bank_number || 'N/A'}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <span
                          style={{
                            fontStyle: 'italic',
                            fontSize: '12px',
                            color: 'var(--muted-foreground)',
                          }}
                        >
                          Chưa quét QR ngân hàng
                        </span>
                      )}
                    </td>
                    <td style={{ fontSize: '12px' }}>
                      {u.bank_brand ? (
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ fontWeight: '500' }}>{u.bank_owner}</span>
                          <span style={{ color: 'var(--muted-foreground)', fontSize: '11px' }}>
                            STK: {u.bank_number} ({u.bank_brand})
                          </span>
                        </div>
                      ) : (
                        <span style={{ fontStyle: 'italic', color: 'var(--muted-foreground)' }}>
                          Chưa liên kết
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '30px' }}>
                  Không có giáo viên nào trong hệ thống.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
