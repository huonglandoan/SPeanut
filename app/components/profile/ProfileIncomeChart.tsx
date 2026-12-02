'use client';

import React, { useMemo, useState } from 'react';
import { BarChart3, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  calculateMonthlyPayroll,
  type CalendarBundle,
  type ExtraIncomeRecord,
} from '@/lib/payroll';
import styles from './ProfileIncomeChart.module.css';

interface ProfileIncomeChartProps {
  bundle: CalendarBundle;
  extraIncomes: ExtraIncomeRecord[];
  loading: boolean;
}

interface MonthDatum {
  key: string;
  year: number;
  month: number;
  shortLabel: string;
  totalIncome: number;
  teachingSalary: number;
  extraIncomeTotal: number;
  totalSessions: number;
  isCurrentMonth: boolean;
}

function formatCompactMoney(amount: number): string {
  if (amount <= 0) return '0';
  if (amount >= 1_000_000) {
    const m = amount / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1).replace(/\.0$/, '')}tr`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return `${amount}`;
}

export default function ProfileIncomeChart({
  bundle,
  extraIncomes,
  loading,
}: ProfileIncomeChartProps) {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const [rangeMode, setRangeMode] = useState<'6M' | 'YEAR'>('6M');
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedKey, setSelectedKey] = useState<string>(
    `${currentYear}-${String(currentMonth).padStart(2, '0')}`
  );

  const monthPoints = useMemo<MonthDatum[]>(() => {
    const targets: Array<{ year: number; month: number }> = [];

    if (rangeMode === '6M') {
      for (let offset = -5; offset <= 0; offset++) {
        const d = new Date(currentYear, currentMonth - 1 + offset, 1);
        targets.push({ year: d.getFullYear(), month: d.getMonth() + 1 });
      }
    } else {
      for (let m = 1; m <= 12; m++) {
        targets.push({ year: selectedYear, month: m });
      }
    }

    return targets.map(({ year, month }) => {
      const monthExtras = extraIncomes.filter((item) => item.year === year && item.month === month);
      const payroll = calculateMonthlyPayroll({
        bundle,
        year,
        month,
        extraIncomes: monthExtras,
      });
      return {
        key: `${year}-${String(month).padStart(2, '0')}`,
        year,
        month,
        shortLabel: `T${month}`,
        totalIncome: payroll.totalIncome,
        teachingSalary: payroll.teachingSalary,
        extraIncomeTotal: payroll.extraIncomeTotal,
        totalSessions: payroll.totalSessions,
        isCurrentMonth: year === currentYear && month === currentMonth,
      };
    });
  }, [rangeMode, selectedYear, bundle, extraIncomes, currentYear, currentMonth]);

  const summary = useMemo(() => {
    const totalIncome = monthPoints.reduce((s, p) => s + p.totalIncome, 0);
    const totalSessions = monthPoints.reduce((s, p) => s + p.totalSessions, 0);
    const activeMonths = monthPoints.filter((p) => p.totalIncome > 0 || p.totalSessions > 0).length;
    const avgIncome = activeMonths > 0 ? Math.round(totalIncome / activeMonths) : 0;
    const maxIncome = monthPoints.reduce((max, p) => Math.max(max, p.totalIncome), 0);
    return { totalIncome, totalSessions, avgIncome, maxIncome };
  }, [monthPoints]);

  const activePoint = useMemo(() => {
    const exact = monthPoints.find((p) => p.key === selectedKey);
    if (exact) return exact;
    const current = monthPoints.find((p) => p.isCurrentMonth);
    if (current) return current;
    const latestWithData = [...monthPoints].reverse().find((p) => p.totalIncome > 0);
    return latestWithData || monthPoints[monthPoints.length - 1];
  }, [monthPoints, selectedKey]);

  const colsCount = monthPoints.length;

  return (
    <section className={styles.chartCard} aria-label="Biểu đồ thu nhập theo tháng">
      <div className={styles.headerRow}>
        <div className={styles.titleGroup}>
          <span className={styles.titleIcon}>
            <BarChart3 size={16} />
          </span>
          <h3 className={styles.titleText}>Biểu đồ thu nhập</h3>
        </div>

        <div className={styles.controlsRow}>
          <div className={styles.modeTabs}>
            <button
              type="button"
              className={rangeMode === '6M' ? styles.modeBtnActive : styles.modeBtn}
              onClick={() => setRangeMode('6M')}
            >
              6 tháng
            </button>
            <button
              type="button"
              className={rangeMode === 'YEAR' ? styles.modeBtnActive : styles.modeBtn}
              onClick={() => setRangeMode('YEAR')}
            >
              Cả năm
            </button>
          </div>

          {rangeMode === 'YEAR' && (
            <div className={styles.yearNav}>
              <button
                type="button"
                className={styles.yearArrowBtn}
                onClick={() => setSelectedYear((y) => y - 1)}
                aria-label="Năm trước"
              >
                <ChevronLeft size={14} />
              </button>
              <span>{selectedYear}</span>
              <button
                type="button"
                className={styles.yearArrowBtn}
                onClick={() => setSelectedYear((y) => y + 1)}
                aria-label="Năm sau"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className={styles.kpiGrid}>
        <div className={styles.kpiBox}>
          <span className={styles.kpiLabel}>
            {rangeMode === '6M' ? 'Tổng 6 tháng' : `Tổng năm ${selectedYear}`}
          </span>
          <span className={`${styles.kpiValue} ${styles.kpiAccent}`}>
            {loading ? '...' : formatCompactMoney(summary.totalIncome)}
          </span>
        </div>
        <div className={styles.kpiBox}>
          <span className={styles.kpiLabel}>TB / tháng</span>
          <span className={styles.kpiValue}>
            {loading ? '...' : formatCompactMoney(summary.avgIncome)}
          </span>
        </div>
        <div className={styles.kpiBox}>
          <span className={styles.kpiLabel}>Tổng buổi</span>
          <span className={styles.kpiValue}>{loading ? '...' : `${summary.totalSessions}b`}</span>
        </div>
      </div>

      <div
        className={styles.barsStage}
        style={{ gridTemplateColumns: `repeat(${colsCount}, minmax(0, 1fr))` }}
      >
        {monthPoints.map((pt) => {
          const isSelected = activePoint?.key === pt.key;
          const heightPct =
            summary.maxIncome > 0 && pt.totalIncome > 0
              ? Math.max(8, Math.round((pt.totalIncome / summary.maxIncome) * 100))
              : 4;
          const fillClasses = [
            styles.barFill,
            pt.totalIncome <= 0 ? styles.barFillEmpty : '',
            pt.isCurrentMonth && !isSelected && pt.totalIncome > 0 ? styles.barFillCurrent : '',
            isSelected ? styles.barFillSelected : '',
          ]
            .filter(Boolean)
            .join(' ');

          return (
            <button
              key={pt.key}
              type="button"
              className={styles.barCol}
              onClick={() => setSelectedKey(pt.key)}
              title={`Tháng ${pt.month}/${pt.year}: ${pt.totalIncome.toLocaleString()}đ (${pt.totalSessions} buổi)`}
            >
              <span
                className={`${styles.barTopValue} ${
                  isSelected ? styles.barTopValueSelected : ''
                }`}
              >
                {rangeMode === '6M' || isSelected
                  ? formatCompactMoney(pt.totalIncome)
                  : pt.totalIncome > 0 && pt.totalIncome === summary.maxIncome
                    ? formatCompactMoney(pt.totalIncome)
                    : ''}
              </span>
              <div className={styles.barTrack}>
                <div className={fillClasses} style={{ height: `${heightPct}%` }} />
              </div>
              <span
                className={`${styles.barLabel} ${isSelected ? styles.barLabelSelected : ''}`}
              >
                {pt.shortLabel}
              </span>
            </button>
          );
        })}
      </div>

      {activePoint && (
        <div className={styles.detailStrip}>
          <div className={styles.detailLeft}>
            <span className={styles.detailTitle}>
              Tháng {activePoint.month}/{activePoint.year} · {activePoint.totalSessions} buổi
            </span>
            <span className={styles.detailSub}>
              Lương dạy: {activePoint.teachingSalary.toLocaleString()}đ
              {activePoint.extraIncomeTotal > 0
                ? ` · Thu thêm: ${activePoint.extraIncomeTotal.toLocaleString()}đ`
                : ''}
            </span>
          </div>
          <span className={styles.detailAmount}>
            {activePoint.totalIncome.toLocaleString()}đ
          </span>
        </div>
      )}
    </section>
  );
}
