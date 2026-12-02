'use client';

import React from 'react';
import type { ExtraIncomeRecord } from '@/lib/payroll';
import sectionHeaderStyles from '../../styles/Salary.module.css';
import styles from './ExtraIncomeSection.module.css';
import type { ExtraIncomeLegacyDiffItem } from './types';

interface ExtraIncomeSectionProps {
  extraName: string;
  extraAmount: string;
  submitting: boolean;
  onNameChange: (val: string) => void;
  onAmountChange: (val: string) => void;
  onAddExtraIncome: (e: React.FormEvent) => void;
  onDeleteExtraIncome: (id: string) => void;
  extraIncomes: ExtraIncomeRecord[];
  deletedByAdminIncomes: ExtraIncomeLegacyDiffItem[];
}

export default function ExtraIncomeSection({
  extraName,
  extraAmount,
  submitting,
  onNameChange,
  onAmountChange,
  onAddExtraIncome,
  onDeleteExtraIncome,
  extraIncomes,
  deletedByAdminIncomes,
}: ExtraIncomeSectionProps) {
  return (
    <section aria-labelledby="extra-income-heading">
      <h4 id="extra-income-heading" className={sectionHeaderStyles.sectionTitle}>
        Các khoản thu thêm khác
      </h4>
      <div className={styles.extraIncomeSection}>
        <form onSubmit={onAddExtraIncome} className={styles.extraForm}>
          <input
            type="text"
            placeholder="Nội dung thu thêm (VD: Phụ cấp, thưởng...)"
            value={extraName}
            onChange={(e) => onNameChange(e.target.value)}
            className={styles.extraInput}
            disabled={submitting}
            required
          />
          <input
            type="number"
            min={1}
            step={1}
            placeholder="Số tiền (đ)..."
            value={extraAmount}
            onChange={(e) => onAmountChange(e.target.value)}
            className={styles.extraInputAmount}
            disabled={submitting}
            required
          />
          <button type="submit" className={styles.extraAddBtn} disabled={submitting}>
            {submitting ? '...' : 'Thêm'}
          </button>
        </form>

        <div className={styles.extraList}>
          {extraIncomes.length === 0 && deletedByAdminIncomes.length === 0 ? (
            <p className={styles.extraEmptyText}>Chưa có khoản thu thêm nào trong tháng này.</p>
          ) : (
            <>
              {extraIncomes.map((item) => {
                const isRejected = item.status === 'REJECTED';
                return (
                  <div
                    key={item.id}
                    className={styles.extraItem}
                    style={
                      isRejected ? { opacity: 0.75, borderLeft: '3px solid #ff3b30' } : undefined
                    }
                  >
                    <div
                      className={styles.extraItemLeft}
                      style={
                        isRejected
                          ? { textDecoration: 'line-through', color: '#ff3b30' }
                          : undefined
                      }
                    >
                      <span className={styles.extraItemName}>{item.name}</span>
                    </div>
                    <div className={styles.extraItemRight}>
                      <span
                        className={styles.extraItemAmount}
                        style={
                          isRejected
                            ? {
                                textDecoration: 'line-through',
                                color: '#ff3b30',
                                marginRight: '8px',
                              }
                            : undefined
                        }
                      >
                        +{item.amount.toLocaleString()}đ
                      </span>
                      {isRejected ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '11px', color: '#ff3b30', fontWeight: 'bold' }}>
                            (Admin xóa: {item.reject_reason || 'Không hợp lệ'})
                          </span>
                          <button
                            type="button"
                            onClick={() => onDeleteExtraIncome(item.id)}
                            className={styles.extraDelBtn}
                            title="Xóa hẳn khỏi giao diện"
                            style={{ color: '#ff3b30' }}
                          >
                            Xóa
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onDeleteExtraIncome(item.id)}
                          className={styles.extraDelBtn}
                          title="Xóa"
                        >
                          Xóa
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {deletedByAdminIncomes.map((item) => (
                <div
                  key={item.id || item.name}
                  className={styles.extraItem}
                  style={{ opacity: 0.75, borderLeft: '3px solid #ff3b30' }}
                >
                  <div
                    className={styles.extraItemLeft}
                    style={{ textDecoration: 'line-through', color: '#ff3b30' }}
                  >
                    <span className={styles.extraItemName}>{item.name}</span>
                  </div>
                  <div className={styles.extraItemRight}>
                    <span
                      className={styles.extraItemAmount}
                      style={{
                        textDecoration: 'line-through',
                        color: '#ff3b30',
                        marginRight: '8px',
                      }}
                    >
                      +{item.amount.toLocaleString()}đ
                    </span>
                    <span style={{ fontSize: '11px', color: '#ff3b30', fontWeight: 'bold' }}>
                      (Admin xóa)
                    </span>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
