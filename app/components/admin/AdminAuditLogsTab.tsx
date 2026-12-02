// app/components/admin/AdminAuditLogsTab.tsx
'use client';
import React from 'react';
import adminStyles from '../../styles/Admin.module.css';
import payrollStyles from './AdminPayroll.module.css';
import type { AuditLogRecord, ExtraIncomeItem } from './types';

function getActionBadgeStyle(action: string): React.CSSProperties {
  if (action === 'CREATE_CLASS' || action === 'REGISTER_TEACHER') {
    return { backgroundColor: 'rgba(0, 179, 131, 0.1)', color: '#00b383' };
  }
  if (action === 'DELETE_CLASS' || action === 'DELETE_TEACHER') {
    return { backgroundColor: 'rgba(255, 59, 48, 0.1)', color: '#ff3b30' };
  }
  if (action === 'EXPORT_EXCEL') {
    return { backgroundColor: 'rgba(115, 91, 242, 0.1)', color: '#735bf2' };
  }
  return { backgroundColor: 'rgba(0, 179, 131, 0.1)', color: '#00b383' };
}

function getActionLabel(action: string): string {
  if (action === 'UPDATE_EXTRA_INCOME') return 'CẬP NHẬT THƯỞNG';
  if (action === 'CREATE_CLASS') return 'TẠO LỚP HỌC';
  if (action === 'DELETE_CLASS') return 'XÓA LỚP HỌC';
  if (action === 'REGISTER_TEACHER') return 'ĐĂNG KÝ GIA SƯ';
  if (action === 'DELETE_TEACHER') return 'XÓA GIA SƯ';
  if (action === 'EXPORT_EXCEL') return 'XUẤT BẢNG LƯƠNG';
  return action;
}

