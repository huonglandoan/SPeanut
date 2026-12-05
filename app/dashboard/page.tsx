'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Calendar, Wallet, User, Heart } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import styles from '../styles/Dashboard.module.css';
import Scheduler from '../(dashboard)/class';
import CalendarView from '../(dashboard)/calendar';
import SalaryView from '../(dashboard)/salary';
import ProfileView from '../(dashboard)/profile';
import { PeanutLoader } from '../components/Loader';
import AiAssistant from '../components/AiAssistant';
import { AppDataProvider, useAppData } from '../components/AppDataContext';

const NAV_ICONS = [BookOpen, Calendar, Wallet, User];
const NAV_LABELS = ['Class', 'Calendar', 'Wallet', 'Profile'];

function DashboardContent() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [selected, setSelected] = useState(() => new Date().getDate());
  const [activeNav, setActiveNav] = useState(1);
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isDemoUser, setIsDemoUser] = useState(false);
  const router = useRouter();

  const { refreshCalendar, refreshExtraIncomes, refreshProfile } = useAppData();

  useEffect(() => {
    const checkAuth = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.push('/login');
      } else if (
        session.user.email === 'admin@speanut.com' ||
        session.user.email === '111111@speanut.com'
      ) {
        router.push('/admin');
      } else {
        setIsDemoUser(
          session.user.email === 'demo@speanut.com' || session.user.email === 'user@speanut.com'
        );
        setLoading(false);
        refreshCalendar();
        refreshExtraIncomes();
        refreshProfile();
      }
    };

    checkAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event: string, session: { user?: { email?: string | null } } | null) => {
        if (event === 'SIGNED_OUT') {
          router.push('/login');
        } else if (
          session?.user?.email === 'admin@speanut.com' ||
          session?.user?.email === '111111@speanut.com'
        ) {
          router.push('/admin');
        }
      }
    );

    return () => subscription.unsubscribe();
  }, [router, refreshCalendar, refreshExtraIncomes, refreshProfile]);

  const handleSwitchToAdmin = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'admin' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        alert(data?.error || 'Không thể chuyển sang chế độ Admin.');
        setLoading(false);
        return;
      }
      window.location.href = data?.redirectUrl || '/admin';
    } catch {
      setLoading(false);
    }
  };

  const handleToggleTheme = (mode: 'light' | 'dark') => {
    if (mode === 'dark') {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const customName = localStorage.getItem('speanut_config_company_name');
      if (customName) {
        document.title = customName;
      }
    }
  }, []);

  if (loading) {
    return <PeanutLoader text="Đang tải dữ liệu SPeanut..." fullscreen />;
  }

  return (
    <div className={styles.wrapper}>
      <div className={styles.topHeader}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div id="top-left-portal-root" />
          {isDemoUser && (
            <div className={styles.demoHeaderPill}>
              <span className={styles.demoTag}>Demo: Trợ Giảng</span>
              <button
                type="button"
                className={styles.demoSwitchBtn}
                onClick={handleSwitchToAdmin}
                title="Chuyển sang xem giao diện Quản Trị Viên"
              >
                Xem Admin
              </button>
            </div>
          )}
        </div>
        <div className={styles.switchContainer}>
          <div className={styles.slider} />
          <button
            type="button"
            className={styles.switchBtn}
            onClick={() => handleToggleTheme('light')}
          >
            ☀️
          </button>
          <button
            type="button"
            className={styles.switchBtn}
            onClick={() => handleToggleTheme('dark')}
          >
            🌙
          </button>
        </div>
      </div>

      <div className={styles.scrollArea}>
        <div style={{ display: activeNav === 0 ? 'block' : 'none', width: '100%' }}>
          <Scheduler activeNav={activeNav} />
        </div>
        <div style={{ display: activeNav === 1 ? 'block' : 'none', width: '100%' }}>
          <CalendarView
            year={year}
            setYear={setYear}
            month={month}
            setMonth={setMonth}
            selected={selected}
            setSelected={setSelected}
            activeNav={activeNav}
          />
        </div>
        <div style={{ display: activeNav === 2 ? 'block' : 'none', width: '100%' }}>
          <SalaryView
            activeNav={activeNav}
            year={year}
            setYear={setYear}
            month={month}
            setMonth={setMonth}
          />
        </div>
        <div style={{ display: activeNav === 3 ? 'block' : 'none', width: '100%' }}>
          <ProfileView activeNav={activeNav} />
        </div>
      </div>

      <div className={styles.bottomShell}>
        <button
          className={styles.fab}
          aria-label="Mở Trợ lý Peanut AI"
          onClick={() => setIsAiOpen(true)}
        >
          <Heart />
        </button>
        <nav className={styles.bottomBar} aria-label="Main navigation">
          <div className={styles.navRow}>
            <div className={styles.navGroup}>
              {[0, 1].map((i) => {
                const Icon = NAV_ICONS[i];
                return (
                  <button
                    key={i}
                    className={`${styles.navBtn}${activeNav === i ? ` ${styles.active}` : ''}`}
                    onClick={() => setActiveNav(i)}
                    aria-label={NAV_LABELS[i]}
                  >
                    <Icon strokeWidth={activeNav === i ? 2.2 : 1.8} />
                  </button>
                );
              })}
            </div>
            <div className={styles.navGap} />
            <div className={styles.navGroup}>
              {[2, 3].map((i) => {
                const Icon = NAV_ICONS[i];
                return (
                  <button
                    key={i}
                    className={`${styles.navBtn}${activeNav === i ? ` ${styles.active}` : ''}`}
                    onClick={() => setActiveNav(i)}
                    aria-label={NAV_LABELS[i]}
                  >
                    <Icon strokeWidth={activeNav === i ? 2.2 : 1.8} />
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      </div>
      <AiAssistant isOpen={isAiOpen} onClose={() => setIsAiOpen(false)} />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AppDataProvider>
      <DashboardContent />
    </AppDataProvider>
  );
}
