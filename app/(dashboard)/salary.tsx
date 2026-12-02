'use client';

import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Copy, MessageSquareText, Wallet } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { calculateMonthlyPayroll } from '@/lib/payroll';
import styles from '../styles/Salary.module.css';
import { createExtraIncome, deleteExtraIncome } from '../services/extraIncomes';
import { SkeletonCard } from '../components/Loader';
import { useAppData } from '../components/AppDataContext';
import ClassBreakdownCard from '../components/salary/ClassBreakdownCard';
import ExtraIncomeSection from '../components/salary/ExtraIncomeSection';
import { buildMonthlyReportMessage } from '../components/salary/reportMessage';
import {
  MONTHS,
  type AuditLogItem,
  type ExtraIncomeLegacyDiffItem,
} from '../components/salary/types';

interface SalaryViewProps {
  activeNav: number;
  year: number;
  setYear: React.Dispatch<React.SetStateAction<number>>;
  month: number;
  setMonth: React.Dispatch<React.SetStateAction<number>>;
}

export default function SalaryView({
  activeNav,
  year,
  setYear,
  month,
  setMonth,
}: SalaryViewProps) {
  const {
    calendarBundle,
    calendarLoading: loading,
    calendarError: error,
    refreshCalendar,
    extraIncomes: allExtraIncomes,
    setExtraIncomes,
    refreshExtraIncomes,
    profile,
    refreshProfile,
  } = useAppData();

  const [extraName, setExtraName] = useState('');
  const [extraAmount, setExtraAmount] = useState('');
  const [submittingExtra, setSubmittingExtra] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [expandedClassKeys, setExpandedClassKeys] = useState<Record<string, boolean>>({});
  const [copiedMessage, setCopiedMessage] = useState(false);

  useEffect(() => {
    if (activeNav !== 2) return;
    refreshCalendar();
    refreshExtraIncomes();
    if (!profile?.id) refreshProfile();
  }, [activeNav, profile?.id, refreshCalendar, refreshExtraIncomes, refreshProfile]);

  useEffect(() => {
    if (activeNav !== 2 || !profile?.id) return;
    let cancelled = false;
    async function loadAuditLogs() {
      if (!profile?.id) return;
      try {
        const fourteenDaysAgo = new Date();
        fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);
        const { data: logs } = await supabase
          .from('admin_audit_logs')
          .select('*')
          .eq('target_user_id', profile.id)
          .gte('created_at', fourteenDaysAgo.toISOString())
          .order('created_at', { ascending: false });
        if (!cancelled && logs) setAuditLogs(logs as AuditLogItem[]);
      } catch (err) {
        console.error('Lỗi tải audit logs:', err);
      }
    }
    loadAuditLogs();
    return () => {
      cancelled = true;
    };
  }, [activeNav, profile?.id]);

  const monthExtraIncomes = useMemo(
    () => allExtraIncomes.filter((item) => item.year === year && item.month === month),
    [allExtraIncomes, year, month]
  );

  const stats = useMemo(
    () =>
      calculateMonthlyPayroll({
        bundle: calendarBundle,
        year,
        month,
        extraIncomes: monthExtraIncomes,
      }),
    [calendarBundle, year, month, monthExtraIncomes]
  );

  const dbKey = `${year}_${month}`;
  const deletedByAdminIncomes = useMemo(() => {
    const deletedItems: ExtraIncomeLegacyDiffItem[] = [];
    const seenIds = new Set<string>();
    const currentIds = new Set(monthExtraIncomes.map((item) => item.id || item.name));

    auditLogs.forEach((log) => {
      const oldList = log.old_value?.[dbKey] || [];
      const newList = log.new_value?.[dbKey] || [];
      [...oldList, ...newList].forEach((item) => {
        const itemId = item.id || item.name;
        if (!itemId || seenIds.has(itemId)) return;
        seenIds.add(itemId);
        const inOld = oldList.some((x) => (x.id || x.name) === itemId);
        const inNew = newList.some((x) => (x.id || x.name) === itemId);
        if (inOld && !inNew && !currentIds.has(itemId)) {
          const deletedItem = oldList.find((x) => (x.id || x.name) === itemId);
          if (deletedItem) deletedItems.push(deletedItem);
        }
      });
    });

    return deletedItems;
  }, [dbKey, monthExtraIncomes, auditLogs]);

  const handleAddExtraIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = Number(extraAmount);
    if (!extraName.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) return;

    setSubmittingExtra(true);
    try {
      const created = await createExtraIncome({
        year,
        month,
        name: extraName.trim(),
        amount: Math.round(parsedAmount),
      });
      setExtraIncomes((prev) => [...prev, created]);
      setExtraName('');
      setExtraAmount('');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Không thể lưu khoản thu thêm.');
    } finally {
      setSubmittingExtra(false);
    }
  };

  const handleDeleteExtraIncome = async (id: string) => {
    const snapshot = allExtraIncomes;
    setExtraIncomes((prev) => prev.filter((item) => item.id !== id));
    try {
      await deleteExtraIncome(id);
    } catch (err) {
      setExtraIncomes(snapshot);
      alert(err instanceof Error ? err.message : 'Không thể xóa khoản thu thêm.');
    }
  };

  const reportMessage = useMemo(
    () => buildMonthlyReportMessage(month, stats.classSummaries),
    [month, stats.classSummaries]
  );

  const handleCopyReportMessage = async () => {
    if (!reportMessage) return;
    try {
      await navigator.clipboard.writeText(reportMessage);
      setCopiedMessage(true);
      setTimeout(() => setCopiedMessage(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = reportMessage;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedMessage(true);
      setTimeout(() => setCopiedMessage(false), 2000);
    }
  };

  const prevMonth = () => {
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth(month - 1);
    }
  };

  const nextMonth = () => {
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth(month + 1);
    }
  };

  return (
    <div className={styles.salaryWrapper}>
      <section className={styles.monthHeader} aria-label="Month selection">
        <button className={styles.iconBtn} onClick={prevMonth} aria-label="Previous month">
          <ChevronLeft />
        </button>
        <div className={styles.monthLabel}>
          <h2 className={styles.monthName}>{MONTHS[month - 1]}</h2>
          <p className={styles.monthYear}>Năm {year}</p>
        </div>
        <button className={styles.iconBtn} onClick={nextMonth} aria-label="Next month">
          <ChevronRight />
        </button>
      </section>

      <section className={styles.balanceCard} aria-label="Monthly earnings summary">
        <div className={styles.balanceHeader}>
          <span className={styles.balanceLabel}>Tổng nhận ước tính</span>
          <Wallet className={styles.walletIcon} />
        </div>
        <h3 className={styles.balanceAmount}>{stats.totalIncome.toLocaleString()}đ</h3>
        <p className={styles.balanceSub}>
          (Lương: {stats.teachingSalary.toLocaleString()}đ • Thưởng:{' '}
          {stats.extraIncomeTotal.toLocaleString()}đ)
        </p>
      </section>

      <section className={styles.statsGrid} aria-label="Teaching metrics">
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Buổi tính lương</span>
          <span className={styles.statValue} style={{ color: '#00B383' }}>
            {stats.totalSessions} buổi
          </span>
        </div>
        <div className={styles.statCard}>
          <span className={styles.statLabel}>Buổi nghỉ (Off)</span>
          <span className={styles.statValue} style={{ color: '#FF3B30' }}>
            {stats.cancelledSessionsCount} buổi
          </span>
        </div>
      </section>

      <section aria-labelledby="class-breakdown-heading">
        <h4 id="class-breakdown-heading" className={styles.sectionTitle}>
          Phân tích theo lớp học
        </h4>
        <div className={styles.summaryList}>
          {loading && calendarBundle.classes.length === 0 ? (
            <>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </>
          ) : error ? (
            <p className={styles.noDataText} style={{ color: '#FF3B30' }}>
              Có lỗi xảy ra: {error}
            </p>
          ) : stats.classSummaries.length > 0 ? (
            stats.classSummaries.map((cls) => (
              <ClassBreakdownCard
                key={cls.classKey}
                cls={cls}
                isExpanded={!!expandedClassKeys[cls.classKey]}
                onToggleExpand={() =>
                  setExpandedClassKeys((prev) => ({
                    ...prev,
                    [cls.classKey]: !prev[cls.classKey],
                  }))
                }
                sessionLog={stats.sessionLog}
              />
            ))
          ) : (
            <p className={styles.noDataText}>Không có lịch dạy trong tháng này.</p>
          )}
        </div>
      </section>

      <ExtraIncomeSection
        extraName={extraName}
        extraAmount={extraAmount}
        submitting={submittingExtra}
        onNameChange={setExtraName}
        onAmountChange={setExtraAmount}
        onAddExtraIncome={handleAddExtraIncome}
        onDeleteExtraIncome={handleDeleteExtraIncome}
        extraIncomes={monthExtraIncomes}
        deletedByAdminIncomes={deletedByAdminIncomes}
      />

      <section aria-label="Message copy section">
        <div className={styles.exportCard}>
          <div className={styles.exportCardLeft}>
            <MessageSquareText className={styles.exportCardIcon} />
            <div className={styles.exportCardMeta}>
              <span className={styles.exportCardTitle}>Tin nhắn báo số buổi tháng {month}</span>
              <p className={styles.exportCardDesc}>
                {loading
                  ? 'Đang tổng hợp số buổi...'
                  : reportMessage || 'Không có buổi dạy tính lương trong tháng này'}
              </p>
            </div>
          </div>
          {!loading && !error && reportMessage && (
            <button
              type="button"
              onClick={handleCopyReportMessage}
              className={styles.exportBtn}
            >
              {copiedMessage ? (
                <>
                  <Check size={15} />
                  Đã sao chép
                </>
              ) : (
                <>
                  <Copy size={15} />
                  Sao chép
                </>
              )}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
