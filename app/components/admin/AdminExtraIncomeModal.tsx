'use client';

import React, { useState } from 'react';
import adminStyles from '../../styles/Admin.module.css';
import styles from './AdminExtraIncomeModal.module.css';
import type { AdminExtraIncome, AdminUser } from './types';

interface AdminExtraIncomeModalProps {
  targetUser: AdminUser;
  year: number;
  month: number;
  initialExtraIncomes: AdminExtraIncome[];
  onClose: () => void;
  onSaved: (
    userId: string,
    year: number,
    month: number,
    updatedItems: AdminExtraIncome[]
  ) => void;
}

interface DraftExtraIncome {
  id: string;
  name: string;
  amount: number;
  status: 'ACTIVE' | 'REJECTED';
  reject_reason: string | null;
}

const sectionLabelStyle: React.CSSProperties = {
  fontSize: '11px',
  fontWeight: '700',
  textTransform: 'uppercase',
  color: 'var(--muted-foreground)',
};

const outlineBtnStyle = (color: string, borderColor: string): React.CSSProperties => ({
  padding: '6px 12px',
  border: `1px solid ${borderColor}`,
  borderRadius: '8px',
  backgroundColor: 'transparent',
  color,
  cursor: 'pointer',
  fontSize: '12px',
  fontWeight: '600',
});

