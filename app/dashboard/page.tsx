'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Calendar, Wallet, User, Heart } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { getTodayDateStr } from '@/lib/payroll';
import styles from '../styles/Dashboard.module.css';
import Scheduler from '../(dashboard)/class';
import CalendarView from '../(dashboard)/calendar';
import SalaryView from '../(dashboard)/salary';
import ProfileView from '../(dashboard)/profile';
import { PeanutLoader } from '../components/Loader';
import PeanutPetModal from '../components/pet/PeanutPetModal';
import { hasWateredToday } from '../components/pet/petData';
import { AppDataProvider, useAppData } from '../components/AppDataContext';
import { PwaInstallBanner } from '../components/pwa/PwaInstallBanner';

const NAV_ICONS = [BookOpen, Calendar, Wallet, User];
const NAV_LABELS = ['Lớp học', 'Lịch dạy', 'Thu nhập', 'Cá nhân'];

function DashboardContent() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [selected, setSelected] = useState(() => new Date().getDate());
  const [activeNav, setActiveNav] = useState(1);
  const [visitedTabs, setVisitedTabs] = useState<number[]>([1]);
  const [isPetOpen, setIsPetOpen] = useState(false);
  const [petWaterVersion, setPetWaterVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isDemoUser, setIsDemoUser] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const { profile, refreshCalendar, refreshProfile } = useAppData();

  const needsWaterToday = useMemo(() => {
    if (loading || typeof window === 'undefined') return false;
    void petWaterVersion;
    return !hasWateredToday(profile?.email, getTodayDateStr());
  }, [loading, profile?.email, petWaterVersion]);

  useEffect(() => {
    const checkAuth = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace('/login');
      } else if (
        session.user.email === 'admin@speanut.com' ||
        session.user.email === '111111@speanut.com'
      ) {
        router.replace('/admin');
      } else {
        setIsDemoUser(
          session.user.email === 'demo@speanut.com' || session.user.email === 'user@speanut.com'
        );
        setLoading(false);
        // Chỉ ưu tiên tải Lịch + Profile ngay lúc vào app; Thu nhập phụ tải khi mở tab liên quan.
        void refreshCalendar();
        void refreshProfile();
      }
    };

    checkAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (event: string, session: { user?: { email?: string | null } } | null) => {
        if (event === 'SIGNED_OUT') {
          router.replace('/login');
        } else if (
          session?.user?.email === 'admin@speanut.com' ||
          session?.user?.email === '111111@speanut.com'
        ) {
          router.replace('/admin');
        }
      }
    );

    return () => subscription.unsubscribe();
  }, [router, refreshCalendar, refreshProfile]);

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

  const handleSelectNav = (index: number) => {
    setActiveNav(index);
    setVisitedTabs((prev) => (prev.includes(index) ? prev : [...prev, index]));
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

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

      <div ref={scrollAreaRef} className={styles.scrollArea}>
        <PwaInstallBanner />
        {visitedTabs.includes(0) && (
          <div style={{ display: activeNav === 0 ? 'block' : 'none', width: '100%' }}>
            <Scheduler activeNav={activeNav} />
          </div>
        )}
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
        {visitedTabs.includes(2) && (
          <div style={{ display: activeNav === 2 ? 'block' : 'none', width: '100%' }}>
            <SalaryView
              activeNav={activeNav}
              year={year}
              setYear={setYear}
              month={month}
              setMonth={setMonth}
            />
          </div>
        )}
        {visitedTabs.includes(3) && (
          <div style={{ display: activeNav === 3 ? 'block' : 'none', width: '100%' }}>
            <ProfileView activeNav={activeNav} />
          </div>
        )}
      </div>

      <div className={styles.bottomShell}>
        <button
          type="button"
          className={styles.fab}
          aria-label="Mở Góc Nuôi Hạt Đậu SPeanut"
          onClick={() => setIsPetOpen(true)}
        >
          <Heart />
          {needsWaterToday && <span className={styles.fabDot} aria-hidden="true" />}
        </button>
        <nav className={styles.bottomBar} aria-label="Main navigation">
          <div className={styles.navRow}>
            <div className={styles.navGroup}>
              {[0, 1].map((i) => {
                const Icon = NAV_ICONS[i];
                return (
                  <button
                    key={i}
                    type="button"
                    className={`${styles.navBtn}${activeNav === i ? ` ${styles.active}` : ''}`}
                    onClick={() => handleSelectNav(i)}
                    aria-label={NAV_LABELS[i]}
                    aria-current={activeNav === i ? 'page' : undefined}
                  >
                    <Icon strokeWidth={activeNav === i ? 2.2 : 1.8} />
                    <span className={styles.navLabel}>{NAV_LABELS[i]}</span>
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
                    type="button"
                    className={`${styles.navBtn}${activeNav === i ? ` ${styles.active}` : ''}`}
                    onClick={() => handleSelectNav(i)}
                    aria-label={NAV_LABELS[i]}
                    aria-current={activeNav === i ? 'page' : undefined}
                  >
                    <Icon strokeWidth={activeNav === i ? 2.2 : 1.8} />
                    <span className={styles.navLabel}>{NAV_LABELS[i]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      </div>
      {isPetOpen && (
        <PeanutPetModal
          key={profile?.email || 'guest'}
          onClose={() => setIsPetOpen(false)}
          onWateredToday={() => setPetWaterVersion((v) => v + 1)}
        />
      )}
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