function AuditDiffCell({ log }: { log: AuditLogRecord }) {
  if (log.action === 'CREATE_CLASS') {
    const val = log.new_value || {};
    return (
      <div style={{ color: '#00b383', fontWeight: '500', fontSize: '12px' }}>
        Tạo lớp: <strong>{val.name} ({val.short_name})</strong>
        {val.rate_per_session !== undefined ? ` - Học phí: ${val.rate_per_session.toLocaleString()}đ/buổi` : ''}
      </div>
    );
  }
  if (log.action === 'DELETE_CLASS') {
    const val = log.old_value || {};
    return (
      <div style={{ color: '#ff3b30', textDecoration: 'line-through', fontSize: '12px' }}>
        Xóa lớp: <strong>{val.name} ({val.short_name})</strong>
        {val.rate_per_session !== undefined ? ` - Học phí: ${val.rate_per_session.toLocaleString()}đ/buổi` : ''}
      </div>
    );
  }
  if (log.action === 'REGISTER_TEACHER') {
    const val = log.new_value || {};
    return (
      <div style={{ color: '#00b383', fontWeight: '500', fontSize: '12px' }}>
        Gia sư đăng ký tài khoản: <strong>{val.full_name}</strong>
      </div>
    );
  }
  if (log.action === 'DELETE_TEACHER') {
    const val = log.old_value || {};
    return (
      <div style={{ color: '#ff3b30', textDecoration: 'line-through', fontSize: '12px' }}>
        Xóa tài khoản gia sư: <strong>{val.full_name}</strong>
      </div>
    );
  }
  if (log.action === 'EXPORT_EXCEL') {
    const val = log.new_value || {};
    return (
      <div style={{ color: '#735bf2', fontWeight: '600', fontSize: '12px' }}>
        Xuất Excel bảng lương Tháng {val.month}/{val.year}
      </div>
    );
  }

  const oldVal = log.old_value || {};
  const newVal = log.new_value || {};
  const keys = Array.from(new Set([...Object.keys(oldVal), ...Object.keys(newVal)]));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
      {keys.map((key) => {
        const oldItems = (Array.isArray(oldVal[key]) ? oldVal[key] : []) as ExtraIncomeItem[];
        const newItems = (Array.isArray(newVal[key]) ? newVal[key] : []) as ExtraIncomeItem[];
        if (JSON.stringify(oldItems) === JSON.stringify(newItems)) return null;

        const oldMap = new Map<string, ExtraIncomeItem>();
        oldItems.forEach((item) => {
          const itemId = item.id || item.name;
          if (itemId) oldMap.set(itemId, item);
        });
        const newMap = new Map<string, ExtraIncomeItem>();
        newItems.forEach((item) => {
          const itemId = item.id || item.name;
          if (itemId) newMap.set(itemId, item);
        });
        const allItemIds = Array.from(new Set([...oldMap.keys(), ...newMap.keys()]));

        return (
          <div key={key} style={{ borderLeft: '3px solid var(--primary)', paddingLeft: '8px' }}>
            <strong style={{ color: 'var(--primary)' }}>
              Tháng {key.split('_')[1]}/{key.split('_')[0]}:
            </strong>
            <ul style={{ margin: '4px 0 0 0', paddingLeft: '16px', listStyleType: 'disc' }}>
              {allItemIds.map((itemId) => {
                const oldItem = oldMap.get(itemId);
                const newItem = newMap.get(itemId);

                if (oldItem && !newItem) {
                  return (
                    <li
                      key={itemId}
                      style={{ color: '#ff3b30', textDecoration: 'line-through', marginBottom: '2px' }}
                    >
                      <span>
                        {oldItem.name}: +{oldItem.amount.toLocaleString()}đ
                      </span>
                      <span
                        style={{
                          fontSize: '10px',
                          textDecoration: 'none',
                          display: 'inline-block',
                          marginLeft: '6px',
                          color: '#ff3b30',
                          fontWeight: 'bold',
                        }}
                      >
                        (Admin đã xóa)
                      </span>
                    </li>
                  );
                }
                if (!oldItem && newItem) {
                  return (
                    <li key={itemId} style={{ color: '#00b383', marginBottom: '2px' }}>
                      <span>
                        {newItem.name}: +{newItem.amount.toLocaleString()}đ
                      </span>
                      <span
                        style={{
                          fontSize: '10px',
                          display: 'inline-block',
                          marginLeft: '6px',
                          color: '#00b383',
                          fontWeight: 'bold',
                        }}
                      >
                        (Thêm mới)
                      </span>
                    </li>
                  );
                }
                if (
                  oldItem &&
                  newItem &&
                  (oldItem.name !== newItem.name || oldItem.amount !== newItem.amount)
                ) {
                  return (
                    <li key={itemId} style={{ color: 'var(--foreground)', marginBottom: '2px' }}>
                      {oldItem.name !== newItem.name ? (
                        <span>
                          Tên: &quot;{oldItem.name}&quot; &rarr; &quot;{newItem.name}&quot;{' '}
                        </span>
                      ) : (
                        <span>{newItem.name}: </span>
                      )}
                      {oldItem.amount !== newItem.amount && (
                        <span>
                          +{oldItem.amount.toLocaleString()}đ &rarr; +{newItem.amount.toLocaleString()}đ
                        </span>
                      )}
                      <span
                        style={{
                          fontSize: '10px',
                          display: 'inline-block',
                          marginLeft: '6px',
                          color: '#735bf2',
                          fontWeight: 'bold',
                        }}
                      >
                        (Thay đổi)
                      </span>
                    </li>
                  );
                }
                return (
                  <li key={itemId} style={{ color: 'var(--muted-foreground)', marginBottom: '2px' }}>
                    {newItem?.name}: +{newItem?.amount.toLocaleString()}đ
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

interface AdminAuditLogsTabProps {
  auditLoading: boolean;
  auditLogs: AuditLogRecord[];
}

export default function AdminAuditLogsTab({
  auditLoading,
  auditLogs,
}: AdminAuditLogsTabProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div>
          <h2 className={adminStyles.sectionTitle} style={{ margin: 0 }}>
            Nhật ký hoạt động hệ thống
          </h2>
          <p className={adminStyles.adminSubtitle} style={{ marginTop: '4px' }}>
            Theo dõi các thao tác chỉnh sửa thù lao, thưởng thêm của Admin
          </p>
        </div>
      </div>

      {auditLoading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '40px' }}>
          <p style={{ color: 'var(--muted-foreground)' }}>Đang tải lịch sử hoạt động...</p>
        </div>
      ) : auditLogs.length === 0 ? (
        <div className={adminStyles.emptyState}>
          <p className={adminStyles.emptyText}>Chưa có ghi nhận hoạt động nào trong hệ thống.</p>
        </div>
      ) : (
        <div
          style={{
            overflowX: 'auto',
            border: '1px solid var(--border)',
            borderRadius: '20px',
            backgroundColor: 'var(--card)',
          }}
        >
          <table className={payrollStyles.payrollTable} style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: 'var(--muted)', borderBottom: '1px solid var(--border)' }}>
                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '13px', fontWeight: '700' }}>
                  Thời gian
                </th>
                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '13px', fontWeight: '700' }}>
                  Tài khoản Admin
                </th>
                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '13px', fontWeight: '700' }}>
                  Giáo viên
                </th>
                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '13px', fontWeight: '700' }}>
                  Hành động
                </th>
                <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: '13px', fontWeight: '700' }}>
                  Chi tiết thay đổi
                </th>
              </tr>
            </thead>
            <tbody>
              {auditLogs.map((log) => {
                const date = new Date(log.created_at).toLocaleString('vi-VN');
                const badgeStyle = getActionBadgeStyle(log.action);
                return (
                  <tr key={log.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td
                      style={{
                        padding: '12px 16px',
                        fontSize: '13px',
                        color: 'var(--muted-foreground)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {date}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '13px', fontWeight: '500' }}>
                      {log.admin_email}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '13px' }}>
                      {log.target_user_email}
                    </td>
                    <td style={{ padding: '12px 16px', fontSize: '13px' }}>
                      <span
                        style={{
                          ...badgeStyle,
                          padding: '4px 8px',
                          borderRadius: '9999px',
                          fontSize: '11px',
                          fontWeight: '700',
                        }}
                      >
                        {getActionLabel(log.action)}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px' }}>
                      <AuditDiffCell log={log} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
