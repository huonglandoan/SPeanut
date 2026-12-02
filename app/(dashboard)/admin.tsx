'use client';

import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Calendar, User, Wallet } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import styles from '../styles/Admin.module.css';
import AdminAuditLogsTab from '../components/admin/AdminAuditLogsTab';
import AdminClassesTab from '../components/admin/AdminClassesTab';
import AdminExtraIncomeModal from '../components/admin/AdminExtraIncomeModal';
import AdminHeader from '../components/admin/AdminHeader';
import AdminPayrollTab from '../components/admin/AdminPayrollTab';
import AdminTeachersTab from '../components/admin/AdminTeachersTab';
import {
  computeUserSalariesMap,
  groupTypicalClasses,
} from '../components/admin/adminUtils';
import type {
  AdminClass,
  AdminExtraIncome,
  AdminOverride,
  AdminRate,
  AdminSchedule,
  AdminUser,
  AuditLogRecord,
} from '../components/admin/types';

interface AdminDashboardProps {
  onLogout: () => void;
}

export default function AdminDashboardView({ onLogout }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<'classes' | 'teachers' | 'payroll' | 'audit_logs'>(
    'payroll'
  );
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [month, setMonth] = useState<number>(new Date().getMonth() + 1);

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [auditLoading, setAuditLoading] = useState<boolean>(false);
  const [classes, setClasses] = useState<AdminClass[]>([]);
  const [classRates, setClassRates] = useState<AdminRate[]>([]);
  const [schedules, setSchedules] = useState<AdminSchedule[]>([]);
  const [overrides, setOverrides] = useState<AdminOverride[]>([]);
  const [extraIncomes, setExtraIncomes] = useState<AdminExtraIncome[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedExtraUserId, setSelectedExtraUserId] = useState<string | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [hiddenUserIds, setHiddenUserIds] = useState<string[]>([]);
  const [hiddenClassKeys, setHiddenClassKeys] = useState<string[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const savedUsers = localStorage.getItem('speanut_admin_hidden_users');
      const savedClasses = localStorage.getItem('speanut_admin_hidden_classes');
      if (savedUsers) setHiddenUserIds(JSON.parse(savedUsers) as string[]);
      if (savedClasses) setHiddenClassKeys(JSON.parse(savedClasses) as string[]);
      const customName = localStorage.getItem('speanut_config_company_name');
      if (customName) {
        document.title = `${customName} - Admin Dashboard`;
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    async function fetchAdminData() {
      try {
        setLoading(true);
        const res = await fetch('/api/admin/dashboard', { credentials: 'same-origin' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Không thể tải dữ liệu admin.');

        const filteredUsers = ((data.users || []) as AdminUser[]).filter(
          (u) => u.email !== 'admin@speanut.com' && u.email !== '111111@speanut.com'
        );
        setUsers(filteredUsers);
        setClasses((data.classes || []) as AdminClass[]);
        setClassRates((data.class_rates || []) as AdminRate[]);
        setSchedules((data.class_schedules || []) as AdminSchedule[]);
        setOverrides((data.session_overrides || []) as AdminOverride[]);
        setExtraIncomes((data.extra_incomes || []) as AdminExtraIncome[]);
        setError(null);

        let localHiddenUsers: string[] = [];
        if (typeof window !== 'undefined') {
          const savedUsers = localStorage.getItem('speanut_admin_hidden_users');
          if (savedUsers) localHiddenUsers = JSON.parse(savedUsers) as string[];
        }
        const visibleOnes = filteredUsers.filter((u) => !localHiddenUsers.includes(u.id));
        if (visibleOnes.length > 0) setSelectedUserId(visibleOnes[0].id);
        else if (filteredUsers.length > 0) setSelectedUserId(filteredUsers[0].id);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Lỗi hệ thống khi tải dữ liệu.');
      } finally {
        setLoading(false);
      }
    }
    fetchAdminData();
  }, []);

  useEffect(() => {
    if (activeTab !== 'audit_logs') return;
    async function fetchAuditLogs() {
      try {
        setAuditLoading(true);
        const res = await fetch('/api/admin/audit-logs', { credentials: 'same-origin' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Không thể tải nhật ký hoạt động.');
        setAuditLogs(data as AuditLogRecord[]);
      } catch (err) {
        console.error('Lỗi khi tải nhật ký hoạt động:', err);
      } finally {
        setAuditLoading(false);
      }
    }
    fetchAuditLogs();
  }, [activeTab]);

  const handleHideTeacher = (userId: string, userName: string) => {
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn ẩn giáo viên "${userName}" khỏi danh sách hiển thị không? \n(Dữ liệu gốc trên database vẫn được giữ nguyên)`
      )
    ) {
      return;
    }
    const updated = [...hiddenUserIds, userId];
    setHiddenUserIds(updated);
    localStorage.setItem('speanut_admin_hidden_users', JSON.stringify(updated));
    if (selectedUserId === userId) {
      const visibleOnes = users.filter((u) => u.id !== userId && !updated.includes(u.id));
      setSelectedUserId(visibleOnes.length > 0 ? visibleOnes[0].id : null);
    }
  };

  const handleHideClass = (classKey: string, className: string) => {
    if (
      !window.confirm(
        `Bạn có chắc chắn muốn ẩn lớp "${className}" khỏi danh sách hiển thị không? \n(Dữ liệu gốc trên database vẫn được giữ nguyên)`
      )
    ) {
      return;
    }
    const updated = [...hiddenClassKeys, classKey];
    setHiddenClassKeys(updated);
    localStorage.setItem('speanut_admin_hidden_classes', JSON.stringify(updated));
  };

  const handleResetHidden = () => {
    if (window.confirm('Bạn có muốn hiển thị lại toàn bộ giáo viên và lớp học đã ẩn không?')) {
      setHiddenUserIds([]);
      setHiddenClassKeys([]);
      localStorage.removeItem('speanut_admin_hidden_users');
      localStorage.removeItem('speanut_admin_hidden_classes');
    }
  };

  const handleSwitchToDemoUser = async () => {
    try {
      await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'demo' }),
      });
      window.location.href = '/dashboard';
    } catch (e) {
      console.error(e);
    }
  };

  const handleLogout = async () => {
    if (typeof document !== 'undefined') {
      document.cookie = 'google_provider_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
      document.cookie =
        'google_provider_refresh_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
    }
    await supabase.auth.signOut();
    onLogout();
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

  const typicalClasses = useMemo(
    () => groupTypicalClasses(classes, classRates, schedules, hiddenClassKeys, hiddenUserIds),
    [classes, classRates, schedules, hiddenClassKeys, hiddenUserIds]
  );

  const teacherTypicalClasses = useMemo(() => {
    if (!selectedUserId) return [];
    return typicalClasses.filter((c) => (c.teacherIds || [c.user_id]).includes(selectedUserId));
  }, [typicalClasses, selectedUserId]);

  const visibleUsers = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return users
      .filter((u) => !hiddenUserIds.includes(u.id))
      .filter((u) => {
        if (!query) return true;
        return (
          (u.full_name || '').toLowerCase().includes(query) ||
          (u.email || '').toLowerCase().includes(query)
        );
      });
  }, [users, hiddenUserIds, searchQuery]);

  const userSalaries = useMemo(
    () =>
      computeUserSalariesMap(
        visibleUsers,
        year,
        month,
        classes,
        classRates,
        schedules,
        overrides,
        extraIncomes
      ),
    [visibleUsers, year, month, classes, classRates, schedules, overrides, extraIncomes]
  );

  const selectedUser = useMemo(
    () => visibleUsers.find((u) => u.id === selectedUserId) || null,
    [visibleUsers, selectedUserId]
  );

  const extraModalUser = useMemo(
    () => users.find((u) => u.id === selectedExtraUserId) || null,
    [users, selectedExtraUserId]
  );

  const extraModalInitialItems = useMemo(() => {
    if (!extraModalUser) return [];
    return extraIncomes.filter(
      (item) =>
        item.user_id === extraModalUser.id && item.year === year && item.month === month
    );
  }, [extraIncomes, extraModalUser, year, month]);

  return (
    <div className={styles.adminWrapper}>
      <AdminHeader
        year={year}
        month={month}
        hiddenCount={hiddenUserIds.length + hiddenClassKeys.length}
        onPrevMonth={prevMonth}
        onNextMonth={nextMonth}
        onResetHidden={handleResetHidden}
        onSwitchToDemoUser={handleSwitchToDemoUser}
        onLogout={handleLogout}
      />

      <nav className={styles.tabContainer} aria-label="Tab navigation">
        <button
          className={`${styles.tabBtn} ${activeTab === 'payroll' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('payroll')}
        >
          <Wallet size={16} style={{ marginRight: '6px', display: 'inline', verticalAlign: 'middle' }} />
          Bảng lương theo tháng
        </button>
        <button
          className={`${styles.tabBtn} ${activeTab === 'teachers' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('teachers')}
        >
          <User size={16} style={{ marginRight: '6px', display: 'inline', verticalAlign: 'middle' }} />
          Giáo viên
        </button>
        <button
          className={`${styles.tabBtn} ${activeTab === 'classes' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('classes')}
        >
          <BookOpen size={16} style={{ marginRight: '6px', display: 'inline', verticalAlign: 'middle' }} />
          Danh sách lớp hiện có
        </button>
        <button
          className={`${styles.tabBtn} ${activeTab === 'audit_logs' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('audit_logs')}
        >
          <Calendar size={16} style={{ marginRight: '6px', display: 'inline', verticalAlign: 'middle' }} />
          Lịch sử hoạt động
        </button>
      </nav>

      {error ? (
        <div
          className={styles.emptyState}
          style={{ borderColor: 'var(--red, #ff3b30)', color: 'var(--red, #ff3b30)' }}
        >
          <p className={styles.emptyText}>{error}</p>
        </div>
      ) : loading ? (
        <div className={styles.emptyState}>
          <p className={styles.emptyText}>Đang tải dữ liệu quản trị...</p>
        </div>
      ) : (
        <main>
          {activeTab === 'payroll' && (
            <AdminPayrollTab
              year={year}
              month={month}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              visibleUsers={visibleUsers}
              userSalaries={userSalaries}
              onOpenExtraModal={(u) => setSelectedExtraUserId(u.id)}
            />
          )}

          {activeTab === 'teachers' && (
            <AdminTeachersTab
              year={year}
              month={month}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              visibleUsers={visibleUsers}
              allUsers={users}
              selectedUserId={selectedUserId}
              onSelectUser={setSelectedUserId}
              selectedUser={selectedUser}
              userSalaries={userSalaries}
              extraIncomes={extraIncomes}
              teacherTypicalClasses={teacherTypicalClasses}
              onHideTeacher={handleHideTeacher}
              onHideClass={handleHideClass}
            />
          )}

          {activeTab === 'classes' && (
            <AdminClassesTab
              typicalClasses={typicalClasses}
              users={users}
              onHideClass={handleHideClass}
            />
          )}

          {activeTab === 'audit_logs' && (
            <AdminAuditLogsTab auditLoading={auditLoading} auditLogs={auditLogs} />
          )}
        </main>
      )}

      {extraModalUser && (
        <AdminExtraIncomeModal
          key={`${extraModalUser.id}_${year}_${month}`}
          targetUser={extraModalUser}
          year={year}
          month={month}
          initialExtraIncomes={extraModalInitialItems}
          onClose={() => setSelectedExtraUserId(null)}
          onSaved={(userId, targetYear, targetMonth, updatedItems) => {
            setExtraIncomes((prev) => [
              ...prev.filter(
                (item) =>
                  !(
                    item.user_id === userId &&
                    item.year === targetYear &&
                    item.month === targetMonth
                  )
              ),
              ...updatedItems,
            ]);
            setSelectedExtraUserId(null);
          }}
        />
      )}
    </div>
  );
}