export default function AdminExtraIncomeModal({
  targetUser,
  year,
  month,
  initialExtraIncomes,
  onClose,
  onSaved,
}: AdminExtraIncomeModalProps) {
  const [tempExtraList, setTempExtraList] = useState<DraftExtraIncome[]>(() =>
    initialExtraIncomes.map((x) => ({
      id: x.id,
      name: x.name,
      amount: Number(x.amount) || 0,
      status: x.status === 'REJECTED' ? 'REJECTED' : 'ACTIVE',
      reject_reason: x.reject_reason ?? null,
    }))
  );
  const [newExtraName, setNewExtraName] = useState('');
  const [newExtraAmount, setNewExtraAmount] = useState('');
  const [isSavingExtra, setIsSavingExtra] = useState(false);

  const handleAddTempExtra = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(newExtraAmount);
    if (!newExtraName.trim() || !Number.isFinite(parsed) || parsed <= 0) return;
    setTempExtraList((prev) => [
      ...prev,
      {
        id: `new_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: newExtraName.trim(),
        amount: Math.round(parsed),
        status: 'ACTIVE',
        reject_reason: null,
      },
    ]);
    setNewExtraName('');
    setNewExtraAmount('');
  };

  const handleDeleteTempExtra = (id: string) => {
    const item = tempExtraList.find((x) => x.id === id);
    if (!item) return;

    if (item.status === 'REJECTED') {
      setTempExtraList((prev) => prev.filter((x) => x.id !== id));
      return;
    }

    const reason = prompt(
      'Nhập lý do từ chối/xóa khoản này (gia sư sẽ nhìn thấy lý do này):',
      'Không hợp lệ'
    );
    if (reason === null) return;

    setTempExtraList((prev) =>
      prev.map((x) =>
        x.id === id
          ? { ...x, status: 'REJECTED', reject_reason: reason.trim() || 'Không hợp lệ' }
          : x
      )
    );
  };

  const handleRestoreTempExtra = (id: string) => {
    setTempExtraList((prev) =>
      prev.map((x) => (x.id === id ? { ...x, status: 'ACTIVE', reject_reason: null } : x))
    );
  };

  const handleSaveExtraIncomes = async () => {
    setIsSavingExtra(true);
    try {
      const res = await fetch('/api/admin/dashboard', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: targetUser.id,
          year,
          month,
          items: tempExtraList,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Lỗi khi cập nhật.');

      onSaved(targetUser.id, year, month, (data.items || []) as AdminExtraIncome[]);
      alert('Cập nhật khoản thu nhập thêm thành công!');
    } catch (err: unknown) {
      alert('Lỗi khi lưu dữ liệu: ' + (err instanceof Error ? err.message : String(err)));
    } finally {
      setIsSavingExtra(false);
    }
  };

  return (
    <div className={styles.modalOverlay} onClick={onClose}>
      <div
        className={styles.modalContent}
        onClick={(e) => e.stopPropagation()}
        style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}
      >
        <button type="button" className={styles.closeBtn} onClick={onClose} title="Đóng">
          ✕
        </button>

        <div>
          <h3 className={adminStyles.sectionTitle} style={{ fontSize: '18px', marginBottom: '4px' }}>
            Chi tiết khoản thêm
          </h3>
          <p className={adminStyles.adminSubtitle}>
            {targetUser.full_name || 'Giáo viên'} • Tháng {month}/{year}
          </p>
        </div>

        <form
          onSubmit={handleAddTempExtra}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            padding: '12px',
            border: '1px solid var(--border)',
            borderRadius: '16px',
            backgroundColor: 'var(--muted)',
          }}
        >
          <span style={sectionLabelStyle}>Thêm khoản mới</span>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <input
              type="text"
              placeholder="Tên khoản (VD: Phụ cấp, Thưởng...)"
              value={newExtraName}
              onChange={(e) => setNewExtraName(e.target.value)}
              className={adminStyles.searchInput}
              style={{ flex: 1, minWidth: '150px', fontSize: '13px', padding: '6px 12px' }}
            />
            <input
              type="number"
              min={1}
              placeholder="Số tiền..."
              value={newExtraAmount}
              onChange={(e) => setNewExtraAmount(e.target.value)}
              className={adminStyles.searchInput}
              style={{ width: '100px', fontSize: '13px', padding: '6px 12px' }}
            />
            <button
              type="submit"
              style={{
                padding: '6px 14px',
                backgroundColor: 'var(--primary, #735BF2)',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '600',
                fontSize: '13px',
              }}
            >
              Thêm
            </button>
          </div>
        </form>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            maxHeight: '240px',
            overflowY: 'auto',
            paddingRight: '4px',
          }}
        >
          <span style={sectionLabelStyle}>Danh sách ({tempExtraList.length})</span>
          {tempExtraList.length === 0 ? (
            <p
              style={{
                fontStyle: 'italic',
                fontSize: '13px',
                color: 'var(--muted-foreground)',
                textAlign: 'center',
                margin: '20px 0',
              }}
            >
              Chưa có khoản thu nhập thêm nào được ghi nhận.
            </p>
          ) : (
            tempExtraList.map((item, idx) => {
              const isRejected = item.status === 'REJECTED';
              const rejectedStyle = isRejected
                ? { textDecoration: 'line-through', color: '#ff3b30' }
                : undefined;

              return (
                <div
                  key={item.id || idx}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    padding: '8px',
                    border: isRejected ? '1px dashed #ff3b30' : '1px solid var(--border)',
                    borderRadius: '8px',
                    backgroundColor: isRejected ? 'rgba(255, 59, 48, 0.05)' : 'transparent',
                  }}
                >
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input
                      type="text"
                      value={item.name}
                      disabled={isRejected}
                      onChange={(e) => {
                        const updated = [...tempExtraList];
                        updated[idx] = { ...updated[idx], name: e.target.value };
                        setTempExtraList(updated);
                      }}
                      className={adminStyles.searchInput}
                      style={{ flex: 1, minWidth: '100px', fontSize: '13.5px', padding: '6px 12px', ...rejectedStyle }}
                    />
                    <input
                      type="number"
                      value={item.amount}
                      disabled={isRejected}
                      onChange={(e) => {
                        const updated = [...tempExtraList];
                        updated[idx] = { ...updated[idx], amount: Number(e.target.value) };
                        setTempExtraList(updated);
                      }}
                      className={adminStyles.searchInput}
                      style={{ width: '110px', minWidth: '110px', fontSize: '13.5px', padding: '6px 12px', ...rejectedStyle }}
                    />
                    {isRejected ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleRestoreTempExtra(item.id)}
                          style={outlineBtnStyle('#00B383', 'rgba(0, 179, 131, 0.2)')}
                        >
                          Khôi phục
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTempExtra(item.id)}
                          style={outlineBtnStyle('#ff3b30', 'rgba(255, 59, 48, 0.2)')}
                        >
                          Xóa hẳn
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleDeleteTempExtra(item.id)}
                        style={outlineBtnStyle('var(--red, #ff3b30)', 'rgba(255, 59, 48, 0.2)')}
                      >
                        Xóa
                      </button>
                    )}
                  </div>
                  {isRejected && (
                    <span style={{ fontSize: '11px', color: '#ff3b30', fontStyle: 'italic', marginLeft: '4px' }}>
                      Lý do xóa: {item.reject_reason || 'Không hợp lệ'}
                    </span>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div
          style={{
            display: 'flex',
            gap: '12px',
            borderTop: '1px solid var(--border)',
            paddingTop: '16px',
            marginTop: '4px',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              flex: 1,
              padding: '10px',
              borderRadius: '12px',
              border: '1px solid var(--border)',
              backgroundColor: 'transparent',
              color: 'var(--foreground)',
              cursor: 'pointer',
              fontWeight: '600',
              fontSize: '14px',
            }}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleSaveExtraIncomes}
            disabled={isSavingExtra}
            style={{
              flex: 1,
              padding: '10px',
              borderRadius: '12px',
              border: 'none',
              backgroundColor: 'var(--primary, #735BF2)',
              color: '#fff',
              cursor: 'pointer',
              fontWeight: '600',
              fontSize: '14px',
              boxShadow: '0 4px 12px rgba(115, 91, 242, 0.2)',
            }}
          >
            {isSavingExtra ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </div>
      </div>
    </div>
  );
}
