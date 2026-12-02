'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import styles from '../../styles/PublicPages.module.css';

export default function LandingCtaActions() {
  const [targetDashboard, setTargetDashboard] = useState<'/dashboard' | '/admin' | null>(null);

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data: { session } }: { data: { session: { user?: { email?: string | null } } | null } }) => {
      if (!active || !session?.user) return;
      const email = session.user.email;
      setTargetDashboard(
        email === 'admin@speanut.com' || email === '111111@speanut.com' ? '/admin' : '/dashboard'
      );
    });
    return () => {
      active = false;
    };
  }, []);

  if (targetDashboard) {
    return (
      <div className={styles.ctaRow}>
        <Link href={targetDashboard} className={styles.primaryBtn}>
          Mở Bảng điều khiển
          <ArrowRight size={18} />
        </Link>
        <Link href="/privacy" className={styles.secondaryBtn}>
          Chính sách bảo mật
        </Link>
      </div>
    );
  }

  return (
    <div className={styles.ctaRow}>
      <Link href="/login" className={styles.primaryBtn}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path
            fill="#ffffff"
            d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
          />
        </svg>
        Đăng nhập bằng Google
      </Link>
      <Link href="/privacy" className={styles.secondaryBtn}>
        Chính sách bảo mật
      </Link>
    </div>
  );
}
